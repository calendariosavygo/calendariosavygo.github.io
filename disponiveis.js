// Calcula quais Pokémon da Living Dex existem em cada modalidade no Pokémon GO e grava window.PKA em livedex.js.
// Rode `node disponiveis.js` (e depois `node versao.js`) na atualização semanal.
//   brilhante: lista de brilhantes já lançados do Leek Duck (leekduck.com/shiny)
//   sombroso/purificado: Pokémon com forma sombrosa no game master (PokeMiners)
//   sortudo: só os que podem ser trocados (os de pokemon-trocas.js)
//   normal, 100%, 0%, XXL, XXS: todos os já lançados no GO
const fs = require('fs');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const w = {}; for (const f of ['pokemon-trocas.js', 'livedex.js']) new Function('window', fs.readFileSync(f, 'utf8'))(w);
const PD = w.PKD, NB = Math.max(...PD.map(r => r[0])) + 1;
const REG = [['de Alola', 'ALOLA'], ['de Galar', 'GALARIAN'], ['de Hisui', 'HISUIAN'], ['de Paldea', 'PALDEA']];
const regiao = r => (REG.find(([t]) => r[2].includes(t)) || [])[1];
const lancado = r => r[4] !== 0 && !'cdx'.includes(r[5] || '-') && (r[5] !== 'r' || !!r[6]);
const TROCA = new Set(w.PKT.filter(p => p[1] < 20000).map(p => p[1]));

(async () => {
  const hoje = new Date().toISOString().slice(0, 10).replace(/-/g, '/');
  const gm = await (await fetch('https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json', { headers: UA })).json();
  // nome da espécie no GO (ex.: 412 -> BURMY), para tirar o prefixo dos códigos de forma (BURMY_SANDY -> SANDY)
  const NOME = {}; for (const t of gm) { const m = /^V(\d{4})_POKEMON_([A-Z0-9_]+)$/.exec(t.templateId); if (m && t.data && t.data.pokemonSettings && !t.data.pokemonSettings.form) NOME[+m[1]] = m[2] }
  const forma = (n, f) => { const p = NOME[n]; return p && f.startsWith(p + '_') ? f.slice(p.length + 1) : f };
  const RG = /^(ALOLA|GALARIAN|HISUIAN|PALDEA)/;
  const ld = await (await fetch('https://leekduck.com/shiny/pms.json', { headers: UA })).json();
  const shiny = new Set();
  for (const x of ld) {
    if (!x.released_date || x.released_date > hoje) continue;
    let m = /^pm(\d+)$/.exec(x.aa_fn); if (m) { shiny.add(m[1]); continue }
    m = /^pm(\d+)\.f([A-Z0-9_]+)$/.exec(x.aa_fn); if (!m) continue;
    const f = forma(+m[1], m[2]), rg = (RG.exec(f) || [])[1];
    if (rg) { shiny.add(m[1] + '.' + rg); continue }
    shiny.add(m[1]); shiny.add(m[1] + '.' + f); // a forma padrão às vezes tem nome (ex.: Giratina Alterado)
  }
  const sombra = new Set();
  for (const t of gm) {
    const p = t.data && t.data.pokemonSettings, m = /^V(\d{4})_POKEMON_/.exec(t.templateId);
    if (!p || !m || !p.shadow) continue;
    const n = +m[1], f = forma(n, String(p.form || '')), rg = (/(?:^|_)(ALOLA|GALARIAN|HISUIAN|PALDEA)/.exec(f) || [])[1];
    if (rg) { sombra.add(n + '.' + rg); continue }
    sombra.add(String(n)); if (f && f !== 'NORMAL') sombra.add(n + '.' + f);
  }
  if (shiny.size < 500 || sombra.size < 300) throw new Error(`dados estranhos: brilhantes ${shiny.size}, sombrosos ${sombra.size}`);
  const chave = r => { const rg = r[6] || regiao(r); return rg ? r[3] + '.' + rg : String(r[3]) };
  const ok = {
    n: r => lancado(r),
    s: r => lancado(r) && shiny.has(chave(r)),
    o: r => lancado(r) && sombra.has(chave(r)),
    l: r => lancado(r) && TROCA.has(typeof r[1] === 'number' ? r[1] : r[3]),
  };
  const PKA = {}, tot = {};
  for (const [k, f] of Object.entries(ok)) {
    const u = Buffer.alloc(Math.ceil(NB / 8));
    for (const r of PD) if (f(r)) u[r[0] >> 3] |= 1 << (r[0] & 7);
    PKA[k] = u.toString('base64url'); tot[k] = PD.filter(f).length;
  }
  let t = fs.readFileSync('livedex.js', 'utf8').replace(/\n\/\* Disponíveis[\s\S]*$/, '\n');
  t = t.trimEnd() + `\n/* Disponíveis em cada modalidade (bits), gerado por disponiveis.js em ${hoje}: n = já lançados (vale também para 100%, 0%, XXL, XXS), s = brilhante, o = sombroso (e purificado), l = sortudo */\nwindow.PKA=${JSON.stringify(PKA)};\n`;
  fs.writeFileSync('livedex.js', t);
  console.log('lançados', tot.n, 'brilhantes', tot.s, 'sombrosos', tot.o, 'sortudos', tot.l);
})().catch(e => { console.error(e.message); process.exit(1) });
