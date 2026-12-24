// Gera rocket.json: rotação da Equipe GO Rocket (Giovanni, líderes e recrutas) do Leek Duck, com PC 100% calculado
// pelos status do game master (PokeMiners). Sombroso capturado vem no nível 8 (13 com clima).
// Roda sozinho no GitHub Actions (.github/workflows/rocket.yml). Se uma fonte falhar, mantém o que já tinha.
const fs = require('fs');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const OUT = 'rocket.json';
const CPM = { 8: 0.3752356, 13: 0.48168495 };
const cp = (s, l) => Math.max(10, Math.floor((s.a + 15) * Math.sqrt(s.b + 15) * Math.sqrt(s.s + 15) * CPM[l] ** 2 / 10));
const ent = s => s.replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, ' ').replace(/&eacute;/g, 'é').replace(/<[^>]+>/g, '').trim();
const TIPO = { normal: 'Normal', fire: 'Fogo', water: 'Água', grass: 'Planta', electric: 'Elétrico', ice: 'Gelo', fighting: 'Lutador', poison: 'Venenoso', ground: 'Terrestre', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto', rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada' };
const REG = { ALOLA: 'de Alola', GALARIAN: 'de Galar', HISUIAN: 'de Hisui', PALDEA: 'de Paldea' };

(async () => {
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  try {
    const html = await (await fetch('https://leekduck.com/rocket-lineups/', { headers: UA })).text();
    const gm = await (await fetch('https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json', { headers: UA })).json();
    // status: V0110_POKEMON_WEEZING_GALARIAN -> { a, b, s }
    const ST = new Map();
    for (const x of gm) { const p = x.data && x.data.pokemonSettings; if (!p || !p.stats || !/^V\d{4}_POKEMON_/.test(x.templateId)) continue; ST.set(x.templateId, { a: p.stats.baseAttack, b: p.stats.baseDefense, s: p.stats.baseStamina }) }
    const stat = (dex, form) => { const pre = 'V' + String(dex).padStart(4, '0') + '_POKEMON_', ks = [...ST.keys()].filter(k => k.startsWith(pre)); const f = form && ks.find(k => k.endsWith('_' + form)); return ST.get(f || ks.filter(k => !/_(SHADOW|PURIFIED)$/.test(k)).sort((a, b) => a.length - b.length)[0]) };
    // nomes e imagens do próprio site (livedex.js e img-go.js)
    const w = {}; new Function('window', fs.readFileSync('livedex.js', 'utf8'))(w); new Function('window', fs.readFileSync('img-go.js', 'utf8'))(w);
    const GOI = new Set((w.PKG || []).map(String)), PD = w.PKD || [];
    const linha = (dex, form) => {
      if (form && REG[form]) return PD.find(r => r[3] === dex && typeof r[1] === 'number' && String(r[2]).includes(REG[form]));
      if (form) { const r = PD.find(r => r[3] === dex && r[6] === form); if (r) return r }
      return PD.find(r => r[1] === dex);
    };
    const poke = (b) => {
      const nome = (/data-pokemon="([^"]+)"/.exec(b) || [])[1] || '', src = (/pokemon_icons_crop\/(pm\d+[^"]*?)\.icon\.png/.exec(b) || [])[1] || '';
      const m = /^pm(\d+)(?:\.f([A-Z_]+))?/.exec(src) || [], dex = +m[1], form = m[2] || '', r = linha(dex, form), s = dex && stat(dex, form);
      const t1 = (/data-type1="(\w+)"/.exec(b) || [])[1], t2 = (/data-type2="(\w+)"/.exec(b) || [])[1];
      return { n: r ? r[2] : nome, dex, id: r ? String(r[1]) : String(dex), sh: /shiny-icon/.test(b), cp: s ? [cp(s, 8), cp(s, 13)] : null, t: [t1, t2].filter(x => x && x !== 'None').map(x => TIPO[x.toLowerCase()] || x) };
    };
    const perfis = html.split('<div class="rocket-profile"').slice(1).map(p => {
      const nome = ent((/<div class="name">([\s\S]*?)<\/div>/.exec(p) || [])[1] || ''), tit = ent((/<div class="title">([\s\S]*?)<\/div>/.exec(p) || [])[1] || ''), fala = ent((/<span class="quote-text">([\s\S]*?)<\/span>/.exec(p) || [])[1] || '');
      const slots = p.split('<div class="slot').slice(1).map(s => ({ cap: s.startsWith(" encounter"), p: s.split('<span class="shadow-pokemon"').slice(1).map(poke) }));
      return { nome, tit, fala, slots };
    }).filter(p => p.nome && p.slots.length);
    const nomePt = n => n.replace(/-type/i, '').replace(/(Male|Female)\s*Grunt/i, (m, g) => g === 'Male' ? 'Recruta (homem)' : 'Recruta (mulher)').replace(/Grunt/i, 'Recruta').replace(/Decoy\s*Recruta/i, 'Recruta isca');
    const lider = perfis.filter(p => /Giovanni|Cliff|Arlo|Sierra/.test(p.nome));
    const rec = perfis.filter(p => !/Giovanni|Cliff|Arlo|Sierra/.test(p.nome)).map(p => { const t = (/^(\w+)-type/i.exec(p.nome) || [])[1]; return { ...p, nome: t ? 'Tipo ' + (TIPO[t.toLowerCase()] || t) + (/Female/i.test(p.nome) ? ' (mulher)' : /Male/i.test(p.nome) ? ' (homem)' : '') : nomePt(p.nome) } });
    if (lider.length < 4 || lider.some(l => l.slots.length !== 3)) throw new Error('página mudou: ' + lider.map(l => l.nome + ':' + l.slots.length).join(','));
    const sem = [...lider, ...rec].flatMap(l => l.slots.flatMap(s => s.p)).filter(x => !x.cp || !GOI.has(x.id)).map(x => x.n + '/' + x.id);
    const novo = { lideres: lider, recrutas: rec };
    const mudou = !old || JSON.stringify({ lideres: old.lideres, recrutas: old.recrutas }) !== JSON.stringify(novo);
    const out = { at: mudou ? new Date().toISOString() : old.at, conferido: new Date().toISOString(), fonte: 'https://leekduck.com/rocket-lineups/', ...novo };
    fs.writeFileSync(OUT, JSON.stringify(out));
    console.log('líderes', lider.map(l => l.nome).join(', '), '| recrutas', rec.length, '| mudou', mudou, sem.length ? '| sem imagem/PC: ' + sem.join(', ') : '');
  } catch (e) { console.log('falhou, mantenho o anterior:', e.message); if (!old) process.exitCode = 1 }
})();
