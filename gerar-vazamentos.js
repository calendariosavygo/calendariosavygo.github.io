// Gera vazamentos.json: notícias do Pokémon GO Hub (traduzidas) e arquivos novos achados pelos PokeMiners.
// Roda sozinho no GitHub Actions (.github/workflows/vazamentos.yml). Se uma fonte falhar, mantém o que já tinha.
const fs = require('fs');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const OUT = 'vazamentos.json';
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { noticias: [], arquivos: [] };

const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();
const raw = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1') : '' };
// Imagem da matéria: media:content, enclosure ou a primeira <img> do texto
const imagem = x => { const m = x.match(/<media:(?:content|thumbnail)[^>]+url="([^"]+)"/) || x.match(/<enclosure[^>]+url="([^"]+)"[^>]*type="image/) || (raw(x, 'content:encoded') + raw(x, 'description')).match(/<img[^>]+src="([^"]+)"/); return m && /^https:\/\//.test(m[1]) ? m[1].replace(/&amp;/g, '&') : '' };
// Primeiros parágrafos (até ~700 letras) para o leitor do site; a matéria inteira fica no link da fonte
const pars = x => { const h = raw(x, 'content:encoded') || raw(x, 'description'), out = []; let n = 0; for (const m of h.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) { const p = ent(m[1]); if (p.length < 40 || /^The post |appeared first on/i.test(p)) continue; out.push(p); n += p.length; if (n > 700 || out.length >= 3) break } if (!out.length) { const t = ent(h).replace(/The post .*$/, "").replace(/\s*(Continue reading|Read more)[\s\S]*$/i, "").replace(/\s*\[(…|\.\.\.)\]\s*$/, "…"); if (t.length > 60) out.push(t.length < 700 ? t : t.slice(0, 700).replace(/\s+\S*$/, "") + "…") } return out };
const ogimg = async l => { try { const h = await (await fetch(l, { headers: UA })).text(); const m = h.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) || h.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/); return m && /^https:/.test(m[1]) ? m[1].replace(/&amp;/g, "&") : "" } catch { return "" } };
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? ent(m[1]) : '' };

async function traduz(t) {
  if (!t) return t;
  try {
    t = PRE.reduce((a, [r, v]) => a.replace(r, v), t);
    const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=' + encodeURIComponent(t));
    const j = await r.json();
    return glos(j[0].map(p => p[0]).join('') || t);
  } catch { return t }
}
// Termos do jeito que o grupo fala (o tradutor erra os nomes do jogo)
const GL = [[/Spotlight Hour/gi, 'Hora do Holofote'], [/Hora em destaque/gi, 'Hora do Holofote'], [/Raid Hour/gi, 'Hora da Reide'],
  [/Dia de Raid/gi, 'Dia de Reides'], [/\bRaids?\b/g, m => m.length > 4 ? 'reides' : 'reide'], [/\bataques? (de )?cinco estrelas/gi, 'reides de cinco estrelas'],
  [/ataques? (de |com |ao )?(chefes?|Mega)/gi, 'reides de $2'], [/Guia de ataque ao/gi, 'Guia de reide do'], [/Guia de ataque/gi, 'Guia de reide'],
  [/Dia d[ae] Comunidade|Dia Comunitário/gi, 'Dia Comunitário'], [/Pesquisa cronometrada/gi, 'Pesquisa temporária'], [/Chuvas Menores/gi, 'Chuvas de Minior'],
  [/Max Monday/gi, 'Segunda Max'], [/Armored Mewtwo/gi, 'Mewtwo Armadurado'], [/Clone Pokémon/gi, 'Pokémon Clonados'], [/brilhantes?/gi, m => m],
  [/\bshiny\b/gi, 'brilhante'], [/negociação|comércio/gi, 'troca'], [/negociações/gi, 'trocas']];
GL.push([/academias?/gi, m => m.length > 8 ? 'ginásios' : 'ginásio'], [/\b(d?)os reides\b/g, '$1as reides'], [/\b(n?)os reides\b/g, '$1as reides'], [/\bdo reide\b/g, 'da reide']);
const PRE = [[/Super Mega Raid Day/g, 'Dia de Super Mega Reides'], [/Raid Day/g, 'Dia de Reides'], [/Raid Pass(es)?/g, 'Passes de Reide'],
  [/Lucky Trades?/g, 'Trocas da Sorte'], [/Spotlight Hour/g, 'Hora do Holofote'], [/Raid Hour/g, 'Hora da Reide'], [/Community Day/g, 'Dia Comunitário']];
