/* Ranking do mês do Calendário SavyGO (aba Ranking). Quem capturou mais Pokémon no mês, pela medalha Colecionador.
   Cadastro só com nome e senha (Firebase Auth com e-mail interno, sem confirmação). Dados no Firestore (coleções rkc*, ver CLAUDE.md):
   rkc/{conta} cadastro, rkcn/{nome} reserva do nome, rkcm/{AAAA-MM}/p/{conta} prints do mês, rkcm/{mês}/i/{conta}_{q} recorte da medalha,
   rkcr/{mês} resumo feito pelo robô (ranking-robo.js, a cada 10 minutos). O número é lido no aparelho por leitor-medalha.js.
   Regras do Firestore conferem tudo (2 dias de espera, número só sobe, no máximo 3 prints no mês). */
(() => {
  const V = 'https://www.gstatic.com/firebasejs/12.0.0/';
  const CFG = { apiKey: 'AIzaSyDhVx6WtT-M--oFC86Qlouqr7p-BozvjSM', authDomain: 'calendariosavygo.firebaseapp.com', projectId: 'calendariosavygo', appId: '1:671764548792:web:4668e32ef277ab8551384d' };
  const OK = ['calendariosavygo.github.io', 'localhost', '127.0.0.1'].includes(location.hostname);
  /* testes no computador: ?emu usa os emuladores do Firebase (nunca no site oficial) */
  const EMU = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]emu\b/.test(location.search);
  const f = n => n.toLocaleString('pt-BR'), RM = matchMedia('(prefers-reduced-motion:reduce)').matches, es = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const NOME = /^[\p{L}\p{N}_.-][\p{L}\p{N}_. -]{1,14}[\p{L}\p{N}_.-]$/u, NG = { c: 'Canela', f: 'Fly' };
  const br = t => new Date(t - 3 * 36e5), mesId = t => { const d = br(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') };
  const dia = t => Math.floor((t - 108e5) / 864e5);
  const nomeMes = id => { const [a, m] = id.split('-'); return new Date(Date.UTC(+a, +m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' }) + ' de ' + a };
  let MES = mesId(Date.now()), MESN = nomeMes(MES).replace(/ de \d+$/, '');
  let app, fa, fs, db, auth, AB;
  const abre = () => AB = AB || (async () => {
    if (!OK) throw new Error('fora');
    const [a, b, c] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(V + 'firebase-' + x + '.js')));
    app = a.initializeApp(CFG, 'ranking');
    if (!EMU) try { const k = await import(V + 'firebase-app-check.js'); k.initializeAppCheck(app, { provider: new k.ReCaptchaEnterpriseProvider('6LenxEsuAAAAABhP8cQtJsP2Oz_UvaLLnm2zKbGB'), isTokenAutoRefreshEnabled: true }) } catch (e) { }
    auth = b.getAuth(app); db = c.getFirestore(app); fa = b; fs = c;
    if (EMU) { b.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); c.connectFirestoreEmulator(db, '127.0.0.1', 8787) }
    await auth.authStateReady();
  })().catch(e => { AB = null; throw e });
  /* e-mail interno a partir do nome (ninguém vê; serve só para entrar com nome e senha) */
  const email = async n => { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(n.toLowerCase())))].map(x => x.toString(16).padStart(2, '0')).join(''); return 'r' + h.slice(0, 40) + '@ranking.calendariosavygo.invalid' };

  /* senha de registro (só para membros do grupo): o site guarda e manda só o hash dela. Vale se existir rkcv/{hash}; as regras exigem o mesmo hash (campo k) na reserva do nome.
     Maiúsculas e espaços não importam. Quem já tem cadastro entra sem ela. Para trocar: senha-registro.js, fora do repositório (ver CLAUDE.md) */
  const regHash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rk-registro:' + s.normalize('NFC').toLowerCase().replace(/\s+/g, ''))))].map(x => x.toString(16).padStart(2, '0')).join('');
  const regVale = async k => (await fs.getDoc(fs.doc(db, 'rkcv', k))).exists();
  let reg = '', regDe = 'cad'; try { reg = sessionStorage.getItem('rkreg') || '' } catch (e) { }
  const regPoe = k => { reg = k; try { k ? sessionStorage.setItem('rkreg', k) : sessionStorage.removeItem('rkreg') } catch (e) { } };

  /* estado: G = ranking por modo; eu = cadastro; P = meus prints do mês */
  const FR0 = 'O ranking se atualiza sozinho a cada poucos minutos.';
  let G = { c: [], f: [] }, eu = null, P = null, g = 'c', tela = 'rank', rasc = null, foto = '', lido = null, tela2 = null, carregou = 0, erroRede = '', fr = FR0, up = '', ult0 = {};
  /* avatar: Pokémon brilhante do Pokémon GO (img/rk/{nº da Pokédex}.png, imagens só do Calendário; lista em img/rk/lista.json, ordem da Pokédex, carregada ao abrir a escolha).
     a = 1000 + nº da Pokédex. Cada Pokémon é de uma conta só (reserva em rkca/{nº}): quem escolhe primeiro fica com ele. Sem escolha (a = 0, ou cadastro antigo de 1 a 70): Poké Bola.
     Uma escolha por mês (rkc/{conta}.am = mês da última troca): troca de novo só a partir do dia 1º do mês seguinte */
  const BOLA = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#f4f6fa" stroke="#1d2430" stroke-width="4"/><path d="M4 32a28 28 0 0 1 56 0z" fill="#e8413c" stroke="#1d2430" stroke-width="4"/><path d="M4 32h56" stroke="#1d2430" stroke-width="5"/><circle cx="32" cy="32" r="9" fill="#f4f6fa" stroke="#1d2430" stroke-width="5"/></svg>');
  const im = a => a > 1000 ? 'img/rk/' + (a - 1000) + '.png' : BOLA;
  const proxMes = () => { const [y, m] = MES.split('-').map(Number); return m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0') };
  const dia1 = () => '1º de ' + nomeMes(proxMes()).replace(/ de \d+$/, '');
  const avPode = () => !!eu && eu.am !== MES;
  let RKL = null, AVN = 0; const rkl = async () => RKL || (RKL = await (await fetch('img/rk/lista.json?v=1')).json());
  const ha = x => { if (!x.g) return 'ainda sem print'; const m = Math.floor((Date.now() - x.t) / 6e4); return m < 1 ? 'agora' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.floor(m / 60) + ' h' : 'há ' + Math.floor(m / 1440) + (m < 2880 ? ' dia' : ' dias') };
  const tf = x => x.w ? '🏆 ' + x.w : '';
  /* janelas dos prints (dias do mês, horário de Brasília): abertura 1 a 3, parcial 14 a 16, final do dia 28 ao último dia.
     Perdeu a parcial: ainda manda a final. Perdeu a abertura: entra no mês seguinte. As regras do Firestore conferem o mesmo */
  const JN = ['Abertura', 'Parcial', 'Final'], hoje = () => br(Date.now()).getUTCDate();
  const ultimo = (id = MES) => { const [y, m] = id.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate() };
  const jtx = (k, id = MES) => (k === 0 ? '1 a 3' : k === 1 ? '14 a 16' : '28 a ' + ultimo(id)) + '/' + id.slice(5);
  /* próximo print: k (0, 1 ou 2), se a janela está aberta e o texto do cadeado */
  const prox = () => { const d = hoje();
    if (!P) return d <= 3 ? { k: 0, ok: 1 } : { k: 0, ok: 0, tx: 'Abertura de ' + nomeMes(proxMes()).replace(/ de \d+$/, '') + ': 1 a 3/' + proxMes().slice(5) };
    if (P.q >= 2) return null;
    if (P.q === 0 && d >= 14 && d <= 16) return { k: 1, ok: 1 };
    if (d >= 28) return { k: 2, ok: 1 };
    return P.q === 0 && d < 14 ? { k: 1, ok: 0, tx: 'Print parcial: ' + jtx(1) } : { k: 2, ok: 0, tx: 'Print final: ' + jtx(2) } };
  const nomeP = k => k === 0 ? 'Print de abertura' : k === 1 ? 'Print parcial' : 'Print final';
  const meu = () => eu && { n: eu.n, a: eu.a, g: P ? P.g : 0, t: P ? P.t : 0, w: eu.w || 0, ws: eu.ws || [], eu: 1 };

  async function lerResumo() {
    const s = await fs.getDoc(fs.doc(db, 'rkcr', MES)), L = s.exists() && s.data().j ? JSON.parse(s.data().j) : {}, N = { c: [], f: [] };
    for (const [n, [a, m, gg, t, w, ws]] of Object.entries(L)) if (N[m]) N[m].push({ n, a, g: gg, t, w, ws });
    /* o meu entra com o que acabei de mandar, mesmo antes do robô passar */
    if (eu && P) { for (const k in N) N[k] = N[k].filter(x => x.n !== eu.n); N[P.m].push(meu()) }
    /* quem subiu desde a última olhada vira a frase de baixo */
    const L1 = N[g].sort((a, b) => b.g - a.g || a.t - b.t), velho = ult0[g];
    if (velho) { const x = L1.find(y => !y.eu && velho[y.n] != null && y.g > velho[y.n].g); if (x) { const de = velho[x.n].p, p = L1.indexOf(x), nm = '<b>' + es(x.n) + '</b>'; up = x.n; fr = p < de ? '🔥 ' + nm + ' capturou mais ' + f(x.g - velho[x.n].g) + ' e subiu para o <b>' + (p + 1) + 'º lugar</b>!' : '➕ ' + nm + ' capturou mais ' + f(x.g - velho[x.n].g) + ' e segue em ' + (p + 1) + 'º.' } }
    for (const k in N) ult0[k] = Object.fromEntries(N[k].sort((a, b) => b.g - a.g || a.t - b.t).map((x, i) => [x.n, { g: x.g, p: i }]));
    G = N;
  }
  async function lerEu() {
    const u = auth.currentUser; if (!u) { eu = P = null; return }
    const [c, p] = await Promise.all([fs.getDoc(fs.doc(db, 'rkc', u.uid)), fs.getDoc(fs.doc(db, 'rkcm', MES, 'p', u.uid))]);
    eu = c.exists() ? { uid: u.uid, ...c.data() } : { uid: u.uid, falta: 1 };
    P = p.exists() ? { ...p.data(), t: p.data().t.toMillis() } : null;
    if (P) g = P.m; else if (eu.m) g = eu.m;
  }
  async function carrega() {
    try { MES = mesId(Date.now()); MESN = nomeMes(MES).replace(/ de \d+$/, ''); await abre(); await lerEu(); await lerResumo(); erroRede = ''; carregou = 1 }
    catch (e) { erroRede = e && e.message === 'fora' ? 'O ranking só funciona no endereço oficial: calendariosavygo.github.io' : 'Sem conexão com o ranking agora. Confira a internet e tente de novo.' }
  }

  /* lê a medalha no aparelho: reduz a imagem em etapas até 738 px de largura e procura o número da plaquinha */
  let CAN = null;
  const leitor = () => window.Medalha ? Promise.resolve() : new Promise((ok, n) => { const s = document.createElement('script'); s.src = 'leitor-medalha.js?v=3b100860'; s.onload = ok; s.onerror = n; document.head.append(s) });
  async function leFoto(file) {
    foto = URL.createObjectURL(file); lido = { esp: 1 }; desenha();
    try {
      await leitor(); const i = new Image(); i.src = foto; await i.decode();
      const c = document.createElement('canvas'); c.width = 738; c.height = Math.round(i.naturalHeight * 738 / i.naturalWidth); if (c.height > 2400 || c.height < 600) throw 0;
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
      let fo = i, lw = i.naturalWidth, lh = i.naturalHeight; while (lw > 1476) { const t = document.createElement('canvas'); t.width = lw = Math.round(lw / 2); t.height = lh = Math.round(lh / 2); const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(fo, 0, 0, lw, lh); fo = t }
      x.drawImage(fo, 0, 0, 738, c.height); await new Promise(r => setTimeout(r, 30)); lido = Medalha.ler(x.getImageData(0, 0, 738, c.height)); CAN = c;
    } catch (e) { lido = { n: null, motivo: 'numero' } }
    desenha();
  }
  /* recorte pequeno da medalha (Poké Bola e número) para conferência */
  function recorte() {
    const c = CAN, k = (lido.em || 33) / 33, y0 = Math.max(0, Math.round(lido.y - 330 * k)), y1 = Math.min(c.height, Math.round(lido.y + 70 * k)), x0 = Math.max(0, Math.round(369 - 190 * k)), w = Math.min(738 - x0, Math.round(380 * k));
    const o = document.createElement('canvas'); o.width = 200; o.height = Math.round((y1 - y0) * 200 / w); o.getContext('2d').drawImage(c, x0, y0, w, y1 - y0, 0, 0, o.width, o.height);
    for (const q of [.7, .55, .4]) { const s = o.toDataURL('image/jpeg', q); if (s.length <= 39000) return s }
    return '';
  }

  let D; const q = s => D.querySelector(s);
  /* fora da primeira página: setinha à esquerda, e o ×, o Esc e o toque fora voltam ao ranking; só a primeira página fecha a janela */
  const topo = (t, s) => { const v = tela !== 'rank'; return '<div class="rcap-h' + (v ? ' v' : '') + '">' + (v ? '<button class="x" data-volta aria-label="Voltar ao ranking"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' : '') + '<div><h2>' + t + '</h2><small>' + s + '</small></div><button class="x" data-x aria-label="' + (v ? 'Fechar e voltar ao ranking' : 'Fechar') + '">×</button></div><div class="rcap-b">' };
  const sai = () => { if (tela === 'rank') return D.close(); tela = 'rank'; foto = ''; lido = null; desenha() };
  /* exemplo desenhado da tela da medalha Colecionador (ilustração própria, número de mentira) */
  const est = (x, y, r) => '<polygon points="' + Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 5 * i - Math.PI / 2, k = i % 2 ? r * .45 : r; return (x + k * Math.cos(a)).toFixed(1) + ',' + (y + k * Math.sin(a)).toFixed(1) }).join(' ') + '" fill="#fff6c9" stroke="#f0b429" stroke-width="1.2"/>';
  const EXEMPLO = '<svg class="rcap-x" viewBox="0 0 180 330" role="img" aria-label="Exemplo de print certo: a medalha Colecionador aberta, com o número embaixo da Poké Bola"><rect x="3" y="3" width="174" height="324" rx="20" fill="#eef8ec" stroke="#5d6b78" stroke-width="3"/><text x="90" y="44" text-anchor="middle" font-family="\'Baloo 2\',sans-serif" font-weight="800" font-size="19" fill="#3d5a5e">Colecionador</text><text x="90" y="60" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#4d6266">Pegar 2.000 Pokémon.</text><circle cx="90" cy="125" r="50" fill="#fff" stroke="#f2b70f" stroke-width="9"/><circle cx="90" cy="125" r="42" fill="none" stroke="#ffd96b" stroke-width="2"/><path d="M68 125a22 22 0 0 1 44 0z" fill="#e3262c"/><path d="M68 125a22 22 0 0 0 44 0z" fill="#ffd23f"/><rect x="68" y="122" width="44" height="6" fill="#f59e0b"/><circle cx="90" cy="125" r="7" fill="#ffd23f" stroke="#f59e0b" stroke-width="3"/>' + est(84, 104, 10) + est(108, 110, 7) + est(67, 112, 5) + est(106, 142, 6) + '<rect x="56" y="166" width="68" height="21" rx="6" fill="#e5bd3f"/><text x="90" y="182" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="14" fill="#fff">12.345</text><rect x="49" y="161" width="82" height="31" rx="9" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-dasharray="5 3"/><text x="90" y="206" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="10" fill="#15803d">é este número</text>' + [['#f1c3ad', '#e8a487'], ['#cfe2f2', '#9cc0de'], ['#ffe08a', '#f2b70f'], ['#d9dee4', '#98a3af']].map((c, i) => '<circle cx="' + (36 + i * 36) + '" cy="236" r="12" fill="#fff" stroke="' + c[1] + '" stroke-width="4"/><circle cx="' + (36 + i * 36) + '" cy="236" r="5" fill="' + c[0] + '"/>').join('') + '<circle cx="90" cy="298" r="15" fill="#1f8a8a"/><path d="M84 292l12 12M96 292l-12 12" stroke="#fff" stroke-width="2.5"/></svg>';
  const CSSX = '/* só o miolo rola: a barra de rolagem fica abaixo do cabeçalho e dentro do canto arredondado */dialog.rcap[open]{display:flex;flex-direction:column;overflow:hidden}dialog.rcap .rcap-h{position:static;flex:none}dialog.rcap .rcap-b{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#ffffff55 transparent}.rcap-av2{display:grid;gap:6px;margin:0 0 12px;padding:12px 14px;border-radius:14px;border:2px solid #ffd23f;background:linear-gradient(135deg,#ffd23f26,transparent 70%),var(--card);line-height:1.4}.rcap-av2 b{font-size:16px}.rcap-av2 span{font-size:14px}.rcap-av2 .ln{margin:2px 0 0}.rcap-c span small{display:block;font-size:11px;font-weight:600;opacity:.8}.rcap-como li{margin-bottom:8px;line-height:1.45}dialog.rcap h3.rcap-ch{margin:16px 0 6px;font:800 17px/1.25 "Baloo 2",sans-serif}.rcap-av{position:relative;flex:none;padding:0;border:0;background:none;cursor:pointer;border-radius:16px}.rcap-av i{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);padding:2px 8px;border-radius:999px;background:#ffd23f;color:#10243a;font:800 11px/1.4 inherit;font-style:normal;white-space:nowrap}.rcap-avq{width:100%;min-height:46px;margin:0 0 10px;padding:0 14px;border-radius:12px;border:2px solid var(--line);background:var(--card);color:inherit;font:600 16px inherit}.rcap-avg{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin-bottom:12px}.rcap-avg .rcap-n{grid-column:1/-1}.rcap-avg button{position:relative}.rcap-avg small{position:absolute;right:5px;bottom:2px;font-size:10px;font-weight:700;color:var(--soft)}.rcap-avg button.oc{opacity:.28;filter:grayscale(1);cursor:not-allowed}.rcap-avg button{aspect-ratio:1;min-height:64px;padding:4px;border-radius:14px;border:2px solid var(--line);background:var(--card);cursor:pointer}.rcap-avg button[aria-pressed=true]{border-color:#ffd23f;box-shadow:0 0 0 2px #ffd23f55}.rcap-avg img{width:100%;height:100%;object-fit:contain}.rcap-r img,.rcap-p img,.rcap-u img{object-fit:contain}.rcap-ex{display:flex;gap:14px;align-items:center;margin:4px 0 10px;padding:12px;border-radius:14px;background:var(--card);border:2px solid var(--line)}.rcap-x{flex:0 0 132px;width:132px;height:auto}.rcap-ex p{margin:0;line-height:1.4}.rcap-ex p+p{margin-top:8px}.rcap-d{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 4px}.rcap-d div{padding:9px 10px;border-radius:12px;background:var(--card);border:2px solid var(--line);font-size:13px;line-height:1.35}.rcap-d b{display:block;margin-bottom:4px}.rcap-d ul{margin:0;padding-left:18px;list-style:disc}.rcap-d li{display:list-item;list-style:disc;margin:3px 0;padding:0;border:0;background:none;min-height:0}@media(max-width:380px){.rcap-ex{flex-direction:column;text-align:center}.rcap-x{flex-basis:auto;width:170px}.rcap-d{grid-template-columns:1fr}}';
  let novoCad = '';
  /* faixa = a faixa da próxima abertura está no topo e já tem o botão das regras: não repete embaixo */
  const regras = faixa => '<p class="rcap-n">Prints do mês: abertura de ' + jtx(0) + ', parcial de ' + jtx(1) + ' e final de ' + jtx(2) + '. Conta só o que você capturou no mês.</p>' + (faixa ? '' : '<button class="ln" data-vai="como">📖 Como participar e regras</button>');
  /* primeira página enquanto a disputa não tem ninguém com capturas no mês (sem pódio pela metade): cena com brilhantes, datas, os dois rankings e o prêmio */
  const CENA = [[143, 1], [7, 0], [58, 0], [25, 0], [94, 0], [39, 1]]; /* todos do mesmo porte (enchem o quadro como o Pikachu e o Gengar) */
  const abertura = faixa => {
    const id = faixa ? proxMes() : MES, m = nomeMes(id).replace(/ de \d+$/, ''), [y, mo] = id.split('-').map(Number), fim = new Date(Date.UTC(y, mo, 0)).getUTCDate(), falta = ultimo() - hoje() + 1, nd = G.c.length + G.f.length;
    return '<div class="rcap-ce" aria-hidden="true">' + CENA.map(([d, l], i) => (i === 3 ? '<em>🏆</em>' : '') + '<img src="img/rk/' + d + '.png" alt=""' + (l ? ' class="l"' : '') + '>').join('') + '</div>' +
      '<div class="rcap-ti"><h3>Disputa de ' + m + '</h3><b>' + (faixa ? (falta === 1 ? 'Começa amanhã' : 'Começa em ' + falta + ' dias') : hoje() <= 3 ? 'Abertura até o dia 3' : 'Em andamento') + '</b></div>' +
      '<p>O número sai da sua medalha <b>Colecionador</b>, pelos prints que você manda aqui. Vence quem mais capturar no mês.</p>' +
      '<dl class="rcap-da"><dt>Abertura</dt><dd>1 a 3 de ' + m + '</dd><dt>Parcial</dt><dd>14 a 16 de ' + m + '</dd><dt>Final</dt><dd>28 a ' + fim + ' de ' + m + '</dd><dt>Prêmio</dt><dd>🏆 Troféu no perfil do 1º lugar de cada ranking</dd></dl>' +
      '<div class="rcap-do"><div class="c"><em>🚶</em><b>Canela</b><small>Joga andando de verdade</small></div><div class="f"><em>✈️</em><b>Fly</b><small>Joga mudando a localização</small></div></div>' +
      (nd >= 5 ? '<p class="rcap-n">' + (faixa ? MESN[0].toUpperCase() + MESN.slice(1) + ' em andamento: ' : '') + nd + ' treinadores já estão na disputa' + (faixa ? '' : ' de ' + m) + '.</p>' : '') +
      (fr !== FR0 ? '<p class="rcap-f"><span>' + fr + '</span></p>' : '') };
  let telaV = '';
  function desenha() {
    const y = telaV === 'rank' ? (D.querySelector('.rcap-b') || D).scrollTop : 0, L = G[g].sort((a, b) => b.g - a.g || a.t - b.t);
    telaV = tela;
    if (tela === 'rank') {
      novoCad = ''; const velho = new Map([...D.querySelectorAll('.rcap-r li')].map(x => [x.dataset.n, x.getBoundingClientRect().top])), M = ['🥇', '🥈', '🥉'], C = ['#ffd23f', '#cfd8e3', '#e2a06a'], H = [176, 154, 142];
      const pr = prox(), np = P ? P.q : -1, faixa = carregou && !P && !pr.ok, ini = carregou && !G.c.concat(G.f).some(x => x.g > 0);
      D.innerHTML = topo(ini || !carregou ? '🏆 Ranking do mês' : '🏆 Ranking de ' + MESN, (ini || !carregou ? '' : '<span class="rcap-l"></span>') + (ini || !carregou ? 'Quem captura mais Pokémon no mês?' : 'Quem capturou mais Pokémon no mês')) + (ini ? abertura(faixa) :
        (faixa ? '<div class="rcap-av2"><b>🗓️ Próxima abertura: 1 a 3 de ' + nomeMes(proxMes()).replace(/ de \d+$/, '') + '</b><span>Já dá para ' + (eu ? 'escolher o seu avatar' : 'se cadastrar, escolher o avatar') + ' e ler as regras. No dia 1º, mande o print de abertura e comece a disputa.</span><button class="ln" data-vai="como">📖 Como participar e regras</button></div>' : '') +
        '<div class="rcap-g">' + ['c', 'f'].map(k => '<button data-g="' + k + '" aria-pressed="' + (k === g) + '">' + (k === 'c' ? '🚶 ' : '✈️ ') + NG[k] + '</button>').join('') + '</div>' +
        (!carregou ? '<p class="rcap-n">' + (erroRede ? '<span class="rcap-e" role="alert">' + erroRede + '</span>' : 'Carregando o ranking…') + '</p>' + (erroRede ? '<button class="ok" data-recarrega>Tentar de novo</button>' : '') :
          (!L.length ? '<p class="rcap-n">Ninguém do ranking ' + NG[g] + ' mandou print em ' + MESN + ' ainda. Seja o primeiro!</p><p class="rcap-f"><span>' + fr + '</span></p>' :
            '<div class="rcap-p">' + [1, 0, 2].map(i => { const x = L[i]; if (!x) return '<span class="vago" style="--ph:' + H[i] + 'px"><em>' + M[i] + '</em>Lugar livre</span>'; return '<button data-p="' + es(x.n) + '"' + (up === x.n ? ' class="rcap-up"' : '') + ' style="--pc:' + C[i] + ';--ph:' + H[i] + 'px"><em>' + M[i] + '</em><img src="' + im(x.a) + '" alt=""><b>' + es(x.n) + (x.eu ? ' (você)' : '') + '</b><strong>' + f(x.g) + '</strong><small>' + (tf(x) || '&nbsp;') + '</small></button>' }).join('') + '</div>' +
            '<ol class="rcap-r">' + L.slice(3).map((x, k) => '<li data-n="' + es(x.n) + '" class="' + (x.eu ? 'eu' : '') + '"><button data-p="' + es(x.n) + '"' + (up === x.n ? ' class="rcap-up"' : '') + '><u>' + (k + 4) + 'º</u><img src="' + im(x.a) + '" alt=""><span><b>' + es(x.n) + (x.eu ? ' (você)' : '') + ' ' + tf(x) + '</b><small>+' + f(L[k + 2].g - x.g + 1) + ' para o ' + (k + 3) + 'º · ' + ha(x) + '</small></span><strong>' + f(x.g) + '</strong></button></li>').join('') + '</ol>' +
            '<p class="rcap-f"><span>' + fr + '</span></p>'))) +
        (!carregou ? '' : !eu ? '<button class="ok" data-vai="cad">Participar do ranking</button><button class="ln" data-vai="ent">Já tenho cadastro</button>' :
          eu.falta ? '<p class="rcap-f"><span>Falta terminar o seu cadastro: entre de novo com o nome e a senha.</span></p><button class="ok" data-vai="ent">Terminar o cadastro</button>' :
            (ini && !P ? '' : '<div class="rcap-c"><b>Seus prints de ' + MESN + '</b><div>' + JN.map((x, i) => { const ok = i <= np, vz = pr && pr.k === i; return '<span class="' + (ok ? 'ok' : vz ? 'vez' : '') + '"><em>' + (ok ? '✅' : vz ? '📷' : '⬜') + '</em>' + x + '<small>' + jtx(i) + '</small></span>' }).join('') + '</div></div>') +
            '<button class="ok" data-vai="print"' + (!pr || !pr.ok ? ' disabled' : '') + '>' + (!pr ? '✅ Você já mandou o print final de ' + MESN : !pr.ok ? '🔒 ' + pr.tx : '📷 Mandar o ' + nomeP(pr.k).toLowerCase()) + '</button>' +
            (!P ? '<button class="ln" data-troca-modo>Trocar para o ranking ' + NG[eu.m === 'c' ? 'f' : 'c'] + '</button>' : '') +
            '<button class="ln" data-p="' + es(eu.n) + '">Meu perfil</button>') + (ini ? '<button class="ln" data-vai="como">📖 Como participar e regras</button>' : regras(faixa)) + '</div>';
      if (!RM) D.querySelectorAll('.rcap-r li').forEach(x => { const a = velho.get(x.dataset.n); if (a == null) return; const d = a - x.getBoundingClientRect().top; if (d) x.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 500, easing: 'ease' }) });
      (D.querySelector('.rcap-b') || D).scrollTop = y; up = ''; return;
    }
    D.scrollTop = 0;
    /* cadastro novo só depois da senha de registro */
    if (!reg && (tela === 'cad' || tela === 'modo' && (!eu || eu.falta))) { regDe = tela; tela = 'reg' }
    if (tela === 'reg') {
      D.innerHTML = topo('🔑 Senha de registro', 'Só para membros do grupo SavyGO') + '<p>O ranking é só para membros. Digite a senha de registro para liberar o cadastro.</p><form novalidate><label>Senha de registro<input name="r" type="text" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="A senha do grupo"></label><p class="rcap-n">Não tem a senha? Peça ao administrador do grupo. Ela é pedida só uma vez, para criar o cadastro.</p><p class="rcap-e" role="alert"></p><button class="ok" type="submit">Liberar o cadastro</button></form><button class="ln" data-vai="ent">Já tenho cadastro</button><button class="ln" data-vai="rank">Voltar ao ranking</button></div>';
      q('form').onsubmit = async e => {
        e.preventDefault(); const v = e.target.r.value, er = t => { const x = q('.rcap-e'); if (x) x.textContent = t }, bt = q('form .ok');
        if (!v.trim()) return er('Digite a senha de registro.');
        bt.disabled = true; bt.textContent = 'Conferindo…'; er('');
        try { await abre(); const k = await regHash(v); if (await regVale(k)) { regPoe(k); if (tela === 'reg') { tela = regDe; desenha() } return } er('Senha de registro errada. Confira com o administrador do grupo.') }
        catch (x) { er('Não deu para conferir a senha agora. Confira a internet e tente de novo.') }
        bt.disabled = false; bt.textContent = 'Liberar o cadastro';
      };
    } else if (tela === 'cad' || tela === 'ent') {
      const n = tela === 'cad';
      D.innerHTML = topo(n ? 'Criar cadastro' : 'Entrar', 'Só nome e senha') + '<form novalidate><label>Nome<input name="n" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Como você quer aparecer"></label><label>Senha<input name="s" type="password" maxlength="40" autocomplete="' + (n ? 'new-password' : 'current-password') + '" placeholder="Pelo menos 6 caracteres"></label>' + (n ? '<p class="rcap-n">Guarde bem a senha: o cadastro não pede e-mail, então o site não tem como recuperá-la. Se esquecer, fale com o administrador do grupo.</p>' : '') + '<p class="rcap-e" role="alert"></p><button class="ok" type="submit">' + (n ? 'Continuar' : 'Entrar') + '</button></form><button class="ln" data-vai="' + (n ? 'ent' : 'cad') + '">' + (n ? 'Já tenho cadastro' : 'Criar cadastro') + '</button><button class="ln" data-vai="rank">Voltar ao ranking</button></div>';
      q('form').onsubmit = async e => {
        e.preventDefault(); const F = e.target, a = F.n.value.trim().replace(/\s+/g, ' '), s = F.s.value, er = t => q('.rcap-e').textContent = t, bt = q('form .ok');
        if (!NOME.test(a)) return er('Use de 3 a 16 letras ou números no nome.');
        if (s.length < 6) return er('A senha precisa ter pelo menos 6 caracteres.');
        if (n) { rasc = { n: a, s }; tela = 'modo'; return desenha() }
        bt.disabled = true; bt.textContent = 'Entrando…';
        try { await abre(); await fa.signInWithEmailAndPassword(auth, await email(a), s); await carrega(); if (eu && eu.falta) rasc = { n: a }; tela = eu && eu.falta ? 'modo' : 'rank'; fr = 'Que bom ver você de novo, <b>' + es(eu.n || a) + '</b>!'; desenha() }
        catch (x) { bt.disabled = false; bt.textContent = 'Entrar'; er(/too-many/.test(x.code) ? 'Muitas tentativas. Espere alguns minutos e tente de novo.' : /network/.test(x.code) ? 'Sem conexão agora. Confira a internet.' : 'Nome ou senha errados.') }
      };
    } else if (tela === 'modo') {
      const nm = rasc ? rasc.n : '';
      D.innerHTML = topo('Como você joga?', 'Falta só isso' + (nm ? ', ' + es(nm) : '')) + '<p>Cada jeito de jogar tem o seu ranking. Assim, a disputa fica justa.</p><div class="rcap-m"><button data-mo="c"><em>🚶</em><b>Canela</b><small>Jogo andando de verdade</small></button><button data-mo="f"><em>✈️</em><b>Fly</b><small>Jogo mudando a localização</small></button></div><p class="rcap-n">A escolha vale para o mês inteiro a partir do print de abertura. No mês seguinte, você pode trocar.</p><p class="rcap-e" role="alert"></p>' + (rasc ? '<button class="ln" data-vai="cad">Voltar</button>' : '') + '</div>';
    } else if (tela === 'print') {
      const pr = prox(); if (!pr || !pr.ok) { tela = 'rank'; return desenha() } const nm = nomeP(pr.k); const ab = !!P;
      if (!foto) D.innerHTML = topo(nm, 'Da sua medalha Colecionador') + (novoCad ? '<p class="rcap-f"><span>' + novoCad + '</span></p>' : '') + '<div class="rcap-ex">' + EXEMPLO + '<div><p>A medalha é a <b>Colecionador</b>: a da Poké Bola com estrelas.</p><p>O número embaixo dela é quantos Pokémon você já capturou. É ele que o site lê.</p></div></div><b>Como tirar o print</b><ol class="rcap-o"><li>No Pokémon GO, toque na sua foto, no canto de baixo.</li><li>Desça até as medalhas e toque em <b>Colecionador</b> (a da Poké Bola com estrelas).</li><li>Espere o brilho sair de cima do número e tire o print da tela inteira.</li></ol><div class="rcap-d"><div><b>✅ Assim dá certo</b><ul><li>Print do próprio celular</li><li>Tela inteira, sem cortar</li><li>Número aparecendo inteiro</li></ul></div><div><b>❌ Assim não dá</b><ul><li>Foto da tela tirada com outro aparelho</li><li>Print cortado ou com zoom</li><li>Brilho em cima do número</li><li>Lista de medalhas sem abrir a Colecionador</li></ul></div></div><label class="ok rcap-u2">📷 Escolher o print<input type="file" accept="image/*" hidden></label><button class="ln" data-vai="rank">Voltar ao ranking</button><p class="rcap-n">O número é lido no seu aparelho. Para conferência, fica guardado só um recorte pequeno da medalha.</p></div>';
      else {
        const r = lido || {}, B = ab ? P.b : r.n, ult = ab ? P.v : 0, dd = ab ? Math.max(1, dia(Date.now()) - dia(P.t)) : 0;
        const er = r.esp ? '' : r.n == null ? 'Não achei o número neste print. Abra a medalha Colecionador no nível que você já alcançou (o que mostra o número embaixo da Poké Bola) e mande o print da tela inteira.' : r.motivo === 'medalha' ? 'Este print não parece ser da medalha Colecionador. Abra a medalha da Poké Bola com estrelas e tire outro.' : !r.ok ? 'Uma estrelinha de brilho do jogo passou bem em cima do número. Ela some sozinha: espere um instante e tire outro print.' : ab && r.n < ult ? 'O número lido (' + f(r.n) + ') é menor que o do print anterior (' + f(ult) + '). Confira se a medalha é da mesma conta.' : ab && r.n === ult ? 'O número é igual ao do print anterior. Capture mais alguns Pokémon e mande outro.' : ab && r.n - ult > 5000 * dd ? 'O número subiu demais desde o último print (' + f(r.n - ult) + ' em ' + dd + (dd > 1 ? ' dias' : ' dia') + '). Confira se a medalha é da mesma conta.' : '';
        D.innerHTML = topo(r.esp ? 'Lendo a medalha…' : er ? 'Não deu para usar este print' : 'Confira o número', nm) + '<img class="rcap-i" src="' + foto + '" alt="Print escolhido">' + (r.esp ? '<p class="rcap-n">Só um instante.</p>' : er ? '<p class="rcap-e" role="alert">' + er + '</p>' : '<div class="rcap-nu"><small>Número na medalha</small><strong>' + f(r.n) + '</strong></div><ul>' + (ab ? '<li class="l">Na abertura do mês <b>' + f(B) + '</b></li><li class="l">Vai para o ranking <b>' + f(r.n - B) + ' capturados</b></li>' : '<li class="l">Vai para o ranking <b>0 (a contagem começa aqui)</b></li>') + '</ul><p class="rcap-e" role="alert"></p><button class="ok" data-env>O número está certo: enviar</button>') + (r.esp ? '' : '<button class="' + (er ? 'ok' : 'ln') + '" data-troca>Escolher outro print</button><button class="ln" data-vai="rank">Voltar ao ranking</button>') + '</div>';
      }
      const I = q('input[type=file]'); if (I) I.onchange = () => { if (I.files[0]) leFoto(I.files[0]) };
    } else if (tela === 'como') {
      const idR = !P && hoje() > 3 ? proxMes() : MES; /* perdeu a abertura: as datas são as do mês seguinte, como na primeira página */
      const li = l => '<ol class="rcap-o rcap-como">' + l.map(x => '<li>' + x + '</li>').join('') + '</ol>', h = t => '<h3 class="rcap-ch">' + t + '</h3>';
      D.innerHTML = topo('📖 Como participar', 'Ranking do mês do Calendário SavyGO') +
        '<p>Todo mês, quem captura mais Pokémon no Pokémon GO ganha o ranking. O número sai da medalha <b>Colecionador</b>, pelos prints que você manda aqui.</p>' +
        h('Como participar') + li([
          'Toque em <b>Participar do ranking</b> e digite a <b>senha de registro</b>. O ranking é só para membros do grupo SavyGO; quem não tem a senha pede ao administrador.',
          'Crie o seu cadastro com nome e uma senha só sua. Guarde bem essa senha; se esquecer, fale com o administrador do grupo.',
          'Escolha como você joga: <b>🚶 Canela</b> (andando de verdade) ou <b>✈️ Fly</b> (mudando a localização). Cada um tem o seu ranking.',
          'Em <b>Meu perfil</b>, escolha o seu avatar: um Pokémon brilhante só seu.',
          'Mande os prints da medalha Colecionador nas datas abaixo.']) +
        h('Datas dos prints de ' + nomeMes(idR).replace(/ de \d+$/, '')) + li([
          '<b>Abertura: ' + jtx(0, idR) + '.</b> A sua contagem do mês começa nesse número.',
          '<b>Parcial: ' + jtx(1, idR) + '.</b> O ranking mostra quem está na frente no meio do mês.',
          '<b>Final: ' + jtx(2, idR) + ', até 23h59.</b> O último print decide o ranking.']) +
        '<p class="rcap-n">As datas são as mesmas todo mês: abertura do dia 1 ao 3, parcial do 14 ao 16 e final do dia 28 ao último dia, no horário de Brasília.</p>' +
        h('Regras') + li([
          'Conta só o que você capturou no mês (print final menos a abertura), nunca o total da conta.',
          'Perdeu a parcial? Ainda dá para mandar a final. Perdeu a abertura? Você entra no ranking do mês seguinte, a partir do dia 1º.',
          'O número de um print nunca pode ser menor que o do anterior. Números fora do normal, acima do limite de capturas diárias do jogo ou com sinal de edição no print não são aceitos.',
          'O print tem que ser da tela inteira, com o número da medalha Colecionador bem visível. O site lê o número e você confere antes de enviar.',
          'Canela e Fly não se misturam: a escolha vale para o mês inteiro, e dá para trocar no mês seguinte.',
          'Avatar: cada Pokémon é de uma pessoa só (quem escolhe primeiro fica com ele), e dá para trocar 1 vez por mês.',
          'O ranking se atualiza sozinho a cada poucos minutos.']) +
        h('Prêmio') + li([
          'Quem fecha o mês em 1º lugar no seu ranking (Canela ou Fly) ganha um troféu 🏆 no perfil, que fica para sempre.',
          'Empate: ganha quem mandou o print primeiro.']) +
        '<button class="ln" data-vai="rank">Voltar ao ranking</button></div>';
    } else if (tela === 'av') {
      if (!eu || eu.falta) { tela = 'rank'; return desenha() }
      if (!avPode()) { tela = '@' + eu.n; return desenha() }
      D.innerHTML = topo('Escolha o seu avatar', 'Pokémon brilhantes do Pokémon GO') + '<p class="rcap-n">Cada Pokémon é de uma pessoa só: quem escolhe primeiro fica com ele. Você escolhe <b>1 vez por mês</b> e só pode trocar a partir de <b>' + dia1() + '</b>.</p><input class="rcap-avq" type="search" placeholder="Buscar pelo nome ou número" aria-label="Buscar Pokémon" autocomplete="off"><div class="rcap-avg"><p class="rcap-n">Carregando os Pokémon…</p></div><p class="rcap-e" role="alert"></p><button class="ln" data-p="' + es(eu.n) + '">Voltar ao perfil</button></div>';
      avlista();
    } else if (tela === 'avok') {
      const nm = ((RKL || []).find(x => x[0] === AVN) || [, 'este Pokémon'])[1];
      D.innerHTML = topo('Confirmar avatar', 'Escolha de ' + MESN) + '<div class="rcap-u"><img src="img/rk/' + AVN + '.png" alt=""><div><h3>' + es(nm) + '</h3><p>Fica com você até o fim do mês. Trocar, só a partir de <b>' + dia1() + '</b>.</p></div></div><p class="rcap-e" role="alert"></p><button class="ok" data-avsim>Escolher ' + es(nm) + '</button><button class="ln" data-vai="av">Voltar e escolher outro</button></div>';
    } else if (tela[0] === '@') {
      const n = tela.slice(1), k = G.c.some(x => x.n === n) ? 'c' : 'f', L2 = G[k].sort((a, b) => b.g - a.g || a.t - b.t), x = L2.find(y => y.n === n) || (eu && eu.n === n ? meu() : null);
      if (!x) { tela = 'rank'; return desenha() }
      const p = L2.indexOf(x) + 1, ws = (x.ws || []).slice().reverse();
      D.innerHTML = topo('Perfil', p ? 'Ranking ' + NG[k] : 'Ranking do mês') + '<div class="rcap-u">' + (x.eu && avPode() ? '<button class="rcap-av" data-vai="av" aria-label="' + (x.a > 1000 ? 'Trocar' : 'Escolher') + ' avatar"><img src="' + im(x.a) + '" alt=""><i>' + (x.a > 1000 ? 'Trocar' : 'Escolher') + '</i></button>' : '<img src="' + im(x.a) + '" alt="">') + '<div><h3>' + es(x.n) + '</h3><p>' + (p ? (k === 'c' ? '🚶 Canela' : '✈️ Fly') + '<br>' + p + 'º lugar em ' + MESN + ', com ' + f(x.g) + ' capturados' : 'Ainda sem print de abertura em ' + MESN) + '</p></div></div><div class="rcap-tr' + (x.w ? '' : ' z') + '"><em>🏆</em><div><strong>' + (x.w || 0) + '</strong>' + (x.w === 1 ? 'vez em 1º lugar' : x.w ? 'vezes em 1º lugar' : x.eu ? 'Feche um mês em 1º lugar e ganhe o seu primeiro troféu.' : 'Ainda sem troféu') + '</div></div>' + (ws.length ? '<ul>' + ws.map(m => '<li class="l">🏆 1º lugar <b>' + nomeMes(m) + '</b></li>').join('') + '</ul>' : '') + (x.eu && !avPode() ? '<p class="rcap-n rcap-avl">🔒 Você já escolheu o avatar deste mês. Dá para trocar a partir de <b>' + dia1() + '</b>.</p>' : '') + '<button class="ln" data-vai="rank">Voltar ao ranking</button>' + (x.eu ? '<button class="ln" data-sai>Sair desta conta</button>' : '') + '</div>';
    }
  }
  /* troca do avatar: grava no cadastro e, se já tem print no mês, no print também (ta = hora da troca, para o robô levar ao ranking) */
  /* escolha do avatar: lista + quem já está com cada Pokémon (rkca). Os de outra pessoa aparecem apagados e não dá para tocar */
  let OCU = {};
  async function avlista() {
    const g = q('.rcap-avg'), e = q('.rcap-e');
    try { const [L, oc] = await Promise.all([rkl(), fs.getDocs(fs.collection(db, 'rkca'))]); OCU = {}; oc.forEach(d => OCU[d.id] = d.data().u); if (tela !== 'av' || !q('.rcap-avg')) return;
      const me = auth.currentUser.uid, at = eu.a > 1000 ? eu.a - 1000 : 0;
      g.innerHTML = L.map(([n, nm]) => { const o = OCU[n] && OCU[n] !== me; return '<button data-av="' + n + '" data-q="' + es((nm + ' ' + n).toLowerCase()) + '" title="' + es(nm) + (o ? ' (já escolhido)' : '') + '" aria-label="' + es(nm) + (o ? ', já escolhido' : '') + '"' + (n === at ? ' aria-pressed="true"' : '') + (o ? ' disabled class="oc"' : '') + '><img src="img/rk/' + n + '.png" alt="" loading="lazy"><small>' + n + '</small></button>' }).join('');
      const qi = q('.rcap-avq'); qi.oninput = () => { const v = qi.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); g.querySelectorAll('button').forEach(b => b.hidden = !!v && !b.dataset.q.includes(v)) };
    } catch (x) { g.innerHTML = ''; if (e) e.textContent = 'Não deu para carregar os Pokémon. Confira a internet e tente de novo.' }
  }
  async function avatar(n, b) {
    const a = 1000 + n; if (!RKL || !RKL.some(x => x[0] === n)) return; if (a === eu.a) { tela = '@' + eu.n; return desenha() }
    b.disabled = true;
    try { const u = auth.currentUser.uid, w = fs.writeBatch(db); w.set(fs.doc(db, 'rkca', String(n)), { u }); if (eu.a > 1000) w.delete(fs.doc(db, 'rkca', String(eu.a - 1000))); w.update(fs.doc(db, 'rkc', u), { a, am: MES, at: fs.serverTimestamp() }); if (P) w.update(fs.doc(db, 'rkcm', MES, 'p', u), { a, ta: fs.serverTimestamp() }); await w.commit(); eu.a = a; eu.am = MES; if (P) P.a = a; await lerResumo().catch(() => { }); tela = '@' + eu.n; desenha() }
    catch (x) { b.disabled = false; const e = q('.rcap-e'); if (e) e.textContent = x && x.code === 'permission-denied' ? 'Esse Pokémon acabou de ser escolhido por outra pessoa. Volte e escolha outro.' : 'Não deu para gravar agora. Confira a internet e tente de novo.' }
  }

  /* cadastro novo: conta no Auth, depois reserva do nome e cadastro juntos */
  async function cria(m) {
    const er = t => { const e = q('.rcap-e'); if (e) e.textContent = t };
    D.querySelectorAll('[data-mo]').forEach(b => b.disabled = true);
    try {
      await abre();
      if (rasc && rasc.s && !auth.currentUser) await fa.createUserWithEmailAndPassword(auth, await email(rasc.n), rasc.s);
      const u = auth.currentUser.uid, n = rasc ? rasc.n : eu.n, b = fs.writeBatch(db);
      if (eu && !eu.falta) b.update(fs.doc(db, 'rkc', u), { m, at: fs.serverTimestamp() });
      else { b.set(fs.doc(db, 'rkcn', n.toLowerCase()), { u, k: reg }); b.set(fs.doc(db, 'rkc', u), { n, nl: n.toLowerCase(), m, a: 0, at: fs.serverTimestamp() }) }
      await b.commit(); const novo = !!(rasc && rasc.s); rasc = null; regPoe(''); /* a senha de registro vale para um perfil: outro cadastro pede de novo */ await lerEu(); await lerResumo(); g = m; tela = novo && !P ? 'print' : 'rank';
      fr = novo ? 'Tudo certo, <b>' + es(eu.n) + '</b>! Você entrou no ranking ' + NG[m] + '. ' + (prox().ok ? 'Agora mande o print de abertura.' : 'O print de abertura é de 1 a 3/' + proxMes().slice(5) + '. Até lá, escolha o seu avatar em Meu perfil.') : 'Pronto: você está no ranking ' + NG[m] + '.'; novoCad = novo ? 'Tudo certo, <b>' + es(eu.n) + '</b>! Você entrou no ranking ' + NG[m] + '. Agora falta só o print de abertura.' : ''; desenha();
    } catch (x) {
      D.querySelectorAll('[data-mo]').forEach(b => b.disabled = false);
      if (x.code === 'auth/email-already-in-use') { tela = 'cad'; desenha(); q('.rcap-e').textContent = 'Esse nome já está em uso. Escolha outro, ou toque em "Já tenho cadastro".'; return }
      /* a senha de registro mudou no meio do cadastro: pede a nova */
      if (x.code === 'permission-denied' && reg && !(await regVale(reg).catch(() => true))) { regPoe(''); regDe = 'modo'; tela = 'reg'; desenha(); q('.rcap-e').textContent = 'A senha de registro mudou. Digite a nova para terminar o cadastro.'; return }
      if (x.code === 'permission-denied' && auth && auth.currentUser) { er('Esse nome já está em uso. Saia e escolha outro nome.'); return }
      er(/network|unavailable/.test(x.code || '') ? 'Sem conexão agora. Confira a internet e tente de novo.' : 'Não deu para criar o cadastro agora. Tente de novo em instantes.');
    }
  }
  async function envia(bt) {
    const er = t => q('.rcap-e').textContent = t, n = lido.n, u = auth.currentUser.uid, img = recorte(), abre1 = !P;
    bt.disabled = true; bt.textContent = 'Enviando…';
    try {
      const b = fs.writeBatch(db), ref = fs.doc(db, 'rkcm', MES, 'p', u), pr = prox(), qn = abre1 ? 0 : pr && pr.k;
      if (abre1) b.set(ref, { n: eu.n, m: eu.m, a: eu.a, b: n, v: n, q: 0, g: 0, t: fs.serverTimestamp() });
      else b.update(ref, { v: n, q: qn, g: n - P.b, t: fs.serverTimestamp() });
      if (img) b.set(fs.doc(db, 'rkcm', MES, 'i', u + '_' + qn), { u, q: qn, v: n, img, t: fs.serverTimestamp() });
      await b.commit();
      const ant = P ? P.g : 0; await lerEu(); await lerResumo(); foto = ''; lido = null; CAN = null; tela = 'rank'; g = P.m;
      if (abre1) fr = 'Print de abertura recebido! A sua contagem de ' + MESN + ' começa agora. Próximo: parcial de ' + jtx(1) + '.';
      else { const L = G[g], p = L.findIndex(x => x.eu) + 1; up = eu.n; fr = '🔥 <b>Você</b> capturou mais ' + f(P.g - ant) + ' e está em <b>' + p + 'º lugar</b>!' }
      desenha();
    } catch (x) {
      bt.disabled = false; bt.textContent = 'O número está certo: enviar';
      er(x.code === 'permission-denied' ? 'O ranking não aceitou este print. Pode ser a data fora da janela (abertura de ' + jtx(0) + ', parcial de ' + jtx(1) + ', final de ' + jtx(2) + '), o mês que virou ou um número fora do esperado. Volte ao ranking e confira.' : 'Sem conexão agora. Confira a internet e tente de novo.');
    }
  }
  let RT = 0;
  window.abreRank = () => {
    if (!D) {
      const st = document.createElement('style'); st.textContent = CSSX; document.head.append(st); D = document.createElement('dialog'); D.className = 'rcap'; D.setAttribute('aria-label', 'Ranking do mês'); document.body.append(D);
      D.addEventListener('close', () => { clearInterval(RT); RT = 0 });
      D.addEventListener('cancel', e => { if (e.target === D && tela !== 'rank') { e.preventDefault(); sai() } });
      D.addEventListener('keydown', e => { if (e.key === 'Escape' && tela !== 'rank') { e.preventDefault(); sai() } });
      D.onclick = async e => {
        if (e.target === D) { e.stopPropagation(); return sai() } /* o clique não pode chegar ao index.html, que fecha qualquer janela */
        const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.closest('form')) return; const s = b.dataset;
        if ('x' in s || 'volta' in s) sai();
        else if (s.g) { g = s.g; desenha() }
        else if (s.vai) { tela = s.vai; foto = ''; lido = null; desenha() }
        else if (s.p) { tela = '@' + s.p; desenha() }
        else if (s.mo) cria(s.mo);
        else if (s.av) { AVN = +s.av; tela = 'avok'; desenha() }
        else if ('avsim' in s) avatar(AVN, b);
        else if ('trocaModo' in s) cria(eu.m === 'c' ? 'f' : 'c');
        else if ('troca' in s) { foto = ''; lido = null; desenha() }
        else if ('env' in s) envia(b);
        else if ('recarrega' in s) { await carrega(); desenha() }
        else if ('sai' in s) { await fa.signOut(auth); eu = P = null; await lerResumo().catch(() => { }); tela = 'rank'; fr = 'Você saiu da conta. Para voltar, toque em "Já tenho cadastro".'; desenha() }
        e.stopPropagation();
      };
    }
    tela = 'rank'; desenha(); if (!D.open) D.showModal(); D.scrollTop = 0;
    carrega().then(() => { if (tela === 'rank') desenha() });
    clearInterval(RT); RT = setInterval(async () => { if (!D.open || document.hidden || tela !== 'rank' || !carregou) return; try { if (mesId(Date.now()) !== MES) await carrega(); else await lerResumo(); desenha() } catch (e) { } }, 60000);
  };
  if (location.hash === '#ranking') abreRank();
})();
