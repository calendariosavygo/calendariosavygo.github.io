// Calcula quais Pokémon da Living Dex existem em cada modalidade no Pokémon GO e grava window.PKA em livedex.js.
// Rode `node disponiveis.js` (e depois `node versao.js`) na atualização semanal.
//   brilhante: lista de brilhantes já lançados do Leek Duck (leekduck.com/shiny)
//   sombroso/purificado: só os sombrosos já lançados, pela wiki do GO (pokemongo.fandom.com: Template:Data/Shadow,
//     "Yes" = lançado, e "List of Shadow Pokémon by release date" para as formas Apex). O game master não serve:
//     ele traz dados de sombroso até de Pokémon que nunca saíram (ex.: Farfetch'd, Pikachu).
//   sombroso/purificado brilhante: os marcados com s=t em "List of Shadow Pokémon" da wiki (e já lançados como sombroso)
//   fantasia brilhante: trajes com brilhante já lançado no Leek Duck (mesmo código do traje em pokemon-trocas.js)
//   sortudo: só os que podem ser trocados (os de pokemon-trocas.js)
//   normal, 100%, 0%, XXL, XXS: todos os já lançados no GO
const fs = require('fs');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const w = {}; for (const f of ['pokemon-trocas.js', 'livedex.js']) new Function('window', fs.readFileSync(f, 'utf8'))(w);
const PD = w.PKD, NB = Math.max(...PD.map(r => r[0])) + 1;
const REG = [['de Alola', 'ALOLA'], ['de Galar', 'GALARIAN'], ['de Hisui', 'HISUIAN'], ['de Paldea', 'PALDEA']];
const regiao = r => (REG.find(([t]) => r[2].includes(t)) || [])[1];
const lancado = r => r[4] !== 0 && !'cdxey'.includes(r[5] || '-') && (r[5] !== 'r' || !!r[6]);
// trajes cadastrados só com a imagem (sem o código do GO): código do Leek Duck para achar o brilhante
const TJ = { 'img/tangela': 'pm114.fWINTER_2026_01', 'img/tangrowth': 'pm465.fWINTER_2026_01', 'img/wooper-p': 'pm194.fPALDEA_WINTER_2026_01', 'img/clodsire': 'pm980.fWINTER_2026_01', 'img/sudowoodo-f': 'pm185.fWINTER_2025', 'img/charjabug-f': 'pm737.fWINTER_2025', 'img/pikachu-v': 'pm25.fVISOR_2026' };
const COD = new Map(w.PKT.map(p => [p[1], String(TJ[p[2]] || p[2]).toUpperCase()]));
const TROCA = new Set(w.PKT.filter(p => p[1] < 20000).map(p => p[1]));

