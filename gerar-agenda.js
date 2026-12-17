/* Gera calendario.ics (tudo) e principais.ics (sem chefes, pesquisas, passes e ligas) a partir dos eventos do index.html. Uso: node gerar-agenda.js
   Rode sempre que os eventos mudarem. */
process.env.TZ = 'America/Sao_Paulo';
const fs = require('fs'), path = require('path');
const file = n => path.join(__dirname, n);
const html = fs.readFileSync(file('index.html'), 'utf8').replace(/\r\n/g, '\n');
const a = html.indexOf("const BASE="), b = html.indexOf('/* Pokémon: chave|');
if (a < 0 || b < a) throw new Error('Não achei o bloco de eventos no index.html');
const { E, BASE } = new Function(html.slice(a, b) + ';return {E,BASE}')();

const p = n => String(n).padStart(2, '0');
const utc = d => d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + '00Z';
const day = d => d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
/* o formato pede linhas de até 75 bytes */
const fold = l => {
  let out = '', n = 0;
  for (const c of l) { const k = Buffer.byteLength(c); if (n + k > 74) { out += '\r\n '; n = 1; } out += c; n += k; }
  return out;
};

const isBoss = e => e.c === 'rd' && e.d.startsWith('Nas ');
function make(name, title, list) {
const stamp = day(new Date()) + 'T000000Z', ids = new Set(), L = [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SavyGO//Calendario//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
  'X-WR-CALNAME:' + title, 'X-WR-TIMEZONE:America/Sao_Paulo',
  'X-WR-CALDESC:Eventos do Pokémon GO\\, horário de Brasília. ' + BASE,
  'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'];
for (const e of list) {
  const s = new Date(e.s), f = new Date(e.e);
  if (ids.has(e.id)) throw new Error('id repetido: ' + e.id);
  if (!(f > s)) throw new Error('data inválida: ' + e.id);
  ids.add(e.id);
  const all = e.s.endsWith('T00:00') && e.e.endsWith('T23:59');
  const end = new Date(f.getFullYear(), f.getMonth(), f.getDate() + 1);
  const text = [e.d, ...e.sec.map(([h, l]) => h + ':\n' + l.map(x => '• ' + x).join('\n')), 'Ver no site: ' + BASE + '#' + e.id].join('\n\n');
  L.push('BEGIN:VEVENT', 'UID:' + e.id + '@calendariosavygo.github.io', 'DTSTAMP:' + stamp,
    all ? 'DTSTART;VALUE=DATE:' + day(s) : 'DTSTART:' + utc(s), all ? 'DTEND;VALUE=DATE:' + day(end) : 'DTEND:' + utc(f),
    'SUMMARY:' + esc((isBoss(e) ? 'Reides: ' : '') + e.t), 'DESCRIPTION:' + esc(text), 'URL:' + BASE + '#' + e.id,
    'TRANSP:TRANSPARENT', 'END:VEVENT');
}
L.push('END:VCALENDAR');
fs.writeFileSync(file(name), L.map(fold).join('\r\n') + '\r\n');
console.log(name + ': ' + list.length + ' eventos');
}
make('calendario.ics', 'Calendário SavyGO', E);
make('principais.ics', 'SavyGO: principais', E.filter(e => !isBoss(e) && e.c !== 'ps' && e.c !== 'gb'));
