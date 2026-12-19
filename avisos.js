// Robô de avisos: roda no GitHub Actions a cada 10 minutos (.github/workflows/avisos.yml).
// Vê quem colocou Pokémon novo para troca e avisa no celular quem não tem esse Pokémon na Living Dex.
// Precisa do segredo FIREBASE_SA (chave de conta de serviço do Firebase) no GitHub. Sem ele, não faz nada.
const fs = require('fs'), crypto = require('crypto');
const SA = process.env.FIREBASE_SA ? JSON.parse(process.env.FIREBASE_SA) : null;
if (!SA) { console.log('sem FIREBASE_SA, nada a fazer'); process.exit(0) }
const P = SA.project_id, DB = `projects/${P}/databases/(default)/documents`, FS = 'https://firestore.googleapis.com/v1/';

async function token() {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const h = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: SA.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3000 });
  const jwt = h + '.' + crypto.sign('RSA-SHA256', Buffer.from(h), SA.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + jwt });
  const j = await r.json(); if (!j.access_token) throw new Error('login: ' + JSON.stringify(j)); return j.access_token;
}
let TK;
const api = async (u, o = {}) => { const r = await fetch(u, { ...o, headers: { authorization: 'Bearer ' + TK, 'content-type': 'application/json' } }); const j = await r.json().catch(() => ({})); return { ok: r.ok, status: r.status, j } };
const val = v => v == null ? null : 'stringValue' in v ? v.stringValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : 'integerValue' in v ? +v.integerValue : 'timestampValue' in v ? v.timestampValue : null;
const obj = d => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)]));
async function todos(col) { // todos os documentos de uma coleção em qualquer grupo
  const r = await api(FS + DB + ':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col, allDescendants: true }] } }) });
  if (!r.ok) throw new Error(col + ': ' + JSON.stringify(r.j));
  return r.j.filter(x => x.document).map(x => { const p = x.document.name.split('/'); return { g: p[p.length - 3], id: p[p.length - 1], ...obj(x.document) } });
}

// dados do site: nomes (pokemon-trocas.js) e bits da Living Dex (livedex.js)
const w = {}; for (const f of ['pokemon-trocas.js', 'livedex.js']) new Function('window', fs.readFileSync(f, 'utf8'))(w);
const NOME = new Map(w.PKT.map(([n, i]) => [i, n])), BIT = new Map(w.PKD.filter(r => r[5] !== 'r').map(r => [r[1], r[0]])), FANT = new Set(w.PKD.filter(r => r[5] === 'c').map(r => r[1]));
const unb = s => { try { return Buffer.from(String(s || ''), 'base64url') } catch (e) { return Buffer.alloc(0) } };
const tem = (u, b) => (u[b >> 3] || 0) >> (b & 7) & 1;
const parse = k => { const m = /^(\d+)(s?)/.exec(k); return m ? [+m[1], !!m[2]] : null };
const nome = ([i, s]) => (NOME.get(i) || '#' + i) + (s ? ' Brilhante' : '');

(async () => {
  TK = await token();
  const [trocas, dex, push] = await Promise.all(['trocas', 'dex', 'push'].map(todos));
  const EST = `${FS}${DB}/sistema/avisos`, est = await api(EST), visto = est.ok ? JSON.parse(obj(est.j).visto || '{}') : null;
  const novoVisto = {}, avisos = new Map(); // destinatário (grupo/código) -> [{ nick, itens }]
  for (const t of trocas) {
    const chave = t.g + '/' + t.id, have = (t.have || []).map(k => k.replace(/f\d+$/, '')), antes = new Set(visto && visto[chave] || []);
    novoVisto[chave] = [...new Set(have)];
    if (!visto) continue; // primeira vez: só guarda o que já existe, sem avisar ninguém
    const novos = [...new Set(have)].filter(k => !antes.has(k)).map(parse).filter(Boolean);
    if (!novos.length) continue;
    for (const d of dex) {
      if (d.g !== t.g || d.id === t.id) continue;
      const m = d.m || {}, falta = novos.filter(([i, s]) => BIT.has(i) && (!FANT.has(i) || [...FANT].some(f => tem(unb(m.f), BIT.get(f)) || tem(unb(m.n), BIT.get(f)))) && !(FANT.has(i) ? tem(unb(m.f), BIT.get(i)) || tem(unb(m.n), BIT.get(i)) : tem(unb(m[s ? 's' : 'n']), BIT.get(i))));
      if (!falta.length) continue;
      const k = d.g + '/' + d.id; if (!avisos.has(k)) avisos.set(k, []);
      avisos.get(k).push({ nick: t.nick || 'Alguém', itens: falta.map(nome) });
    }
  }
  let enviados = 0;
  for (const [k, l] of avisos) {
    const p = push.find(x => x.g + '/' + x.id === k); if (!p || !(p.t || []).length) continue;
    const body = l.map(x => `${x.nick} tem ${x.itens.slice(0, 4).join(', ')}${x.itens.length > 4 ? ' e mais' : ''}`).join(' · ');
    const mortos = [];
    for (const tk of p.t) {
      const r = await api(`https://fcm.googleapis.com/v1/projects/${P}/messages:send`, { method: 'POST', body: JSON.stringify({ message: { token: tk, webpush: { headers: { Urgency: 'high', TTL: '86400' }, data: { title: 'Tem Pokémon para a sua Living Dex!', body, url: '/#living-dex', tag: 'savygo-dex' } } } }) });
      if (r.ok) enviados++; else if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(JSON.stringify(r.j))) mortos.push(tk); else console.error('FCM', r.status, JSON.stringify(r.j));
    }
    if (mortos.length) { // tira os aparelhos que não existem mais
      const vivos = p.t.filter(x => !mortos.includes(x));
      await api(`${FS}${DB}/grupos/${p.g}/push/${p.id}?updateMask.fieldPaths=t`, { method: 'PATCH', body: JSON.stringify({ fields: { t: { arrayValue: { values: vivos.map(s => ({ stringValue: s })) } } } }) });
    }
  }
  const s = await api(EST + '?updateMask.fieldPaths=visto', { method: 'PATCH', body: JSON.stringify({ fields: { visto: { stringValue: JSON.stringify(novoVisto) } } }) });
  if (!s.ok) throw new Error('estado: ' + JSON.stringify(s.j));
  console.log(`trocas ${trocas.length}, dex ${dex.length}, aparelhos ${push.length}, avisos ${avisos.size}, enviados ${enviados}${visto ? '' : ' (primeira vez: só guardei o estado)'}`);
})().catch(e => { console.error(e); process.exit(1) });
