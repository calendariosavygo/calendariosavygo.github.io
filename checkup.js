/* Check-up do Calendário SavyGO: abre o site num Chrome sem janela, toca em todos os botões no celular e no computador
   e confere enquadramento, proporção, imagens, textos, erros, links e dados.
   Uso: node checkup.js [endereço ou pasta do site] [pasta de saída]. Com uma pasta (ex.: "."), testa os arquivos dela antes de publicar. Só leitura: não envia formulário preenchido nem grava nada no banco.
   Saída: resumo na tela, relatorio.json e fotos das telas. Código 1 = achou erro. Precisa do Node 22 e do Chrome (ou CHROME=caminho). */
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ALVO = process.argv[2] || 'https://calendariosavygo.github.io/', PASTA = /^https?:/.test(ALVO) ? '' : path.resolve(ALVO), URL0 = PASTA ? 'http://localhost:8123/' : ALVO, OUT = path.resolve(process.argv[3] || 'checkup-saida');
const TELAS = (process.env.TELAS || '360x640,390x760,1280x800').split(',').map(t => t.split('x').map(Number));
const PROC = [], z = m => new Promise(r => setTimeout(r, m)), R = [], CONT = {}, LINKS = new Set(); fs.mkdirSync(OUT, { recursive: true });
const nota = (nivel, tela, onde, texto) => { if (!R.some(x => x.nivel === nivel && x.tela === tela && x.texto === texto && x.onde === onde)) R.push({ nivel, tela, onde, texto }) };
const chrome = () => { if (process.env.CHROME) return process.env.CHROME; const L = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const b of ['/opt/pw-browsers', os.homedir() + '/.cache/ms-playwright']) try { for (const d of fs.readdirSync(b)) for (const s of ['chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux/headless_shell', 'chrome-headless-shell-linux64/chrome-headless-shell']) L.push(path.join(b, d, s)) } catch (e) { }
  const a = L.find(f => fs.existsSync(f)); if (!a) throw new Error('Chrome não encontrado: defina CHROME=caminho'); return a };

