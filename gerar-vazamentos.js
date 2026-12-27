// Gera vazamentos.json: notícias oficiais (site do Pokémon GO em português) e vazamentos do The Pokemod Group.
// Vazamentos: a ÚNICA fonte é o X @thepokemodgroup (pedido do usuário, 27/12/2026), em pokemod.json. O X não deixa robô sem conta ler o perfil, por isso as postagens novas vêm do canal Datamining do Discord deles (pokemod-discord.js).
// Roda sozinho no GitHub Actions (.github/workflows/vazamentos.yml). Se uma fonte falhar, mantém o que já tinha.
const fs = require('fs');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const OUT = 'vazamentos.json';
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { noticias: [], arquivos: [] };

const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();
const corta = s => s.length < 250 ? s : s.slice(0, 250).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '') + '…';

const X = 'https://x.com/thepokemodgroup';
function pokemod() {
  // auto = rascunho do robô, à espera da revisão do check-up diário; passadas 36 horas, aparece mesmo assim
  return JSON.parse(fs.readFileSync('pokemod.json', 'utf8')).filter(p => !p.fora && (!p.auto || Date.now() - Date.parse(p.em || p.data) > 36 * 36e5)).map(p => {
    if (!p.titulo || !p.txt || !p.txt.length || isNaN(Date.parse(p.data)) || !/^\d*$/.test(p.id || '')) throw new Error('pokemod.json: ' + (p.titulo || 'postagem sem título'));
    return { titulo: p.titulo, resumo: corta(p.txt.join(' ')), link: p.id ? X + '/status/' + p.id : X, data: new Date(p.data).toISOString(), fonte: 'The Pokemod Group', pk: p.pk || '', txt: p.txt, ok: p.ok || '', selo: p.ok ? p.selo || 'Confirmado' : '', x: p.id ? 2 : 1 };
  }).sort((a, b) => b.data.localeCompare(a.data));
}
// Notícias: só as oficiais, do site do Pokémon GO em português (link direto, sem tradutor)
const OF = 'https://pokemongolive.com';
async function oficiais() {
  const h = await (await fetch(OF + '/pt_BR/news', { headers: UA })).text();
  const cards = [...h.matchAll(/<a href="(\/pt_BR\/news\/[^"]+)"[^>]*class="_newsCard_[^"]*">([\s\S]*?)<\/a>/g)].map(m => {
    const img = (m[2].match(/<img src="(https:\/\/[^"]+)"/) || [])[1] || '', ts = +(m[2].match(/timestamp="(\d+)"/) || [])[1] || 0;
    const t = ent((m[2].match(/_newsCardTitle_[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '');
    return { link: OF + m[1], titulo: t, img: img.replace(/&amp;/g, '&'), data: ts ? new Date(ts).toISOString() : '' };
  }).filter(c => c.titulo && c.data);
  if (cards.length < 3) throw new Error('lista oficial vazia');
  const ant = new Map((old.importantes || []).filter(n => n.of).map(n => [n.link, n])), out = [];
  for (const c of cards.sort((a, b) => b.data.localeCompare(a.data)).slice(0, 20)) {
    const o = ant.get(c.link);
    if (o && o.txt && o.txt.length) { out.push({ ...o, titulo: c.titulo, img: c.img || o.img }); continue }
    let txt = [];
    try {
      const a = await (await fetch(c.link, { headers: UA })).text();
      for (const m of a.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) { const p = ent(m[1]); if (p.length < 40 || p.length > 700 || /[{}]|schema\.org/.test(p)) continue; txt.push(p); if (txt.length >= 3 || txt.join(' ').length > 700) break }
    } catch (e) { }
    out.push({ titulo: c.titulo, resumo: corta(txt.join(' ')), link: c.link, pt: c.link, data: c.data, fonte: 'Pokémon GO (oficial)', img: c.img, txt, of: 1 });
  }
  return out;
}

(async () => {
  const antes = JSON.stringify({ n: old.noticias, i: old.importantes, a: old.arquivos }), novo = { ...old, arquivos: [] }; // "arquivos" vazio: páginas antigas em cache ainda leem este campo
  try { await require('./pokemod-discord.js')() } catch (e) { console.error('Discord:', e.message); fs.writeFileSync('discord-falhou', '') } // a última etapa do workflow falha se este arquivo existir, e o check-up avisa
  novo.noticias = pokemod().slice(0, 30);
  try { novo.importantes = await oficiais() } catch (e) { console.error('notícias:', e.message) }
  if (antes === JSON.stringify({ n: novo.noticias, i: novo.importantes, a: novo.arquivos })) return console.log('sem novidade');
  novo.atualizado = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify(novo, null, 1));
  console.log('vazamentos', novo.noticias.length, 'importantes', (novo.importantes || []).length);
})();