(async () => {
  const hoje = new Date().toISOString().slice(0, 10).replace(/-/g, '/');
  const gm = await (await fetch('https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json', { headers: UA })).json();
  // nome da espécie no GO (ex.: 412 -> BURMY), para tirar o prefixo dos códigos de forma (BURMY_SANDY -> SANDY)
  const NOME = {}; for (const t of gm) { const m = /^V(\d{4})_POKEMON_([A-Z0-9_]+)$/.exec(t.templateId); if (m && t.data && t.data.pokemonSettings && !t.data.pokemonSettings.form) NOME[+m[1]] = m[2] }
  const forma = (n, f) => { const p = NOME[n]; return p && f.startsWith(p + '_') ? f.slice(p.length + 1) : f };
  const RG = /^(ALOLA|GALARIAN|HISUIAN|PALDEA)/;
  const ld = await (await fetch('https://leekduck.com/shiny/pms.json', { headers: UA })).json();
  const shiny = new Set(), trajeS = new Set();
  for (const x of ld) {
    if (!x.released_date || x.released_date > hoje) continue;
    if (x.aa_fn.includes(".")) trajeS.add(x.aa_fn.toUpperCase());
    let m = /^pm(\d+)$/.exec(x.aa_fn); if (m) { shiny.add(m[1]); continue }
    m = /^pm(\d+)\.f([A-Z0-9_]+)$/.exec(x.aa_fn); if (!m) continue;
    const f = forma(+m[1], m[2]), rg = (RG.exec(f) || [])[1];
    if (rg) { shiny.add(m[1] + '.' + rg); continue }
    shiny.add(m[1]); shiny.add(m[1] + '.' + f); // a forma padrão às vezes tem nome (ex.: Giratina Alterado)
  }
  const wiki = async p => (await (await fetch('https://pokemongo.fandom.com/api.php?action=parse&format=json&prop=wikitext&page=' + encodeURIComponent(p), { headers: UA })).json()).parse.wikitext['*'];
  const DEX = {}; for (const [n, v] of Object.entries(NOME)) DEX[v] = n; DEX.NIDORAN_FEMALE = 29; DEX.NIDORAN_MALE = 32;
  const RW = { Alolan: 'ALOLA', Galarian: 'GALARIAN', Hisuian: 'HISUIAN', Paldean: 'PALDEA' };
  const cod = n => n.toUpperCase().replace(/♀/g, '_FEMALE').replace(/♂/g, '_MALE').replace(/É/g, 'E').replace(/['’.:]/g, '').replace(/[\s-]+/g, '_');
  const sombra = new Set(), semDex = [];
  const poe = (nome, extra) => { const w = nome.trim().split(' '); let rg = RW[w[w.length - 1]]; if (rg) w.pop(); const n = DEX[cod(w.join(' '))]; if (!n) { semDex.push(nome); return } sombra.add(rg ? n + '.' + rg : extra ? n + '.' + extra : String(n)) };
  for (const m of (await wiki('Template:Data/Shadow')).matchAll(/^\|\s*([^=\n#]+?)\s*=\s*Yes\s*$/gm)) poe(m[1]);
  for (const m of (await wiki('List of Shadow Pokémon by release date')).matchAll(/\{\{P\|([^|}]+)\|[^}]*form=Apex/g)) poe(m[1], 'S');
  const sombraS = new Set(), s0 = semDex.length;
  { const add = sombra.add.bind(sombra); for (const l of (await wiki('List of Shadow Pokémon')).split('\n')) { if (!/^\{\{P\|/.test(l) || !/\|s=t\b/.test(l)) continue; const m = /Data\/Shadow\|([^}|]+)\}/.exec(l); if (!m) continue; sombra.add = k => sombraS.add(k); poe(m[1], /form=Apex/.test(l) ? 'S' : ''); sombra.add = add } }
  if (semDex.length > s0) console.log('sombrosos brilhantes sem número (confira):', semDex.slice(s0).join(', '));
  semDex.length = s0;
  if (semDex.length) console.log('sombrosos sem número (confira):', semDex.join(', '));
  if (shiny.size < 500 || sombra.size < 400 || sombraS.size < 250 || trajeS.size < 100) throw new Error(`dados estranhos: brilhantes ${shiny.size}, sombrosos ${sombra.size}`);
  const chave = r => { const rg = r[6] || regiao(r); return rg ? r[3] + '.' + rg : String(r[3]) };
  const ok = {
    n: r => lancado(r),
    s: r => lancado(r) && shiny.has(chave(r)),
    o: r => lancado(r) && sombra.has(chave(r)),
    l: r => lancado(r) && TROCA.has(typeof r[1] === 'number' ? r[1] : r[3]),
    v: r => lancado(r) && sombra.has(chave(r)) && sombraS.has(chave(r)) && shiny.has(chave(r)),
    c: r => r[5] === 'c' && r[4] !== 0 && trajeS.has(COD.get(r[1])),
  };
  const PKA = {}, tot = {};
  for (const [k, f] of Object.entries(ok)) {
    const u = Buffer.alloc(Math.ceil(NB / 8));
    for (const r of PD) if (f(r)) u[r[0] >> 3] |= 1 << (r[0] & 7);
    PKA[k] = u.toString('base64url'); tot[k] = PD.filter(f).length;
  }
  let t = fs.readFileSync('livedex.js', 'utf8').replace(/\n\/\* Disponíveis[\s\S]*$/, '\n');
  t = t.trimEnd() + `\n/* Disponíveis em cada modalidade (bits), gerado por disponiveis.js em ${hoje}: n = já lançados (vale também para 100%, 0%, XXL, XXS), s = brilhante, o = sombroso (e purificado), l = sortudo, v = sombroso brilhante (e purificado brilhante), c = fantasia brilhante */\nwindow.PKA=${JSON.stringify(PKA)};\n`;
  fs.writeFileSync('livedex.js', t);
  console.log('lançados', tot.n, 'brilhantes', tot.s, 'sombrosos', tot.o, 'sortudos', tot.l, 'sombrosos brilhantes', tot.v, 'fantasias brilhantes', tot.c);
})().catch(e => { console.error(e.message); process.exit(1) });