/* roda dentro da página */
const DENTRO = () => {
  const vis = e => { if (!e.isConnected || e.closest('[hidden],[aria-hidden=true]') || !e.checkVisibility()) return false; /* checkVisibility: o que está dentro de lista fechada não conta */ const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && s.pointerEvents !== 'none' };
  const nome = e => ((e.getAttribute('aria-label') || e.innerText || e.alt || e.placeholder || e.className || e.tagName) + '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const topo = () => { const L = [...document.querySelectorAll('dialog[open]')]; return L[L.length - 1] || null };
  const rolavel = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return p } return null };
  const alvo = 'button,summary,[role=button],[role=tab],a[href],input:not([type=file]):not([type=hidden]),select,textarea';
  window.CK = {
    abertas: [], topo, nome,
    lista() { const D = topo() || document.body; return [...D.querySelectorAll('button,summary,[role=button],a[href]')].filter(e => vis(e) && (topo() || !e.closest('dialog'))) },
    audita() {
      const P = [], D = topo(), raiz = D || document.body, W = innerWidth, H = innerHeight, cel = W < 700, de = document.documentElement;
      if (de.scrollWidth > de.clientWidth + 1) P.push(['erro', 'a página rola para o lado (' + (de.scrollWidth - de.clientWidth) + ' px)']);
      if (D) { const r = D.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) P.push(['erro', 'a janela sai da tela: ' + [r.left, r.top, W - r.right, H - r.bottom].map(Math.round)]);
        if (D.id !== 'menu' && Math.abs(r.left - (de.clientWidth - r.right)) > 3) P.push(['erro', 'a janela não está centralizada: sobra ' + Math.round(r.left) + ' px na esquerda e ' + Math.round(de.clientWidth - r.right) + ' na direita']);
        if (D.id !== 'menu' && cel && (r.left < 8 || Math.abs(r.top - (H - r.bottom)) > 3)) P.push(['erro', 'no celular a janela tem que ficar no centro, com margem em volta']);
        for (const e of [D, ...D.querySelectorAll('*')]) if (/auto|scroll|hidden/.test(getComputedStyle(e).overflowX) && e === D && e.scrollWidth > e.clientWidth + 1) P.push(['erro', 'a janela rola para o lado (' + (e.scrollWidth - e.clientWidth) + ' px)']) }
      const T = [...raiz.querySelectorAll('*')].filter(e => (D || !e.closest('dialog')) && !e.closest('svg') && vis(e));
      for (const e of T) { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        if ((r.right > W + 1.5 || r.left < -1.5) && !rolavel(e) && s.position !== 'fixed') P.push(['erro', 'sai da tela: ' + nome(e)]);
        const txt = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
        if (txt && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis' && !/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2) P.push(['erro', 'texto cortado: ' + nome(e)]);
        if (e.matches('button') && e.scrollWidth > e.clientWidth + 2 && s.overflowX === 'visible') P.push(['erro', 'conteúdo maior que o botão: ' + nome(e)]);
        if (txt && parseFloat(s.fontSize) < 10.5) P.push(['aviso', 'letra de ' + s.fontSize + ': ' + nome(e)]) }
      for (const i of T.filter(e => e.tagName === 'IMG')) { if (i.complete && !i.naturalWidth) P.push(['erro', 'imagem quebrada: ' + (i.getAttribute('src') || '').slice(0, 90)]);
        else if (i.naturalWidth && getComputedStyle(i).objectFit === 'fill') { const a = i.naturalWidth / i.naturalHeight, b = i.clientWidth / i.clientHeight; if (i.clientHeight && Math.abs(a / b - 1) > .06) P.push(['erro', 'imagem esticada: ' + (i.getAttribute('src') || '').slice(0, 90)]) } }
      const t = raiz.innerText || '', m = t.match(/.{0,25}(undefined|\bNaN\b|\[object|Invalid Date|\bnull\b|\$\{|�).{0,25}/); if (m) P.push(['erro', 'texto com defeito: ' + m[0]]);
      const p = t.match(/.{0,20}(\bPC\b|Niantic).{0,20}/); if (p) P.push(['erro', 'termo proibido: ' + p[0]]);
      const A = T.filter(e => e.matches(alvo)), txtlink = e => e.tagName === 'A' && getComputedStyle(e).display === 'inline';
      if (cel) for (const e of A) { const r = e.getBoundingClientRect(); if (!txtlink(e) && (r.height < 43.5 || r.width < 40)) P.push(['aviso', 'toque pequeno (' + Math.round(r.width) + 'x' + Math.round(r.height) + '): ' + nome(e)]);
        if (e.matches('input,select,textarea') && parseFloat(getComputedStyle(e).fontSize) < 16) P.push(['aviso', 'campo com letra menor que 16 px dá zoom no iPhone: ' + nome(e)]) }
      const F = A.filter(e => { if (txtlink(e)) return false; for (let q = e; q && q !== raiz; q = q.parentElement) if (/fixed|sticky/.test(getComputedStyle(q).position)) return false; return true });
      for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j]; if (a.contains(b) || b.contains(a)) continue; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(), w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 4 && h > 4) P.push(['erro', 'um botão por cima do outro: ' + nome(a) + ' / ' + nome(b)]) }
      return P },
    foto() { const D = topo(); return [location.hash, scrollY, document.querySelectorAll('dialog[open]').length, D && D.id, (D || document.body).innerHTML.length, [...document.querySelectorAll('[aria-selected=true],[aria-pressed=true],details[open],.on')].length, CK.abertas.length, document.activeElement && document.activeElement.id].join('|') },
    async toca(i) {
      const L = CK.lista(); let e = L[i]; if (!e) return { sumiu: 1 };
      const o = { n: nome(e), href: e.tagName === 'A' ? e.href : '', dis: !!e.disabled }; if (o.dis) return o;
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await new Promise(r => setTimeout(r, 60));
      /* a tela pode se redesenhar nessa espera (o ranking redesenha quando os dados chegam): o toque vai no botão novo, não no que já saiu da página */
      if (!e.isConnected) { e = CK.lista().find(x => nome(x) === o.n); if (!e) return { sumiu: 1 }; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }) }
      const r = e.getBoundingClientRect(), q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (q && !e.contains(q) && !q.contains(e) && r.top >= 0 && r.bottom <= innerHeight) o.coberto = nome(q);
      let mud = 0; const ob = new MutationObserver(x => mud += x.filter(y => !(y.target.closest || (() => 1)).call(y.target, '#cd')).length); ob.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
      const a = CK.foto(); (q && e.contains(q) ? q : e).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); await new Promise(r => setTimeout(r, 260)); ob.disconnect();
      o.reagiu = CK.foto() !== a || mud > 0; o.ativo = e.matches('[aria-selected=true],[aria-current=page],[aria-pressed=true]'); o.janela = topo() ? (topo().id || topo().className) : ''; return o },
    async fecha() { for (let k = 0; k < 6 && topo(); k++) { const D = topo(), x = [...D.querySelectorAll('.x,[data-x]')].find(vis); if (!x) { D.close(); return 'sem botão de fechar' } x.click(); await new Promise(r => setTimeout(r, 200)) } return topo() ? 'a janela não fecha no ×' : '' } };
  document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager');
  new MutationObserver(() => document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')).observe(document.body, { childList: true, subtree: true });
};
process.on('exit', () => { for (const c of PROC) try { c.kill() } catch (e) { } });
/* antes da página: nada sai do site nem pede permissão durante o teste */
const ANTES = d => `(()=>{${d ? `const D0=Date,dif=${d}-D0.now();window.Date=class extends D0{constructor(...a){a.length?super(...a):super(D0.now()+dif)}static now(){return D0.now()+dif}};` : ''}
  const ab=u=>{window.CK&&CK.abertas.push(String(u));return{closed:false,close(){},focus(){},document:{write(){},close(){}}}};window.open=ab;
  try{navigator.share=async()=>ab('compartilhar')}catch(e){} try{Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{ab('copiar')},readText:async()=>''}})}catch(e){}
  if(window.Notification)Notification.requestPermission=async()=>{ab('permissao');return'denied'};window.print=()=>ab('imprimir');
  addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a&&!a.getAttribute('href').startsWith('#')&&!e.defaultPrevented){e.preventDefault();ab(a.href)}});})()`;

