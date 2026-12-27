// Vazamentos automáticos: o canal Datamining do Discord do Pokemod é "seguido" por um canal chamado "vazamentos" num servidor nosso.
// O robô "Leitor SavyGO" (segredo DISCORD_TOKEN, só ver canais e ler histórico) lê esse canal, faz um rascunho em português e guarda em pokemod.json com "auto": 1. O rascunho NÃO aparece no site: o check-up diário lê "en" (o original), escreve o texto certo e tira "auto". Sem revisão, só aparece depois de 36 horas (gerar-vazamentos.js).
// Só entra mensagem copiada do servidor do Pokemod: conversa de outra pessoa no canal é ignorada. Propaganda do aplicativo deles não entra.
// O log é público: nunca escreva nele nome de servidor, de pessoa, link do canal ou o token.
const fs = require('fs');
const POKEMOD = '603592836046389259', API = process.env.DISCORD_API || 'https://discord.com/api/v10', ARQ = 'pokemod.json';

// Nomes oficiais em português, trocados ANTES de traduzir (o tradutor erra os nomes do jogo)
const PRE = [[/Type:?\s*Null/gi, 'Tipo Nulo'], [/Memory Shards/gi, 'Fragmentos de Memória'], [/Memory Shard/gi, 'Fragmento de Memória'], [/Memory Discs?/gi, 'disco de memória'], [/Multi-?\s?Attack/gi, 'Multiataque'],
  [/Super Mega Raid Day/gi, 'Dia de Super Megarreides'], [/Mega Raids?\b/gi, 'Megarreides'], [/Raid Day/gi, 'Dia de Reides'], [/Raid Hour/gi, 'Hora de Reides'], [/Spotlight Hour/gi, 'Hora em Destaque'], [/Community Day/gi, 'Dia Comunitário'], [/Max Monday/gi, 'Segunda Max'],
  [/Max Battles/gi, 'Batalhas Max'], [/Max Battle/gi, 'Batalha Max'], [/Dynamax/gi, 'Dinamax'], [/Adventure Effects/gi, 'Efeitos de Aventura'], [/Adventure Effect/gi, 'Efeito de Aventura'], [/Special Backgrounds?/gi, 'Fundo Especial'], [/Stardust/gi, 'Poeira Estelar'],
  [/Lucky Trades?/gi, 'Troca com sorte garantida'], [/PokéStops?|PokeStops?/gi, 'Poképarada'], [/Game ?Master/gi, 'arquivo principal do jogo'], [/\bRaids\b/g, 'Reides'], [/\braids\b/g, 'reides'], [/\bRaid\b/g, 'Reide'], [/\braid\b/g, 'reide'], [/\bATK\b/g, 'ataque'], [/\bDEF\b/g, 'defesa'], [/\bSTA\b/g, 'PS'], [/\bLv\.?\s?(\d)/g, 'nível $1']];
const POS = [[/\bPCs?\b/g, 'CP'], [/\bshiny\b/gi, 'Brilhante'], [/(^|\s)às academias\b/gi, "$1aos Ginásios"], [/\bas academias\b/gi, 'os Ginásios'], [/academias\b/gi, 'Ginásios'], [/academia\b/gi, 'Ginásio'], [/\bIncursões\b/gi, 'Reides'], [/\bIncursão\b/gi, 'Reide'], [/\bNiantic\b/g, 'Scopely'], [/\bdatamine\b/gi, 'análise dos arquivos'], [/\s+([.,;:!?])/g, '$1']];
const troca = (s, l) => l.reduce((a, [r, v]) => a.replace(r, v), s);

