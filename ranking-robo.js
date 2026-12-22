// Robô do Ranking do mês: roda no GitHub Actions a cada 10 minutos (.github/workflows/ranking.yml).
// Junta os prints do mês (rkcm/{mês}/p) num resumo só (rkcr/{mês}), que o site lê com 1 leitura.
// Lê só quem mandou print desde a última rodada. Na virada do mês, fecha o mês anterior e dá o troféu
// ao 1º lugar de cada ranking (Canela e Fly) em rkc/{conta} (w = quantos, ws = meses).
// Precisa do segredo FIREBASE_SA no GitHub (o mesmo do robô de avisos). Sem ele, não faz nada.
// Teste local: FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 RK_PROJETO=demo-rk node ranking-robo.js
const crypto = require('crypto');
const EMU = process.env.FIRESTORE_EMULATOR_HOST, SA = process.env.FIREBASE_SA ? JSON.parse(process.env.FIREBASE_SA) : null;
if (!SA && !EMU) { console.log('sem FIREBASE_SA, nada a fazer'); process.exit(0) }
const P = EMU ? process.env.RK_PROJETO : SA.project_id, DB = `projects/${P}/databases/(default)/documents`, FS = EMU ? `http://${EMU}/v1/` : 'https://firestore.googleapis.com/v1/';
async function token() {
  if (EMU) return 'owner';
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3000 });
  const jwt = h + '.' + crypto.sign('RSA-SHA256', Buffer.from(h), SA.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + jwt });
  const j = await r.json(); if (!j.access_token) throw new Error('login: ' + JSON.stringify(j)); return j.access_token;
}
let TK;
const api = async (u, o = {}) => { const r = await fetch(u, { ...o, headers: { authorization: 'Bearer ' + TK, 'content-type': 'application/json' } }); const j = await r.json().catch(() => ({})); return { ok: r.ok, status: r.status, j } };
const val = v => v == null ? null : 'stringValue' in v ? v.stringValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : 'integerValue' in v ? +v.integerValue : 'doubleValue' in v ? v.doubleValue : 'booleanValue' in v ? v.booleanValue : 'timestampValue' in v ? Date.parse(v.timestampValue) : null;
const enc = v => typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : typeof v === 'number' ? { doubleValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const obj = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)]));
const le = async p => { const r = await api(FS + DB + '/' + p); if (r.status === 404) return null; if (!r.ok) throw new Error(p + ': ' + JSON.stringify(r.j)); return obj(r.j) };
const grava = async (p, o) => { const q = Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&'); const r = await api(FS + DB + '/' + p + '?' + q, { method: 'PATCH', body: JSON.stringify({ fields: enc(o).mapValue.fields }) }); if (!r.ok) throw new Error(p + ': ' + JSON.stringify(r.j)) };
/* prints do mês mudados depois de "desde" (ms): print novo (t) ou avatar trocado (ta) */
async function mudados(mes, desde) {
  const um = async c => {
    const w = desde ? { where: { fieldFilter: { field: { fieldPath: c }, op: 'GREATER_THAN', value: { timestampValue: new Date(desde).toISOString() } } } } : {};
    const r = await api(FS + DB + '/rkcm/' + mes + ':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'p' }], ...w } }) });
    if (!r.ok) throw new Error('consulta ' + mes + ': ' + JSON.stringify(r.j));
    return r.j.filter(x => x.document).map(x => ({ u: x.document.name.split('/').pop(), ...obj(x.document) }));
  };
  if (!desde) return um('t');
  const m = new Map(); for (const x of [...await um('t'), ...await um('ta')]) m.set(x.u, x); return [...m.values()];
}
const mesDe = t => { const d = new Date(t - 3 * 36e5); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') };
/* resumo: { nome: [treinador, modo, capturados, último print (ms), troféus, [meses]] } */
async function atualiza(mes, tudo) {
  const r = await le('rkcr/' + mes), L = r && r.j ? JSON.parse(r.j) : {}, agora = Date.now();
  const novos = await mudados(mes, tudo || !r ? 0 : r.at - 5 * 6e4);
  for (const x of novos) {
    let w = 0, ws = [];
    if (L[x.n]) [, , , , w, ws] = L[x.n]; else { const c = await le('rkc/' + x.u); if (c) { w = c.w || 0; ws = c.ws || [] } }
    L[x.n] = [x.a, x.m, x.g, x.t, w, ws];
  }
  await grava('rkcr/' + mes, { at: agora, j: JSON.stringify(L) });
  console.log(mes + ': ' + novos.length + ' mudados, ' + Object.keys(L).length + ' no ranking');
  return { L, novos };
}
/* fecha o mês anterior uma vez só: troféu ao 1º lugar de cada modo (empate: quem chegou primeiro) */
async function fecha(mes) {
  const r = await le('rkcr/' + mes); if (!r || r.fim) return;
  const { L, novos } = await atualiza(mes, true), v = {};
  for (const m of ['c', 'f']) {
    const x = novos.filter(y => y.m === m && y.g > 0).sort((a, b) => b.g - a.g || a.t - b.t)[0]; if (!x) continue;
    const c = await le('rkc/' + x.u) || {}, ws = c.ws || [];
    if (!ws.includes(mes)) { await grava('rkc/' + x.u, { w: (c.w || 0) + 1, ws: [...ws, mes] }); L[x.n][4] = (c.w || 0) + 1; L[x.n][5] = [...ws, mes] }
    v[m] = x.n;
  }
  await grava('rkcr/' + mes, { j: JSON.stringify(L), fim: true, v });
  console.log(mes + ' fechado: ' + JSON.stringify(v));
}
(async () => {
  TK = await token();
  const agora = process.env.RK_AGORA ? +process.env.RK_AGORA : Date.now(), MES = mesDe(agora), d = new Date(agora - 3 * 36e5), ANT = mesDe(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 15, 12));
  await fecha(ANT);
  await atualiza(MES);
})().catch(e => { console.error(e.message); process.exit(1) });