async function navegador(w, h, data) {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-')), c = spawn(chrome(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + ud, '--no-first-run', '--no-sandbox', '--hide-scrollbars', ...(process.env.HTTPS_PROXY ? ['--proxy-server=' + process.env.HTTPS_PROXY, '--ignore-certificate-errors'] : []), 'about:blank'], { stdio: 'ignore' });
  PROC.push(c); let porta; for (let i = 0; i < 80 && !porta; i++) { await z(250); try { porta = fs.readFileSync(path.join(ud, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch (e) { } }
  if (!porta) throw new Error('o Chrome não abriu');
  const pg = (await (await fetch('http://127.0.0.1:' + porta + '/json')).json()).find(x => x.type === 'page'), ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const cb = {}, N = { erros: [], onde: 'início' }, tela = w + 'x' + h;
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { cb[d.id] && cb[d.id](d.result || {}); delete cb[d.id]; return }
    const p = d.params; if (d.method === 'Runtime.exceptionThrown') nota('erro', tela, N.onde, 'erro de JavaScript: ' + ((p.exceptionDetails.exception || {}).description || p.exceptionDetails.text).slice(0, 220));
    if (d.method === 'Network.responseReceived' && p.response.status >= 400) nota(p.response.url.startsWith(new URL(URL0).origin) ? 'erro' : 'aviso', tela, 'rede', p.response.status + ' em ' + p.response.url.split('?')[0].slice(0, 130)) };
  const cmd = (method, params = {}) => new Promise((r, j) => { const n = ++id; cb[n] = r; ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => { if (cb[n]) { delete cb[n]; j(new Error('sem resposta: ' + method)) } }, 30000) });
  const ev = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result && r.result.value };
  for (const x of ['Runtime', 'Network', 'Page']) await cmd(x + '.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 }); if (w < 700) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true }); await cmd('Emulation.setTimezoneOverride', { timezoneId: 'America/Sao_Paulo' });
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: ANTES(data) });
  const abre = async hash => { await cmd('Page.navigate', { url: 'about:blank' }); await cmd('Page.navigate', { url: URL0 + (hash || '') }); for (let i = 0; i < 60; i++) { await z(250); if (await ev('document.readyState==="complete"&&!!document.querySelector("#tabs button")').catch(() => 0)) break } await z(1200); await ev('(' + DENTRO + ')()'); await z(500) };
  const foto = async n => { const s = await cmd('Page.captureScreenshot', {}); fs.writeFileSync(path.join(OUT, w + '-' + n.replace(/[^\w-]+/g, '_').slice(0, 50) + '.png'), Buffer.from(s.data, 'base64')) };
  return { ev, cmd, abre, foto, N, tela, fim: async () => { ws.close(); c.kill(); await z(500); try { fs.rmSync(ud, { recursive: true, force: true, maxRetries: 4, retryDelay: 300 }) } catch (e) { } } };
}

