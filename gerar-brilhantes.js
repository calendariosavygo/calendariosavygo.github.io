/* Brilhantes aumentados agora: lê UMA página pública do PoryPro (pory.pro/pt-br/pokemon) e grava brilhantes.json.
   Só a página pública: o robots.txt deles fecha /api/, então nunca use a API interna. Sempre citar a fonte na tela.
   Se a página mudar ou falhar, mantém o arquivo antigo (a tela esconde os dados com mais de 24 horas). */
const fs = require('fs'), U = 'https://pory.pro/pt-br/pokemon', OUT = process.argv[2] || 'brilhantes.json', LD = process.argv[3] || 'livedex.js', PK = process.argv[4] || 'pokemon-trocas.js';
/* onde aparece: trajes de evento (código do traje no jogo) e regionais já conferidos; o PoryPro não informa o país. br = dá para achar no Brasil. O 3º item é o fim do evento: depois dele, o Pokémon sai da lista. Traje novo sem linha aqui sai como "local não confirmado" */
const ONDE = {
  TSHIRT_03: ['Só na Indonésia: Jornada do Pikachu, de 10 a 20/12', 0, '2026-12-21T12:00Z'], // pokemongo.com/en/news/pikachus-indonesia-journey-2026
  WINTER_2026_01: ['Festas de fim de ano, até 28/12', 1, '2026-12-28T23:00Z'], // evento 'festas' do calendário (anúncio oficial)
  PALDEA_WINTER_2026_01: ['Festas de fim de ano, até 28/12', 1, '2026-12-28T23:00Z'],
  WINTER_2020: ['Festas de fim de ano, até 28/12', 1, '2026-12-28T23:00Z'],
  701: ['Regional do México', 0]
};
/* trajes que o pokemon-trocas.js não acha pelo código: [id da imagem em img/go, texto]. Vem antes de tudo, senão um regional com traje (Wooper de Paldea festivo) apareceria sem o traje */
const TRAJE = { '114:WINTER_2026_01': ['20426', 'com traje festivo'], '194:PALDEA_WINTER_2026_01': ['20428', 'de Paldea com traje festivo'] };
(async () => {
  const r = await fetch(U, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; calendario-de-eventos/1.0)' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  let s = ''; for (const m of (await r.text()).matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) s += JSON.parse(m[1]);
  const i = s.lastIndexOf('"currentlyBoosted":['); if (i < 0) throw new Error('lista não encontrada');
  let a = i + 19, n = 0, z = a, q = false; for (; z < s.length; z++) { const c = s[z]; if (q) { if (c === '\\') z++; else if (c === '"') q = false } else if (c === '"') q = true; else if (c === '[' || c === '{') n++; else if ((c === ']' || c === '}') && !--n) break }
  const at = +(/"dataUpdatedAt":(\d+)/.exec(s.slice(z)) || [])[1] || Date.now(), dex = fs.readFileSync(LD, 'utf8');
  const l = JSON.parse(s.slice(a, z + 1)).filter(x => Number.isInteger(x.pokemon_id) && x.rateFraction > 0 && x.encounter_count > 0 && x.confidence === 'high' /* só confiança alta (verde no site deles): pedido do usuário */).slice(0, 24).map(x => {
    const nome = String(x.translated_name).slice(0, 40), f = String(x.translated_form_name || x.translated_costume_name || ''), reg = (/Alola|Galar|Hisui|Paldea/.exec(f) || [])[0];
    const cf = ((/\.(?:form|costume)_([a-z0-9_]+)\./.exec(x.image_url || '') || [])[1] || '').toUpperCase(), T = TRAJE[x.pokemon_id + ':' + cf];
    let id = String(x.pokemon_id), forma = ''; if (T) { [id, forma] = T; x.cod = cf } else if (reg) { forma = 'de ' + reg; const m = dex.match(new RegExp('\\[\\d+,"?([\\w-]+)"?,"' + nome.replace(/[^\p{L}\p{N} ]/gu, '.') + ' de ' + reg + '"')); if (m) id = m[1] }
    else if ((x.form || x.costume) && !/^normal$/i.test(f)) { forma = 'forma ou traje especial'; const C = cf, m = C && fs.readFileSync(PK, 'utf8').match(new RegExp('\\["([^"]+)",(\\d+),"pm' + x.pokemon_id + '\\.[fc]' + C + '"')); if (m) { id = m[2]; forma = m[1].replace(nome, '').trim() } x.cod = C || '?' }
    const o = ONDE[x.cod] || ONDE[x.pokemon_id] || (x.cod ? ['Traje de evento: local não confirmado', 0] : ['Na natureza: pode aparecer no Brasil', 1]);
    return { d: x.pokemon_id, id, n: nome, f: forma, o: o[0], br: o[1], fim: o[2], t: x.rateFraction, s: x.shiny_encounter_count, v: x.encounter_count, c: { high: 3, medium: 2, low: 1 }[x.confidence] || 1, u: 'https://pory.pro/pt-br/pokemon/' + x.pokemon_id + (x.form ? '/f' + x.form : '') };
  });
  for (let i = l.length; i--;) if (l[i].fim && Date.parse(l[i].fim) < Date.now()) l.splice(i, 1);
  l.sort((x, y) => y.br - x.br || x.t - y.t);
  fs.writeFileSync(OUT, JSON.stringify({ at, l })); console.log(l.length + ' brilhantes aumentados, de ' + new Date(at).toISOString());
})().catch(e => { console.error('PoryPro: ' + e.message); process.exit(fs.existsSync(OUT) ? 0 : 1) });