GL.push([/\braids\b/g, 'reides'], [/\braid\b/g, 'reide'], [/\bCandy\b/g, 'Doces']);
GL.push([/\bbrilhantes? ([A-ZÀ-Ú][\w-]+)/g, '$1 brilhante'], [/\bDynamax\b/g, 'Dinamax']);
const corta = s => s.length < 250 ? s : s.slice(0, 250).replace(/\s+\S*$/, '') + '…';
const glos = s => GL.reduce((a, [r, v]) => a.replace(r, v), s);

const FORA = /Pokémon Sleep|TCG|Pokémon Champions|Niantic Spatial|Story|Monopoly|Pokopia|Pokémon Legends/i;
// Só entra o que é vazamento ou rumor (anúncio oficial fica de fora)
const VAZ = /datamin|data-min|\bleak|rumou?r|spotted in|found in (the )?(game )?(code|files)|code (reveals|suggests|hints)|files? reveal|unreleased|could be coming|may be coming|might be coming|tease/i;
const FONTES = [
  { nome: 'Pokémon GO Hub', url: 'https://pokemongohub.net/feed/', go: () => true },
  { nome: 'Dexerto', url: 'https://www.dexerto.com/pokemon/feed/', go: i => /Pok[eé]mon Go\b/i.test(i.t) },
  { nome: 'GamesRadar', url: 'https://www.gamesradar.com/feeds/tag/pokemon-go/', go: i => /Pok[eé]mon Go\b/i.test(i.t + i.r) },
  { nome: 'TheGamer', url: 'https://www.thegamer.com/feed/tag/pokemon-go/', go: i => /Pok[eé]mon Go\b/i.test(i.t + i.r) },
  { nome: 'Pokémon Blog', url: 'https://www.pokemonblog.com/feed/', go: i => /Pok[eé]mon Go\b/i.test(i.t) },
];
// Abre a matéria já traduzida para o português pelo Google Tradutor
const pt = l => { const u = new URL(l); return `https://${u.hostname.replace(/-/g, '--').replace(/\./g, '-')}.translate.goog${u.pathname}?_x_tr_sl=en&_x_tr_tl=pt&_x_tr_hl=pt-BR` };

// Notícia importante: anúncio, negócio, mudança no jogo. Guia, lista de times e evento do dia a dia ficam de fora (já estão no calendário).
const GUIA = /guide|guia|tier list|best .*team|how to|counters?\b|last minute|this week in|news this week|spotlight hour|raid day|community day|research|event$/i;
const importante = i => i.f === 'Pokémon GO Hub' ? i.c[0] === 'News' && !GUIA.test(i.t) : !GUIA.test(i.t) && !/shoots|arrest|police|dead|killed|stolen|theft|card/i.test(i.t);