async function percorre(w, h, parte) {
  let fotos = 0; const B = await navegador(w, h), { ev, N, tela } = B, st = CONT[tela] = CONT[tela] || { telas: 0, toques: 0, janelas: 0 };
  const audita = async onde => { N.onde = onde; st.telas++; const P = await ev('CK.audita()'); for (const [n, t] of P) nota(n, tela, onde, t); return P.some(p => p[0] === 'erro') };
  const lin = async () => { for (const u of await ev('[...document.querySelectorAll("a[href^=http]")].map(a=>a.href)')) LINKS.add(u) };
  /* toca em cada botão da tela; "volta" devolve a tela ao começo */
  const todos = async (onde, volta, funda) => {
    const n = await ev('CK.lista().length'); const ini = await ev('CK.lista().map(CK.nome)');
    for (let i = 0; i < n; i++) {
      N.onde = onde + ' > ' + ini[i]; const o = await ev('CK.toca(' + i + ')'); if (o.sumiu) continue; if (o.href.startsWith('http')) LINKS.add(o.href); if (o.dis) continue; st.toques++;
      if (o.coberto) nota('aviso', tela, onde, 'botão coberto por "' + o.coberto + '": ' + o.n);
      const subir = /Voltar ao topo/.test(o.n); if (!o.reagiu && !o.ativo && !subir) nota('erro', tela, onde, 'botão não faz nada: ' + o.n);
      if (o.janela && !funda) { st.janelas++; await ev('new Promise(r=>setTimeout(r,250))'); const ruim = await audita(N.onde); if (ruim && fotos++ < 6) await B.foto('janela-' + o.n); await lin(); const f = await ev('CK.fecha()'); if (f) nota('erro', tela, N.onde, f) }
      if (await volta() === false) return;
    } };
  const casa = async hash => { await ev('(async()=>{await CK.fecha();if(location.hash!==' + JSON.stringify(hash) + '){location.hash=' + JSON.stringify(hash) + ';await new Promise(r=>setTimeout(r,250))}})()') };
  try {
    if (parte === 'meses') { await B.abre(''); const meses = await ev('[...document.querySelectorAll("#tabs [data-m]")].map(b=>b.dataset.m)'); if (meses.length !== 3) nota('erro', tela, 'abas', 'deveria haver 3 meses nas abas: ' + meses);
    for (const m of meses) { const vai = () => ev('(async()=>{await CK.fecha();const b=document.querySelector("#tabs [data-m=\'' + m + '\']");if(b.getAttribute("aria-selected")!=="true"){b.click();await new Promise(r=>setTimeout(r,250))}})()'); await vai(); await z(500); if (await audita('mês ' + m) || 1) { await ev('scrollTo(0,0)'); await B.foto('mes-' + m) } await lin(); await todos('mês ' + m, vai) } }
    if (parte === 'abas') for (const v of ['#equipe-rocket', '#vazamentos', '#noticias', '#aves-de-galar']) { await B.abre(v); await z(900); await audita(v); await B.foto(v.slice(1)); await lin(); await todos(v, () => casa(v)) }
    /* menu com todas as listas abertas */
    if (parte === 'menu') { await B.abre(''); const menu = () => ev('(async()=>{await CK.fecha();if(location.hash)location.hash="";const b=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Menu");if(!b)throw new Error("sem botão Menu");b.click();await new Promise(r=>setTimeout(r,200));document.querySelectorAll("#menu details").forEach(d=>{d.removeAttribute("name");d.open=true})})()');
    await menu(); if (!await ev('!!CK.topo()')) nota('erro', tela, 'menu', 'o botão Menu não abre o menu'); else { await audita('menu'); await B.foto('menu'); await todos('menu', menu) } }
    /* ranking: cada tela, sem preencher nem enviar nada */
    if (parte === 'ranking') { await B.abre('#ranking'); for (let i = 0; i < 40 && await ev('/Carregando o ranking/.test((CK.topo()||{}).innerText||"Carregando o ranking")'); i++) await z(300);
    if (await ev('!!document.querySelector("dialog.rcap [data-recarrega]")||/Carregando o ranking/.test((CK.topo()||{}).innerText||"")')) nota('erro', tela, 'ranking', 'o ranking não carregou');
    await audita('ranking'); await B.foto('ranking'); if (w < 700 && await ev('!!document.querySelector(".rcap-ce")&&(b=>b.scrollHeight>b.clientHeight+2)(document.querySelector(".rcap-b"))')) nota('erro', tela, 'ranking', 'a primeira página não cabe inteira na tela');
    const rk = async t => { await ev('(async()=>{for(let k=0;k<4&&document.querySelector("dialog.rcap [data-volta]");k++){document.querySelector("dialog.rcap [data-volta]").click();await new Promise(r=>setTimeout(r,120))}if(!CK.topo())abreRank();' + (t ? 'document.querySelector("dialog.rcap [data-vai=' + t + ']").click();' : '') + 'await new Promise(r=>setTimeout(r,200))})()') };
    await todos('ranking', () => rk(''), 1);
    for (const t of ['cad', 'ent', 'como']) { await rk(t); await audita('ranking > ' + t); await B.foto('ranking-' + t); const c = await ev('(d=>{const r=d.getBoundingClientRect();return Math.abs(r.top-(innerHeight-r.bottom))})(CK.topo())'); if (c > 3) nota('erro', tela, 'ranking > ' + t, 'a janela não está no centro'); await todos('ranking > ' + t, () => rk(t), 1) }
    await rk('como'); await ev('(async()=>{CK.topo().querySelector(".x").click();await new Promise(r=>setTimeout(r,150))})()'); if (!await ev('!!document.querySelector("dialog.rcap[open]")&&!document.querySelector("dialog.rcap [data-volta]")')) nota('erro', tela, 'ranking', 'o × das regras não volta para a primeira página'); 
    /* links diretos antigos e endereço de um evento */
    const id = await ev('EVS.find(e=>new Date(e.e)>new Date()).id'); await B.abre('#' + id); if (!await ev('!!CK.topo()')) nota('erro', tela, '#' + id, 'o link direto do evento não abre a janela') }
  } catch (e) { nota('erro', tela, N.onde, 'o teste parou: ' + e.message.slice(0, 300)) } finally { await B.fim() }
}
/* prova da virada: abre o site como se fosse amanhã e o dia 1º do mês que vem */
async function virada() {
  const a = new Date(), D = { 'amanhã': Date.now() + 864e5, 'dia 1º do mês que vem': Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 1, 12) };
  for (const k in D) { const B = await navegador(390, 760, D[k]); try { await B.abre(''); const m = await ev3(B); if (m.meses !== 3) nota('erro', 'virada', k, 'abas de meses: ' + m.meses); if (m.ev0 === 0) nota('erro', 'virada', k, 'nenhum evento no mês atual'); if (m.ev1 === 0) nota('aviso', 'virada', k, 'nenhum evento cadastrado no mês seguinte'); if (m.ev2 === 0) nota('aviso', 'virada', k, 'nenhum evento cadastrado no terceiro mês'); for (const [n, t] of await B.ev('CK.audita()')) if (n === 'erro') nota(n, 'virada', k, t); await B.foto('virada-' + (k[0] === 'a' ? 'amanha' : 'mes')) } catch (e) { nota('erro', 'virada', k, 'o teste parou: ' + e.message) } finally { await B.fim() } }
}
const ev3 = B => B.ev('(()=>{const M=[...document.querySelectorAll("#tabs [data-m]")].map(b=>b.dataset.m),c=m=>EVS.filter(e=>String(e.s).slice(0,7)<=m&&String(e.e).slice(0,7)>=m).length;return{meses:M.length,ev0:c(M[0]),ev1:c(M[1]),ev2:c(M[2])}})()');