const PROPAGANDA = /rootless|bootloader|\bultimate\b|patreon|subscri|giveaway|discount|\bcoupon|\bsale\b|% off|premium|licen[cs]e|changelog|bug ?fix|spoof|joystick|\bbanned?\b|pokemod (v?\d|app|pro|lite|update|is )|(our|the) (app|mod)\b|download (it|now|here|the)|https?:\/\/\S*\.apk/i;
const limpa = s => s.replace(/<a?:\w+:\d+>/g, '').replace(/<[@#][!&]?\d+>/g, '').replace(/@(everyone|here)/g, '').replace(/\[([^\]]+)\]\(<?https?:[^)]+\)/g, '$1').replace(/<?https?:\/\/\S+>?/g, '').replace(/\bpokemod\.dev\S*/gi, '')
  .replace(/^[ \t]*(#{1,3}|>|-#)[ \t]+/gm, '').replace(/#Pok[eé]monGO\b/gi, 'Pokémon GO').replace(/#[A-Za-z]\w+/g, '').replace(/\*\*|__|~~|\|\||`+/g, '').replace(/[ \t]+/g, ' ');

async function traduz(t) {
  if (/^\S*[a-z\d][A-Z_]\S*$|^[A-Z\d_]+$/.test(t)) return t; // nome de código (DittoSpring2026A): não traduz
  const r = await fetch((process.env.TRADUTOR || 'https://translate.googleapis.com/translate_a/single') + '?client=gtx&sl=en&tl=pt&dt=t&q=' + encodeURIComponent(troca(t, PRE)), { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('tradutor ' + r.status);
  const s = (await r.json())[0].map(p => p[0]).join('').trim(); if (!s) throw new Error('tradutor vazio');
  return troca(s, POS);
}
// Primeiro Pokémon citado (também dentro de nomes de código, como DittoSpring2026) vira a imagem do cartão
function imagem(t) {
  const w = {}; new Function('window', fs.readFileSync('pokemon-trocas.js', 'utf8'))(w);
  const s = t.replace(/Type:?\s*Null/gi, 'Tipo: Nulo'); let m = null;
  for (const [n, id] of w.PKT) { if (n.length < 3 || / com | de /.test(n)) continue; const r = new RegExp('(^|[^\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^\\p{Ll}]|$)', 'u').exec(s); if (r && (!m || r.index < m.i || r.index === m.i && n.length > m.n) && fs.existsSync('img/go/' + id + '.webp')) m = { i: r.index, n: n.length, id: String(id) } }
  if (!m && /Tipo: Nulo/.test(s)) return '772';
  return m ? m.id : '';
}
async function api(c) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + c, { headers: { authorization: 'Bot ' + process.env.DISCORD_TOKEN, 'user-agent': 'DiscordBot (https://calendariosavygo.github.io, 1.0)' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 && i < 3) { await new Promise(z => setTimeout(z, 1000 * Math.min(30, 1 + +(r.headers.get('retry-after') || 1)))); continue }
    if (!r.ok) throw new Error('Discord respondeu ' + r.status);
    return r.json();
  }
}
module.exports = async function () {
  if (!process.env.DISCORD_TOKEN) return console.log('Discord: sem DISCORD_TOKEN, nada a ler');
  const canais = [];
  for (const g of await api('/users/@me/guilds')) for (const c of await api('/guilds/' + g.id + '/channels')) if ((c.type === 0 || c.type === 5) && /vazamentos/i.test(c.name)) canais.push(c.id);
  if (!canais.length) throw new Error('o robô não enxerga nenhum canal "vazamentos"');
  const lista = JSON.parse(fs.readFileSync(ARQ, 'utf8')), vistos = new Set(lista.map(p => p.dc).filter(Boolean)), ids = new Set(lista.map(p => p.id).filter(Boolean));
  let lidas = 0, segue = 0, outras = 0, prop = 0, novas = 0;
  for (const c of canais) for (const m of (await api('/channels/' + c + '/messages?limit=50')).reverse()) {
    lidas++;
    if (m.type === 12) { segue++; if (process.env.MOSTRA) console.log('  aviso de canal seguido:', m.content); continue }
    if (!m.message_reference || m.message_reference.guild_id !== POKEMOD || !m.webhook_id) { outras++; continue }
    const dc = m.message_reference.message_id || m.id; if (vistos.has(dc)) continue; vistos.add(dc);
    const bruto = [m.content, ...(m.embeds || []).flatMap(e => [e.title, e.description, ...(e.fields || []).map(f => f.name + ': ' + f.value)])].filter(Boolean).join('\n');
    const id = (/(?:x|twitter|fxtwitter|vxtwitter|fixupx)\.com\/thepokemodgroup\/status\/(\d+)/i.exec(m.content + ' ' + (m.embeds || []).map(e => e.url).join(' ')) || [])[1] || '';
    if (id && ids.has(id)) continue;
    if (PROPAGANDA.test(bruto)) { prop++; continue }
    const li = limpa(bruto).split('\n').map(s => s.trim()).filter(s => /[\p{L}\d]{2}/u.test(s) && s !== 'Pokémon GO').slice(0, 14);
    if (li.join(' ').length < 15) continue;
    const pt = []; for (const l of li) pt.push(await traduz(l));
    let titulo = pt[0].replace(/[.:]$/, ''), txt = pt.slice(1);
    if (titulo.length > 90) { titulo = titulo.slice(0, 90).replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '') + '…'; txt = pt }
    if (!txt.length) txt = [pt[0]];
    lista.push({ id, dc, auto: 1, data: m.message_reference.message_id ? new Date(Number(BigInt(dc) >> 22n) + 1420070400000).toISOString() : m.timestamp, pk: imagem(li.join('\n')), titulo, txt, en: li.join('\n') });
    if (id) ids.add(id); novas++;
  }
  if (novas) { lista.sort((a, b) => Date.parse(b.data) - Date.parse(a.data)); fs.writeFileSync(ARQ, JSON.stringify(lista.slice(0, 80), null, 1) + '\n') }
  console.log(`Discord: ${canais.length} canal, ${lidas} mensagens lidas, ${segue} aviso de canal seguido, ${novas} novas, ${prop} propagandas, ${outras} que não são do Pokemod`);
};