async function noticias() {
  const vaz = [], imp = [];
  for (const f of FONTES) {
    try {
      const r = await fetch(f.url, { headers: UA });
      if (!r.ok) throw new Error(r.status);
      const xml = await r.text();
      xml.split('<item>').slice(1).map(x => {
        const cats = [...x.matchAll(/<category>([\s\S]*?)<\/category>/g)].map(m => ent(m[1]));
        return { t: tag(x, 'title'), l: tag(x, 'link'), d: new Date(tag(x, 'pubDate')).toISOString(), c: cats, r: tag(x, 'description').replace(/The post .*$/, '').slice(0, 260), f: f.nome, img: imagem(x), p: pars(x) };
      }).filter(i => i.t && f.go(i) && !FORA.test(i.c[0] || '') && !FORA.test(i.t)).forEach(i => {
        if (VAZ.test(i.t + ' ' + i.c.join(' ') + ' ' + i.r)) vaz.push(i); else if (importante(i)) imp.push(i);
      });
    } catch (e) { console.error(f.nome, e.message) }
  }
  // Guarda o que já tinha (vazamentos por 120 dias, notícias por 45), mesmo que já tenha saído do feed
  const junta = async (antigos, novos, dias, max) => {
    const lim = Date.now() - dias * 864e5, mapa = new Map((antigos || []).filter(n => n.pt && Date.parse(n.data) > lim).map(n => [n.link, n]));
    for (const i of novos) {
      if (Date.parse(i.d) < lim) continue;
      const tx = async () => { const o = []; for (const p of i.p) o.push(await traduz(p)); return o };
      if (mapa.has(i.l)) { const n = mapa.get(i.l); if (!n.txt || !n.txt.length || !n.img) { n.img = i.img || n.img || await ogimg(i.l); n.txt = await tx() } continue }
      mapa.set(i.l, { titulo: await traduz(i.t), resumo: corta(await traduz(i.r.replace(/\s*\[…\]|\s*\[\.\.\.\]/, ''))), link: i.l, pt: pt(i.l), data: i.d, fonte: i.f, img: i.img || await ogimg(i.l), txt: await tx() });
    }
    return [...mapa.values()].sort((a, b) => b.data.localeCompare(a.data)).slice(0, max);
  };
  return { vaz: await junta(old.noticias, vaz, 120, 30), imp: await oficiais() };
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
const PAL = { HALLOWEEN: 'Halloween', ANNIVERSARY: 'aniversário', GIGANTAMAX: 'Gigantamax', METEOR: 'meteoro', BLUE: 'azul', GREEN: 'verde', RED: 'vermelho',
  INDIGO: 'anil', ORANGE: 'laranja', VIOLET: 'violeta', YELLOW: 'amarelo', HOLIDAY: 'festivo', WINTER: 'inverno', SUMMER: 'verão', SPRING: 'primavera', FALL: 'outono',
  NEW: 'novo', YEAR: 'ano', SHADOW: 'sombroso', THAILAND: 'Tailândia', JAPAN: 'Japão', KOREA: 'Coreia', BRAZIL: 'Brasil', DYNAMAX: 'Dinamax', WILDAREA: 'Área Selvagem', GOGGLES: 'óculos', MEGA: 'Mega', COSTUME: 'traje', FEMALE: 'fêmea', MALE: 'macho' };
const nomeForma = f => f.split('_').filter((w, i) => w && !/^\d{1,2}$/.test(w) && !(i === 0 && w.length === 1))
  .map(w => PAL[w] || w.toLowerCase()).join(' ');

async function arquivos() {
  const h = { ...UA, Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) h.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const r = await fetch('https://api.github.com/repos/PokeMiners/pogo_assets/commits?per_page=40', { headers: h });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const out = [], vistos = new Set();
  for (const c of await r.json()) {
    if (c.parents && c.parents.length > 1) continue; // merges repetem os arquivos
    const d = await (await fetch(c.url, { headers: h })).json();
    for (const f of d.files || []) {
      const m = f.filename.match(/^Images\/Pokemon - 256x256\/(?:Addressable Assets\/)?pm(\d+)(?:\.f([A-Z0-9_]+))?(?:\.c([A-Z0-9_]+))?(\.g2)?\.icon\.png$/);
      if (f.status !== 'added' || !m) continue;
      const forma = nomeForma(m[2] || m[3] || ''), k = m[1] + '|' + forma, n = out.filter(o => o.dex === +m[1]).length;
      if (vistos.has(k) || n >= 2) continue; // no máximo 2 por Pokémon (o Minior tem 14 cores)
      vistos.add(k);
      out.push({ dex: +m[1], forma, img: 'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/' + f.filename.split('/').map(encodeURIComponent).join('/'), data: c.commit.author.date });
      if (out.length >= 24) return out;
    }
  }
  return out;
}

(async () => {
  const antes = JSON.stringify({ n: old.noticias, i: old.importantes, a: old.arquivos }), novo = { ...old };
  try { const n = await noticias(); novo.noticias = n.vaz; novo.importantes = n.imp } catch (e) { console.error('notícias:', e.message) }
  try { novo.arquivos = await arquivos() } catch (e) { console.error('arquivos:', e.message) }
  const depois = JSON.stringify({ n: novo.noticias, i: novo.importantes, a: novo.arquivos });
  if (antes === depois && fs.existsSync(OUT)) return console.log('sem novidade');
  novo.atualizado = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify(novo, null, 1));
  console.log('vazamentos', novo.noticias.length, 'importantes', (novo.importantes || []).length, 'arquivos', novo.arquivos.length);
})();