async function dados() {
  const pega = async (f, o) => { for (let i = 0; ; i++) try { const r = await fetch(URL0 + f + '?ck=' + Date.now(), o); if (!r.ok) throw new Error(r.status + ' em ' + f); return r } catch (e) { if (i > 1) throw e; await z(1500) } }, hs = t => (Date.now() - t) / 36e5;
  const parte = async (n, f) => { try { await f() } catch (e) { nota('erro', 'dados', n, e.message) } };
  let html = ''; await parte('index.html', async () => { html = await (await pega('')).text() });
  await parte('versões', async () => { for (const m of html.matchAll(/(?:src|content)="([\w-]+\.js)\?v=(\w+)"/g)) { const h = crypto.createHash('md5').update(Buffer.from(await (await pega(m[1])).arrayBuffer())).digest('hex').slice(0, 8); if (h !== m[2]) nota('erro', 'dados', m[1], 'o ?v= do index.html não corresponde ao arquivo (rode node versao.js)') } });
  await parte('brilhantes.json', async () => { const j = await (await pega('brilhantes.json')).json(), h = hs(j.at); if (h > 24) nota('erro', 'dados', 'brilhantes.json', 'dados de ' + Math.round(h) + ' horas atrás: a faixa some'); else if (h > 14) nota('aviso', 'dados', 'brilhantes.json', 'dados de ' + Math.round(h) + ' horas atrás') });
  await parte('rocket.json', async () => { const j = await (await pega('rocket.json')).json(), h = hs(Date.parse(j.conferido || j.at)); if (h > 54) nota('erro', 'dados', 'rocket.json', 'conferido há ' + Math.round(h) + ' horas'); if ((j.lideres || []).length !== 4 || !(j.recrutas || []).length) nota('erro', 'dados', 'rocket.json', 'faltam líderes ou recrutas') });
  await parte('pokemod.json', async () => { const n = (await (await pega('pokemod.json')).json()).filter(p => p.auto).length; if (n) nota('aviso', 'dados', 'pokemod.json', n + ' vazamento(s) esperando revisão do português (veja Aba Vazamentos no CLAUDE.md)') });
  await parte('pokemod-lido.json', async () => { const h = hs(Date.parse((await (await pega('pokemod-lido.json')).json()).em)); if (h > 72) nota('aviso', 'dados', 'pokemod-lido.json', 'o perfil do Pokemod no X não é lido há ' + Math.round(h / 24) + ' dias (computador do administrador: tarefa "SavyGO - Ler Pokemod no X")') });
  await parte('vazamentos.json', async () => { const j = await (await pega('vazamentos.json')).json(); if (!(j.noticias || []).length) nota('erro', 'dados', 'vazamentos.json', 'sem notícias'); else { const d = Math.floor(hs(Date.parse(j.noticias[0].data)) / 24); if (d > 21) nota('aviso', 'dados', 'vazamentos', 'última postagem do Pokemod Group no site tem ' + d + ' dias') } });
  await parte('ultima-conferencia.txt', async () => { const m = (await (await pega('ultima-conferencia.txt')).text()).match(/(\d\d)\/(\d\d)\/(\d{4})/), h = m ? hs(Date.UTC(m[3], m[2] - 1, m[1], 9)) : 1e9; if (h > 24 * 8) nota('erro', 'dados', 'eventos', 'a atualização semanal não roda há ' + Math.round(h / 24) + ' dias') });
  await parte('agendas', async () => { for (const f of ['calendario.ics', 'principais.ics']) { const t = await (await pega(f)).text(), a = (t.match(/BEGIN:VEVENT/g) || []).length; if (!a || a !== (t.match(/END:VEVENT/g) || []).length || !/END:VCALENDAR\s*$/.test(t)) nota('erro', 'dados', f, 'agenda com defeito') } });
  await parte('manifest', async () => { const j = await (await pega('manifest.webmanifest')).json(); for (const i of j.icons || []) await pega(i.src.replace(/^\.?\//, '').split('?')[0]) });
  const B = await navegador(390, 760); try { await B.abre('');
    for (const t of await B.ev(`(()=>{const P=[],V={};for(const e of EVS){if(V[e.id])P.push('id repetido: '+e.id);V[e.id]=1;if(!e.t||!e.d)P.push('evento sem título ou texto: '+e.id);if(!(new Date(e.s)<=new Date(e.e)))P.push('data final antes do início: '+e.id);if(!/^https:/.test(e.src||''))P.push('evento sem fonte: '+e.id)}return P})()`)) nota('erro', 'dados', 'eventos', t); CONT.eventos = await B.ev('EVS.length');
    const ics = await (await pega('calendario.ics')).text(), F = await B.ev('EVS.map(e=>e.id)'); const falta = F.filter(i => !ics.includes(i)); if (falta.length) nota('aviso', 'dados', 'calendario.ics', falta.length + ' eventos fora da agenda: ' + falta.slice(0, 5)) } catch (e) { nota('erro', 'dados', 'eventos', e.message) } finally { await B.fim() }
  for (const w of ['brilhantes', 'ranking', 'rocket', 'vazamentos', 'avisos']) try { const r = await fetch('https://api.github.com/repos/calendariosavygo/calendariosavygo.github.io/actions/workflows/' + w + '.yml/runs?per_page=1&status=completed', { headers: { 'user-agent': 'checkup', ...(process.env.GH_TOKEN ? { authorization: 'Bearer ' + process.env.GH_TOKEN } : {}) } }); if (!r.ok) throw new Error('GitHub ' + r.status); const x = (await r.json()).workflow_runs[0], h = hs(Date.parse(x.created_at)); if (x.conclusion !== 'success') nota('erro', 'robôs', w, 'a última rodada falhou'); if (h > { rocket: 50 }[w] || h > 26 && w !== 'rocket') nota('erro', 'robôs', w, 'não roda há ' + Math.round(h) + ' horas'); else if (w === 'ranking' && h > 1) nota('aviso', 'robôs', w, 'última rodada há ' + h.toFixed(1) + ' horas (programado: 10 minutos)') } catch (e) { nota('aviso', 'robôs', w, 'não deu para conferir: ' + e.message) }
}
async function links() {
  const L = [...LINKS].filter(u => !u.startsWith(URL0) && !/wa\.me|whatsapp|calendar\.google|\/share|twitter|facebook/.test(u)); CONT.links = L.length; let i = 0;
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < L.length) { const u = L[i++]; try { let r; for (let k = 0; k < 2; k++) { r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'accept-language': 'pt-BR' } }); if (r.status < 500) break; await z(1000) } if (r.status === 404 || r.status === 410) nota('erro', 'links', u, 'link não existe mais (' + r.status + ')'); else if (r.status >= 400) nota('aviso', 'links', u, 'não deu para conferir (' + r.status + ')') } catch (e) { nota('aviso', 'links', u, 'não respondeu') } } }));
}
(async () => {
  if (PASTA) { const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' }; await new Promise((r, j) => require('http').createServer((q, a) => { let f = path.join(PASTA, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(PASTA)) { a.writeHead(403); return a.end() } if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { a.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); a.end(e ? '' : b) }) }).on('error', j).listen(8123, '127.0.0.1', r)) }
  const t0 = Date.now(), LIM = (+process.env.LIMITE || 480) * 1000; /* num site muito quebrado, entrega o que já achou */
  const F = []; for (const p of ['meses', 'menu', 'abas', 'ranking']) for (const [w, h] of TELAS) F.push(() => percorre(w, h, p)); F.push(dados, virada);
  let k = 0; await Promise.race([Promise.all(Array.from({ length: +process.env.JUNTOS || 6 }, async () => { while (k < F.length) await F[k++]() })).then(() => 1), z(LIM)]).then(ok => { if (!ok) nota('erro', 'check-up', 'tempo', 'passou de ' + LIM / 1000 + ' s: relatório parcial') }); /* no máximo 6 navegadores ao mesmo tempo */ if (!process.env.SEM_LINKS) await links();
  const E = R.filter(x => x.nivel === 'erro'), A = R.filter(x => x.nivel === 'aviso'); fs.writeFileSync(path.join(OUT, 'relatorio.json'), JSON.stringify({ em: new Date().toISOString(), site: URL0, contagem: CONT, erros: E, avisos: A }, null, 1));
  console.log('CHECK-UP ' + URL0 + ' em ' + Math.round((Date.now() - t0) / 1000) + ' s\n' + JSON.stringify(CONT)); const G = {}; for (const x of [...E, ...A]) { const k = x.nivel.toUpperCase() + ' ' + x.texto; (G[k] = G[k] || []).push(x.tela + ' em ' + x.onde) } for (const k in G) console.log(k + '  [' + G[k].length + 'x] ' + G[k].slice(0, 3).join(' ; ')); console.log(E.length + ' erros, ' + A.length + ' avisos'); process.exit(E.length ? 1 : 0);
})();
