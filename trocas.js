/* Aba Trocas: cada pessoa cadastra o que tem e o que procura.
   Dados no Firestore: grupos/{hash da senha}/trocas/{código} é público para quem tem a senha;
   donos/{código} guarda o PIN e ninguém consegue ler. As regras ficam no console do Firebase. */
window.Trocas = (() => {
  const $ = i => document.getElementById(i), MAX = 40;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const PK = window.PKT || [], NAME = new Map(PK.map(([n, i]) => [i, n])), PIC = new Map(PK.filter(x => x[2]).map(x => [x[1], x]));
  /* trajes e formas usam os ícones do jogo; os outros, os do PokeAPI */
  /* imagens no estilo do Pokémon GO (img/go, lista em img-go.js); sem a lista, volta para as antigas de img/t */
  const GOI = new Set((window.PKG || []).map(String));
  const spr = ([i, s]) => { const p = PIC.get(i); if (p && p[2].startsWith('img/')) return p[2] + '.png'; const b = s && (!p || p[3]) ? 's' : ''; return GOI.has(String(i)) ? `img/go/${i}${b}.webp` : `img/t/${i}${b}.png` };
  /* fundos: x[2] = null (sem fundo), 0 (qualquer fundo, só em "procuro") ou o id em fundos.js */
  const FUN = new Map((window.PKF || []).map(x => [x[0], x]));
  const label = ([i, s, f]) => NAME.get(i) + (s ? ' Brilhante' : '') + (f === 0 ? ' · qualquer fundo' : f ? ' · ' + FUN.get(f)[1] : '');
  const key = x => x[0] + (x[1] ? 's' : '') + (x[2] != null ? 'f' + x[2] : '');
  const fits = (w, h) => key(w) === key(h) || w[2] === 0 && h[2] > 0 && w[0] === h[0] && !!w[1] === !!h[1];
  /* número da Pokédex: formas, trajes e regionais herdam o da espécie pelo começo do nome */
  const BASE = new Map(PK.filter(x => x[1] <= 1025).map(([n, i]) => [n, i]));
  const DEX = new Map(PK.map(([n, i, p]) => {
    if (i <= 1025) return [i, i];
    const m = p && /^pm(\d+)/.exec(p); if (m) return [i, +m[1]];
    const w = n.split(' '); for (let k = w.length; k > 0; k--) { const b = BASE.get(w.slice(0, k).join(' ')); if (b) return [i, b] }
    return [i, 0];
  }));
  const num = s => { const m = /^(?:#|n[ºo°]?\s*)?(\d{1,4})$/.exec(s.trim()); return m ? +m[1] : 0 };

  const MUITAS = 'Muitas tentativas com PIN errado neste aparelho. Espere 1 hora e tente de novo.';
  const store = (() => {
    const V = 'https://www.gstatic.com/firebasejs/12.0.0/';
    const CFG = { apiKey: 'AIzaSyDhVx6WtT-M--oFC86Qlouqr7p-BozvjSM', authDomain: 'calendariosavygo.firebaseapp.com', projectId: 'calendariosavygo', appId: '1:671764548792:web:4668e32ef277ab8551384d' };
    const get = k => { try { return localStorage.getItem('trocas-' + k) || '' } catch (e) { return '' } };
    const set = (k, v) => { try { v ? localStorage.setItem('trocas-' + k, v) : localStorage.removeItem('trocas-' + k) } catch (e) { } };
    let g = get('grupo'), fs, db, uid, on, APP;
    const open = () => on = on || (async () => {
      const [a, b, c] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(V + 'firebase-' + x + '.js')));
      const app = APP = a.initializeApp(CFG), auth = b.getAuth(app);
      await auth.authStateReady();
      uid = (auth.currentUser || (await b.signInAnonymously(auth)).user).uid; fs = c; db = c.getFirestore(app);
    })().catch(e => { on = null; throw e });
    const ref = (c, id) => fs.doc(db, 'grupos', g, c, id);
    const list = async () => {
      await open();
      const s = await fs.getDocs(fs.query(fs.collection(db, 'grupos', g, 'trocas'), fs.orderBy('at', 'desc'), fs.limit(300)));
      const un = l => Array.isArray(l) ? l.map(x => /^(\d+)(s?)(?:f(\d+))?$/.exec(x)).filter(Boolean).map(m => [+m[1], m[2] ? 1 : 0, m[3] == null ? null : +m[3]]) : [];
      return s.docs.map(d => ({ ...d.data(), uid: d.id, code: d.id, have: un(d.data().have), want: un(d.data().want) }));
    };
    /* dono do código: cadastro novo ou o mesmo aparelho grava direto. Outro aparelho (código que já tem dono) registra antes
       a tentativa em tent/{uid}: as regras só deixam 5 por hora em cada aparelho e conferem o PIN por ela (contra adivinhar PIN) */
    const own = async (code, pin) => {
      try { return await fs.setDoc(ref('donos', code), { uid, pin }) } catch (e) { if (e.code !== 'permission-denied') throw e }
      const tr = ref('tent', uid), t = (await fs.getDoc(tr).catch(() => null))?.data(), at = t?.at?.toMillis?.() || 0;
      const n = !t || Date.now() - at > 36e5 ? 1 : t.n + 1;
      if (n > 5) throw Object.assign(new Error('muitas'), { code: 'muitas' });
      try { await fs.setDoc(tr, { n, at: fs.serverTimestamp(), code, pin }) } catch (e) { throw t && n === 1 ? Object.assign(new Error('muitas'), { code: 'muitas' }) : e }
      await fs.setDoc(ref('donos', code), { uid, pin });
    };
    return {
      get me() { return get('eu') }, list,
      ready: () => !!g,
      enter: async s => {
        const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('savygo:' + norm(s.trim())));
        g = [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
        try { await list(); set('grupo', g); return true } catch (e) { g = ''; if (e.code === 'permission-denied') return false; throw e }
      },
      forget: () => set('eu', ''),
      leave: () => { g = ''; set('grupo', '') },
      recover: async (code, pin) => { await open(); await own(code, pin); set('eu', code) },
      save: async (p, pin) => {
        await open(); if (pin) await own(p.code, pin);
        await fs.setDoc(ref('trocas', p.code), { nick: p.nick, have: p.have.map(key), want: p.want.map(key), at: fs.serverTimestamp() });
        set('eu', p.code);
      },
      remove: async () => { await open(); const c = get('eu'); await fs.deleteDoc(ref('trocas', c)); await fs.deleteDoc(ref('dex', c)); await fs.deleteDoc(ref('donos', c)); set('eu', '') },
      /* Living Dex: grupos/{g}/dex/{código} = { m: { modalidade: bits em base64url }, at }; só o dono lê e grava */
      perfil: async (code, pin) => { await open(); await own(code, pin); set('eu', code) },
      dexGet: async () => { await open(); const s = await fs.getDoc(ref('dex', get('eu'))); return s.exists() ? s.data().m || {} : {} },
      dexSave: async m => { await open(); await fs.setDoc(ref('dex', get('eu')), { m, at: fs.serverTimestamp() }) },
      /* avisos no celular: o token do aparelho fica em push/{código}; só o robô (GitHub Actions) lê */
      pushSave: async tk => { await open(); await fs.setDoc(ref('push', get('eu')), { t: fs.arrayUnion(tk), at: fs.serverTimestamp() }, { merge: true }) },
      app: async () => { await open(); return APP }
    };
  })();

  let all = [], mine = null, draft = null, q = '';
  const clean = p => ({
    uid: p.uid, nick: String(p.nick || '').slice(0, 20), code: String(p.code || '').replace(/\D/g, '').slice(0, 12),
    ...Object.fromEntries(['have', 'want'].map(k => [k, (p[k] || []).filter(x => NAME.has(x[0]) && (x[2] == null || x[2] === 0 || FUN.has(x[2]))).slice(0, MAX)]))
  });
  const load = async () => {
    all = (await store.list()).map(clean); mine = all.find(p => p.uid === store.me) || null;
    if (store.me && !DX) try { const m = await store.dexGet(); DX = dxload(m) } catch (e) { }
    selo();
  };

  const pic = x => `<img src="${spr(x)}" alt="" loading="lazy"${x[2] ? ` class="bgi" style="background-image:url(img/f/${x[2]}.jpg)"` : x[2] === 0 ? ' class="bgi any"' : ''}>`;
  const chip = (x, ed, hit) => `<li class="${hit ? 'hit' : ''}">${pic(x)}<span>${esc(label(x))}</span>${ed ? `<button type="button" data-t="bg" data-k="${key(x)}" aria-pressed="${x[2] != null}" aria-label="Fundo de ${esc(NAME.get(x[0]))}">📍</button><button type="button" data-t="shiny" data-k="${key(x)}" aria-pressed="${!!x[1]}" aria-label="${esc(NAME.get(x[0]))} Brilhante">★</button><button type="button" data-t="del" data-k="${key(x)}" aria-label="Tirar ${esc(label(x))}">×</button>` : ''}</li>`;

  function gate(msg = '') {
    $('trocas').innerHTML = `<h2>Trocas</h2><p>Veja quem do grupo quer trocar Pokémon e coloque a sua lista.</p>
    <form class="tf" data-f="gate"><label for="tp">Senha do grupo</label><input id="tp" type="text" autocomplete="off" autocapitalize="none" required><p class="err" role="alert">${msg}</p><button class="agd">Entrar</button><p class="agn">A senha está no grupo do WhatsApp. Você só digita uma vez neste aparelho.</p></form>`;
  }
  /* ---------- Living Dex (individual, dentro do perfil) ---------- */
  /* ordem na tela: número da Pokédex; dentro dele, a espécie, depois regionais e fêmeas (pelo bit) */
  const PD = (window.PKD || []).slice().sort((a, b) => a[3] - b[3] || a[0] - b[0]), NB = PD.reduce((a, r) => Math.max(a, r[0] + 1), 0);
  /* aba Regionais: exclusivos de região; quem tem variação (Vivillon, Flabébé...) aparece pelas variações */
  const PR = new Set(window.PKR || []), PRV = new Set(PD.filter(r => r[5] === 'r').map(r => r[3]));
  const PDR = PD.filter(r => r[5] === 'r' || r[1] === r[3] && PR.has(r[3]) && !PRV.has(r[3])), PDM = PD.filter(r => !'rcdxey'.includes(r[5] || '-'));
  /* aba Fantasias: Pokémon com traje, clones e Mewtwo de Armadura (linhas com "c"; imagem e nome vêm do cadastro das Trocas) */
  const PDC = PD.filter(r => r[5] === 'c');
  /* abas Dinamax e Gigantamax (categorias da Pokédex do GO): linhas "d" (7º campo = imagem da forma normal) e "x" (imagem própria) */
  const PDD = PD.filter(r => r[5] === 'd'), PDX = PD.filter(r => r[5] === 'x');
  /* brilhantes de Dinamax ("e") e Gigantamax ("y"): o botão Brilhantes dentro dessas abas troca d<->e e x<->y */
  const PDE = PD.filter(r => r[5] === 'e'), PDY = PD.filter(r => r[5] === 'y'), ABA = m => ({ e: 'd', y: 'x' })[m] || m, BRI = { d: 'e', e: 'd', x: 'y', y: 'x' };
  /* Todas as modalidades, menos Sombroso e Purificado, mostram as variações (padrões de Vivillon, cores de Flabébé, cortes de Furfrou...) no lugar da linha única */
  const VM = new Set(['n', 's', 'h', 'b', 'z', 'g', 'q', 'l']), PDV = PDM.flatMap(r => r[1] === r[3] && PRV.has(r[3]) ? PD.filter(v => v[5] === 'r' && v[3] === r[3]) : [r]);
  /* Só as 1025 espécies: sem fêmeas, formas e variações (escolha guardada no aparelho) */
  const PESP = PDM.filter(r => typeof r[1] === 'number' && r[1] <= 1025);
  let desp = false; try { desp = localStorage.getItem('dex-esp') === '1' } catch (e) { }
  const base = m => m === 'f' ? PDC : m === 'd' ? PDD : m === 'x' ? PDX : m === 'e' ? PDE : m === 'y' ? PDY : m === 'r' ? (desp ? PESP.filter(r => PR.has(r[3])) : PDR) : desp ? PESP : VM.has(m) ? PDV : PDM;
  const linhas = () => base(dm).filter(r => existe(dm, r) || dm === 'n' && r[4] === 0);
  const MOD = [['n', 'Normal'], ['s', 'Brilhante'], ['b', 'Brilhante 100%'], ['h', '100%'], ['z', '0%'], ['o', 'Sombroso'], ['p', 'Purificado'], ['l', 'Sortudo'], ['f', 'Fantasias'], ['g', 'XXL'], ['q', 'XXS'], ['d', 'Dinamax'], ['x', 'Gigantamax'], ['r', 'Regionais'], ['e', 'Dinamax brilhante'], ['y', 'Gigantamax brilhante']];
  const GEN = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb = s => { const u = new Uint8Array(Math.ceil(NB / 8)); try { const r = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); for (let i = 0; i < r.length && i < u.length; i++) u[i] = r.charCodeAt(i) } catch (e) { } return u };
  const tem = (u, b) => u[b >> 3] >> (b & 7) & 1;
  /* cada modalidade tem o seu campo no Firebase. Antes, Fantasias, Dinamax e Gigantamax ficavam no campo da Normal (bits próprios):
     ao carregar, essas marcações antigas passam para o campo certo; ao salvar, saem da Normal */
  const NOVAS = 'fdxey', BNOVA = PD.filter(r => 'cdxey'.includes(r[5] || '-')).map(r => r[0]);
  const dxload = m => { const d = Object.fromEntries(MOD.map(([k]) => [k, unb(m[k])])); for (const k of NOVAS) for (const b of BNOVA) if (tem(d.n, b)) d[k][b >> 3] |= 1 << (b & 7); for (const k of NOVAS) for (const r of base(k)) d.n[r[0] >> 3] &= ~(1 << (r[0] & 7)); for (const b of BNOVA) d.n[b >> 3] &= ~(1 << (b & 7)); return d };
  /* o que existe em cada modalidade no GO (window.PKA, gerado por disponiveis.js). Só isso entra na conta,
     para a dex poder ser completada. Na Normal, os que ainda não chegaram aparecem tracejados, fora da conta. */
  const PKA = window.PKA || {}, DK = { n: 'n', h: 'n', z: 'n', g: 'n', q: 'n', s: 's', b: 's', o: 'o', p: 'o', l: 'l' };
  const DISP = Object.fromEntries(Object.entries(DK).map(([m, k]) => [m, PKA[k] ? unb(PKA[k]) : null]));
  const existe = (m, r) => r[5] === 'r' && r[4] === 0 ? false : m === 'r' || r[5] === 'r' && !r[6] || (DISP[m] ? !!tem(DISP[m], r[0]) : r[4] !== 0);
  const conta = m => { const l = base(m).filter(r => existe(m, r)); return [l.filter(r => tem(DX[m], r[0])).length, l.length] };
  let view = 'mural', DX = null, dm = 'n', dq = '', dg = 0, dshow = 'todos', dtimer = 0, dsujo = false;
  /* troca x Living Dex: quem tem para troca um Pokémon que falta na minha dex (normal ou brilhante).
     A comparação é feita aqui no aparelho: ninguém vê a dex dos outros. */
  const PIDX = new Map(PD.filter(r => r[5] !== 'r').map(r => [r[1], r]));
  const pfalta = p => !DX ? [] : p.have.filter(x => { const r = PIDX.get(x[0]); return r && (r[5] !== 'c' || PDC.some(c => tem(DX.f, c[0]))) && !tem(DX[r[5] === 'c' ? 'f' : x[1] ? 's' : 'n'], r[0]) });
  const ofertas = () => !DX || !store.me ? [] : all.filter(p => p.code !== store.me).map(p => ({ p, l: pfalta(p) })).filter(o => o.l.length);
  /* avisos fechados no X: guardados no aparelho; se a pessoa colocar outro Pokémon que falta, o aviso volta */
  const osig = o => o.p.code + ':' + o.l.map(x => x[0] + (x[1] ? 's' : '')).sort().join(',');
  let fx = []; try { fx = JSON.parse(localStorage.getItem('dex-fecha') || '[]') } catch (e) { }
  const visiveis = () => ofertas().filter(o => !fx.includes(osig(o)));
  function selo() {
    const n = visiveis().length; if (window.Trocas) window.Trocas.alerta = n;
    document.querySelectorAll('.tabs [data-ld] .bdg').forEach(b => b.remove());
    const b = document.querySelector('.tabs [data-ld]'); if (b && n) b.insertAdjacentHTML('beforeend', `<b class="bdg" title="${n} ${n > 1 ? 'pessoas têm' : 'pessoa tem'} Pokémon para a sua dex">${n}</b>`);
  }
  function dof() {
    const el = $('dxof'); if (!el) return; const o = visiveis();
    el.innerHTML = o.length ? `<div class="dxtroca"><button type="button" class="dxx" data-t="dxfecha" aria-label="Fechar aviso" title="Fechar">×</button><h3>Tem Pokémon que falta na sua dex nas trocas do grupo</h3><ul>${o.map(({ p, l }) => `<li><span><b>${esc(p.nick)}</b> tem ${l.map(x => esc(label(x))).join(', ')}</span><button class="cp" data-t="copy" data-code="${p.code}">Copiar código</button></li>`).join('')}</ul></div>` : '';
  }
  /* avisos no celular (Firebase Cloud Messaging). VAPID = chave pública de "Certificados push da Web" no console. */
  const VAPID = 'BM83A8bvtivmBVJljgbBz3Bqxya81U3QSDmMSr6yB9XtLIefv0uaCJhBpHvO61QOo3mMFbuB8WTih6_u4SfAntI';
  const PUSHV = 'https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging.js';
  function avisoBox() {
    const el = $('dxpush'); if (!el) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!VAPID || !('serviceWorker' in navigator)) { el.innerHTML = ''; return }
    if (ios && !app) { el.innerHTML = '<p class="agn">🔔 Para receber aviso no iPhone quando alguém colocar para troca um Pokémon que falta na sua dex, instale o app (botão Instalar app no banner) e abra por ele.</p>'; return }
    if (!('Notification' in window)) { el.innerHTML = ''; return }
    const ok = Notification.permission === 'granted' && localStorage.getItem('savygo-push') === store.me;
    el.innerHTML = ok ? '<p class="agn">🔔 Avisos ligados neste aparelho.</p>' : Notification.permission === 'denied' ? '<p class="agn">🔕 As notificações estão bloqueadas para o site. Libere nas configurações do navegador para receber avisos.</p>'
      : localStorage.getItem('dex-pushx') ? '' : '<div class="dxtroca"><button type="button" class="dxx" data-t="pushx" aria-label="Fechar aviso" title="Fechar">×</button><h3>🔔 Receber aviso no celular</h3><p class="agn" style="margin:0 0 8px">Quando alguém do grupo colocar para troca um Pokémon que falta na sua dex, chega uma notificação.</p><button type="button" class="wa" data-t="push">Ativar avisos</button></div>';
  }
  async function pushOn(b) {
    b.disabled = true; b.textContent = 'Ativando…';
    try {
      if (await Notification.requestPermission() !== 'granted') throw new Error('negado');
      const m = await import(PUSHV), reg = await navigator.serviceWorker.register('sw.js');
      if (!(await m.isSupported())) throw new Error('sem suporte');
      const tk = await m.getToken(m.getMessaging(await store.app()), { vapidKey: VAPID, serviceWorkerRegistration: await navigator.serviceWorker.ready || reg });
      await store.pushSave(tk); localStorage.setItem('savygo-push', store.me); avisoBox();
    } catch (e) { b.disabled = false; b.textContent = 'Tentar de novo'; const p = $('dxpush').querySelector('p'); if (p) p.textContent = e.message === 'negado' ? 'Você não permitiu as notificações. Para ativar, libere nas configurações do navegador.' : 'Este aparelho não aceitou os avisos. No iPhone, abra pelo app instalado.' }
  }  function vbar() {
    return `<div class="tmodo" role="tablist"><button role="tab" data-trocas aria-selected="${view === 'mural'}">Mural de trocas</button><button role="tab" data-ld aria-selected="${view === 'dex'}">Minha Living Dex</button></div>`;
  }
  async function dexPage() {
    if (!store.me) {
      $('trocas').innerHTML = `${vbar()}<h2>Minha Living Dex</h2><p>Marque os Pokémon que você já tem: normal, brilhante, 100%, sombroso e outras modalidades. Só você vê a sua.</p>
      <form class="tf" data-f="perfil"><label for="dk">Código de treinador</label><input id="dk" inputmode="numeric" maxlength="16" placeholder="0000 0000 0000" required><label for="dp" style="margin-top:12px">PIN de 4 a 8 números</label><input id="dp" inputmode="numeric" maxlength="8" autocomplete="off" required><p class="err" id="terr" role="alert"></p><div class="act"><button class="wa">Entrar</button></div><p class="agn">Já tem lista nas Trocas? Use o mesmo código e PIN. Primeira vez? O PIN que você digitar agora vira o seu. Guarde ele.</p></form>`;
      return;
    }
    if (!DX) {
      $('trocas').innerHTML = `${vbar()}<h2>Minha Living Dex</h2><p>Carregando…</p>`;
      try { const m = await store.dexGet(); DX = dxload(m) }
      catch (e) { $('trocas').innerHTML = `${vbar()}<h2>Minha Living Dex</h2><p class="note">${e.code === 'permission-denied' ? 'Este aparelho perdeu o acesso ao seu perfil. Entre de novo com seu código e PIN.' : 'Não deu para carregar. Tente de novo.'}</p>`; if (e.code === 'permission-denied') store.forget(); return }
    }
    $('trocas').innerHTML = `${vbar()}<div class="lh"><h2>Minha Living Dex</h2><button type="button" class="dxesp" id="dxesp" data-t="desp" aria-pressed="${desp}" title="Mostra só uma de cada espécie, sem fêmeas, formas e variações">Só as 1025 espécies</button><button type="button" class="cp ltbtn" data-t="leitor">📷 Ler prints da bolsa</button><span class="dxst" id="dxst" aria-live="polite"></span></div>
      <div class="dxmod" role="tablist">${MOD.filter(([k]) => !'ey'.includes(k)).map(([k, t]) => `<button role="tab" data-t="dmod" data-k="${k}" aria-selected="${k === ABA(dm)}">${t}</button>`).join('')}</div><div id="dxsub"></div>
      <div class="dxbar"><div id="dxcnt"></div><div class="dxp"><i id="dxpb"></i></div></div>
      <div class="dxf"><input id="dxq" type="search" placeholder="Nome, #número ou vários: 1, 4, 7, 152-160" aria-label="Buscar na Living Dex: um ou vários Pokémon separados por vírgula" value="${esc(dq)}" autocomplete="off">
      <select id="dxg" aria-label="Geração"><option value="0">Todas as gerações</option>${GEN.map((g, i) => `<option value="${i + 1}"${dg === i + 1 ? ' selected' : ''}>Geração ${i + 1}</option>`).join('')}</select>
      <select id="dxs" aria-label="Mostrar"><option value="todos">Todos</option><option value="falta"${dshow === 'falta' ? ' selected' : ''}>Só os que faltam</option><option value="tem"${dshow === 'tem' ? ' selected' : ''}>Só os que tenho</option></select></div>
      <p class="agn">Toque nos Pokémon para marcar ou desmarcar, um atrás do outro. Para marcar vários de uma vez, digite os números ou nomes separados por vírgula (ex.: 1, 4, 7, 25) ou uma faixa (ex.: 1-151) e use o botão Marcar. Salva sozinho. Os de borda tracejada ainda não chegaram ao Pokémon GO.</p><div id="dxof"></div><div id="dxpush"></div><div class="dxacts" id="dxacts"></div><div class="dxg" id="dxgrid"></div>`;
    $('dxq').oninput = e => { dq = e.target.value; dgrid() };
    $('dxg').onchange = e => { dg = +e.target.value; dgrid() };
    $('dxs').onchange = e => { dshow = e.target.value; dgrid() };
    dgrid(); dof(); selo(); avisoBox();
  }
  function dcount() {
    queueMicrotask(() => { dof(); selo() });
    const u = DX[dm], c = f => { const l = base(dm).filter(r => existe(dm, r) && f(r)); return [l.filter(r => tem(u, r[0])).length, l.length] };
    const [feitos, total] = conta(dm), md = MOD.find(m => m[0] === dm)[1], fim = total > 0 && feitos === total;
    root.querySelectorAll('[data-t=dmod]').forEach(b => { const [a, z] = conta(b.dataset.k); b.classList.toggle('ok', z > 0 && a === z) });
    const bar = root.querySelector('.dxbar'); if (bar) bar.classList.toggle('dxok', fim);
    const parabens = fim ? `<p class="dxfim">🏆 Living Dex ${md} completa! Você pegou todos os ${total}.</p>` : '';
    $('dxpb').style.width = (total ? feitos / total * 100 : 0).toFixed(1) + '%';
    const NOMEC = { r: 'regionais e variações', f: 'fantasias', d: 'Dinamax', x: 'Gigantamax', e: 'Dinamax brilhantes', y: 'Gigantamax brilhantes' };
    if (NOMEC[dm]) { $('dxcnt').innerHTML = parabens + `<b>${feitos}</b> de ${total} ${NOMEC[dm]}`; return }
    const esp = new Map(); for (const r of base(dm)) if (existe(dm, r) && (typeof r[1] === 'number' && r[1] <= 1025 || r[5] === 'r')) esp.set(r[3], esp.get(r[3]) || !!tem(u, r[0]));
    const oks = [...esp.values()].filter(Boolean).length, ns = esp.size, [okr, nr] = c(r => r[1] > 1025), [okf, nf] = c(r => typeof r[1] === 'string' && !r[5]), [oka, na] = c(r => r[5] === 'a'), [okv, nv] = c(r => r[5] === 'r'), sp = { length: ns };
    $('dxcnt').innerHTML = parabens + `<b>${oks}</b> de ${ns} espécies${nr ? ` · ${okr} de ${nr} formas regionais` : ''}${nf ? ` · ${okf} de ${nf} fêmeas` : ''}${na ? ` · ${oka} de ${na} formas especiais` : ''}${nv ? ` · ${okv} de ${nv} variações` : ''}`;
  }
  /* busca: "Pikachu", "#25", ou vários separados por vírgula: "1, 4, 7, mewtwo, 152-160".
     Um número sozinho traz a espécie e os regionais; numa lista, só a espécie. */
  function dbusca(s) {
    const p = s.split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    if (!p.length) return null;
    const lista = p.length > 1 || /\d\s*-\s*#?\d/.test(s);
    const fs = p.map(t => {
      const f = /^#?(\d{1,4})\s*-\s*#?(\d{1,4})$/.exec(t); if (f) { const a = Math.min(+f[1], +f[2]), b = Math.max(+f[1], +f[2]); return r => ('cdxey'.includes(r[5] || '-') || (typeof r[1] === 'number' ? r[1] <= 1025 : r[5] === 'r')) && r[3] >= a && r[3] <= b }
      const n = num(t); if (n) return lista ? r => r[1] === n || 'rcdxey'.includes(r[5] || '-') && r[3] === n : r => r[3] === n;
      const w = norm(t); return r => norm(r[2]).includes(w);
    });
    return r => fs.some(f => f(r));
  }
  let dvis = [];
  function dgrid() {
    const u = DX[dm], bq = dbusca(dq), sh = 'sbey'.includes(dm), g = GEN[dg - 1];
    $('dxsub').innerHTML = 'dx'.includes(ABA(dm)) ? `<button type="button" class="dxesp dxbri" data-t="dshiny" aria-pressed="${'ey'.includes(dm)}">✨ Brilhantes</button>` : '';
    const l = dvis = linhas().filter(r => (!g || r[3] >= g[0] && r[3] <= g[1]) && (!bq || bq(r)) && (dshow === 'todos' || (dshow === 'tem') === !!tem(u, r[0])));
    const falta = l.filter(r => !tem(u, r[0])).length, md = MOD.find(m => m[0] === dm)[1];
    $('dxacts').innerHTML = (bq || g) && l.length ? `<button type="button" class="wa" data-t="dxall" data-v="1"${falta ? '' : ' disabled'}>Marcar ${falta === l.length ? 'os' : 'os que faltam dos'} ${l.length} em ${md}</button>${l.length - falta ? `<button type="button" class="cp" data-t="dxall" data-v="0">Desmarcar ${l.length - falta}</button>` : ''}` : '';
    $('dxgrid').dataset.mod = dm;
    $('dxgrid').innerHTML = l.map(r => `<button type="button" class="dx${tem(u, r[0]) ? ' on' : ''}${r[4] === 0 ? ' nr' : ''}" data-t="dx" data-b="${r[0]}" aria-pressed="${!!tem(u, r[0])}"${r[4] === 0 ? ' title="Ainda não chegou ao Pokémon GO"' : ''}><img src="${spr(['d', 'e'].includes(r[5]) ? [r[6], sh ? 1 : 0] : [r[1], sh ? 1 : 0])}" alt="" loading="lazy"><small>#${r[3]}</small><span>${esc(r[2])}</span></button>`).join('') || '<p class="agn">Nenhum Pokémon aqui.</p>';
    dcount();
  }
  async function dsalva() {
    clearTimeout(dtimer); if (!dsujo || !DX) return; dsujo = false;
    const st = $('dxst'); if (st) st.textContent = 'Salvando…';
    try { await store.dexSave(Object.fromEntries(MOD.map(([k]) => [k, b64(DX[k])]))); if ($('dxst')) $('dxst').textContent = 'Salvo ✓' }
    catch (e) { dsujo = true; if ($('dxst')) $('dxst').textContent = e.code === 'permission-denied' ? 'Sem acesso: entre de novo com seu PIN' : 'Não salvou. Tentando de novo…'; if (e.code !== 'permission-denied') dtimer = setTimeout(dsalva, 5000) }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) dsalva() });

  function page() {
    if (view === 'dex') return dexPage();
    $('trocas').innerHTML = `${vbar()}<div class="lh"><h2>Trocas</h2><button class="agd" data-t="edit">${mine ? 'Editar minha lista' : 'Criar minha lista'}</button></div>${mine ? '' : '<button class="link" data-t="rec">Já tenho cadastro em outro aparelho</button>'}
    <div id="tform"></div>
    <label class="tsl" for="tq">Buscar Pokémon ou treinador</label><input id="tq" type="search" placeholder="Ex.: Lapras" value="${esc(q)}"><div id="twall" aria-live="polite"></div>`;
    $('tq').oninput = e => { q = e.target.value; wall() };
    wall();
  }
  function wall() {
    const w = norm(q.trim()), n = num(q), hit = x => n ? DEX.get(x[0]) === n : w && norm(label(x)).includes(w);
    const rows = all.map(p => {
      const me = mine && p.uid === mine.uid;
      const give = mine && !me ? p.have.filter(x => mine.want.some(y => fits(y, x))) : [], take = mine && !me ? p.want.filter(x => mine.have.some(y => fits(x, y))) : [];
      const dx = me ? [] : pfalta(p);
      return { p, me, give, take, dx, n: (me ? 9 : give.length && take.length ? 3 : give.length ? 2 : take.length ? 1 : 0) + (dx.length ? .5 : 0) };
    }).filter(({ p }) => !w || !n && norm(p.nick).includes(w) || [...p.have, ...p.want].some(hit)).sort((a, b) => b.n - a.n);
    const names = l => l.map(x => esc(label(x))).join(', ');
    const list = (t, l, hits) => `<h4>${t}</h4>${l.length ? `<ul class="tl">${l.map(x => chip(x, 0, hits.includes(x) || hit(x))).join('')}</ul>` : '<p class="agn">Nada na lista.</p>'}`;
    $('twall').innerHTML = rows.map(({ p, me, give, take, dx }) => `<article class="tc${me ? ' me' : ''}">
      <header><div><h3>${esc(p.nick)}${me ? ' <small>(você)</small>' : ''}</h3><p>${p.code.replace(/(\d{4})(?=\d)/g, '$1 ')}</p></div><button class="cp" data-t="copy" data-code="${p.code}">Copiar código</button></header>
      ${give.length && take.length ? `<p class="note">Combina com você! Tem ${names(give)} e procura ${names(take)}.</p>` : give.length ? `<p class="note">Tem o que você procura: ${names(give)}.</p>` : take.length ? `<p class="note">Procura o que você tem: ${names(take)}.</p>` : ''}${dx.length ? `<p class="note dexn">Tem para a sua Living Dex: ${names(dx)}.</p>` : ''}
      <div class="t2"><div>${list('Tem para trocar', p.have, give)}</div><div>${list('Procura', p.want, take)}</div></div></article>`).join('')
      || `<p class="note">${w ? 'Ninguém tem nem procura isso ainda.' : 'Ninguém se cadastrou ainda. Crie a primeira lista!'}</p>`;
  }
  function form() {
    const side = (k, t) => `<fieldset><legend>${t}</legend><input type="search" data-add="${k}" placeholder="Nome ou número (ex.: #151)" aria-label="${t}: buscar Pokémon por nome ou número" autocomplete="off"><div class="sug" id="s-${k}"></div><ul class="tl ed" id="l-${k}"></ul><div class="fp" id="fp-${k}"></div></fieldset>`;
    $('tform').innerHTML = `<form class="tf wide" data-f="save"><div class="t2"><p><label for="tn">Seu nick no jogo</label><input id="tn" maxlength="20" required value="${esc(draft.nick)}"></p><p><label for="tk">Código de treinador</label><input id="tk" inputmode="numeric" maxlength="16" placeholder="0000 0000 0000" required ${mine ? 'readonly' : ''} value="${draft.code.replace(/(\d{4})(?=\d)/g, '$1 ')}"></p></div>${mine ? '' : `<p style="margin-top:14px"><label for="tpin">Crie um PIN de 4 a 8 números</label><input id="tpin" inputmode="numeric" maxlength="8" autocomplete="off" required></p><p class="agn">Guarde o PIN. Com ele você edita sua lista em outro aparelho. Não use o do banco nem o do celular.</p>`}
    <div class="t2">${side('have', 'Tenho para trocar')}${side('want', 'Estou procurando')}</div><p class="agn">Busque pelo nome, pelo traje (Pikachu chapéu, Eevee flores) ou pelo número da Pokédex (#150 traz o Mewtwo; #52 traz o Meowth e os regionais). Toque na estrela para marcar Brilhante e no 📍 para marcar o fundo de localidade ou de evento. Míticos ficam de fora porque quase nenhum pode ser trocado no jogo.</p><p class="err" id="terr" role="alert"></p>
    <div class="act"><button class="wa">Salvar</button><button type="button" class="cp" data-t="cancel">Cancelar</button></div>${mine ? '<button type="button" class="link" data-t="remove">Apagar meu cadastro</button>' : ''}</form>`;
    chips();
  }
  function recover() {
    $('tform').innerHTML = `<form class="tf" data-f="rec"><label for="rk">Código de treinador</label><input id="rk" inputmode="numeric" maxlength="16" required><label for="rp" style="margin-top:12px">Seu PIN</label><input id="rp" inputmode="numeric" maxlength="8" autocomplete="off" required><p class="err" id="terr" role="alert"></p><div class="act"><button class="wa">Recuperar</button><button type="button" class="cp" data-t="cancel">Cancelar</button></div><p class="agn">Esqueceu o PIN? Peça no grupo para apagarem o cadastro antigo.</p></form>`;
    $('rk').focus();
  }
  const chips = () => { pick = null; ['have', 'want'].forEach(k => { $('l-' + k).innerHTML = draft[k].map(x => chip(x, 1)).join(''); $('fp-' + k).innerHTML = '' }) };
  function suggest(k, v) {
    const w = norm(v.trim()), n = num(v);
    $('s-' + k).innerHTML = !n && w.length < 2 ? '' : (n ? PK.filter(([, i]) => DEX.get(i) === n).sort((a, b) => (a[1] > 1025) - (b[1] > 1025) || !!a[2] - !!b[2])
      : PK.filter(([m]) => { m = norm(m); return w.split(/\s+/).every(y => m.includes(y)) }).sort((a, b) => norm(b[0]).startsWith(w) - norm(a[0]).startsWith(w) || !!a[2] - !!b[2])).slice(0, 120)
      .map(([m, i]) => `<button type="button" data-t="add" data-k="${k}" data-i="${i}"><img src="${spr([i, 0])}" alt="" loading="lazy"><span>${esc(m)}<small>#${DEX.get(i)}</small></span></button>`).join('') || `<p class="agn">${n ? 'Nenhum Pokémon trocável com esse número.' : 'Não achei. Confira o nome.'}</p>`;
  }
  /* escolher o fundo de um Pokémon já na lista */
  let pick = null;
  function fundos(v = '') {
    const { side, k } = pick, w = norm(v.trim()), x = draft[side].find(y => key(y) === k); if (!x) return;
    const opt = (f, t, img) => `<button type="button" data-t="setbg" data-f="${f}"${String(x[2]) === String(f) ? ' aria-pressed="true"' : ''}>${img}<span>${esc(t)}</span></button>`;
    /* f[4]: números da Pokédex que podem ter o fundo; 0 = sem lista. Fundo de evento com lista é rígido;
       o de localidade mostra primeiro os confirmados e deixa os outros embaixo, para não bloquear ninguém. */
    const d = DEX.get(x[0]), ok = f => f[4] && f[4].includes(d), sp = esc(NAME.get(d) || NAME.get(x[0]));
    const grp = (fl, t) => { const l = [...FUN.values()].filter(f => fl(f) && (!w || norm(f[1]).includes(w))); return l.length ? `<h5>${t}</h5>` + l.map(f => opt(f[0], f[1], `<img src="img/f/${f[0]}.jpg" alt="" loading="lazy" class="fi">`)).join('') : '' };
    const all = grp(f => f[2] === 1 && ok(f), 'Fundos de evento de ' + sp) + grp(f => f[2] === 0 && ok(f), 'Fundos de localidade confirmados para ' + sp)
      + grp(f => f[2] === 1 && !f[4], 'Fundos de evento sem lista confirmada') + grp(f => f[2] === 0 && !ok(f), 'Outros fundos de localidade (não confirmados para ' + sp + ')');
    $('fp-' + side).innerHTML = `<div class="fh"><b>Fundo de ${esc(NAME.get(x[0]))}${x[1] ? ' Brilhante' : ''}</b><button type="button" class="link" data-t="bgclose">Fechar</button></div><input type="search" data-fq="1" placeholder="Busque o local ou evento (ex.: Tóquio, GO Fest)" aria-label="Buscar fundo" autocomplete="off" value="${esc(v)}">
      <div class="sug fl">${w ? '' : opt('n', 'Sem fundo', '<span class="fi none"></span>') + (side === 'want' ? opt('0', 'Qualquer fundo (de localidade ou de evento)', '<span class="fi any"></span>') : '')}${all || '<p class="agn">Não achei esse fundo para esse Pokémon.</p>'}</div>`;
  }
  async function draw(v) {
    if (v && v !== view) { dsalva(); view = v; draft = null; if (store.ready() && $('trocas').querySelector('.tmodo')) return page() }
    if (!store.ready()) return gate();
    if (!$('twall')) $('trocas').innerHTML = '<h2>Trocas</h2><p>Carregando as listas...</p>';
    if ($('tform') && $('tform').innerHTML) return;
    try { await load(); page() } catch (e) {
      if (e.code === 'permission-denied') { store.leave(); gate('A senha do grupo mudou. Digite a nova.') }
      else $('trocas').innerHTML = '<h2>Trocas</h2><p class="note">Não deu para carregar. Confira sua internet e tente de novo.</p><button class="link" data-t="retry">Tentar de novo</button>';
    }
  }

  const root = $('trocas');
  root.addEventListener('input', e => {
    if (e.target.dataset.add) suggest(e.target.dataset.add, e.target.value);
    if (e.target.dataset.fq && pick) { const v = e.target.value; fundos(v); const i = $('fp-' + pick.side).querySelector('[data-fq]'); i.focus(); i.setSelectionRange(v.length, v.length) }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.fq) e.preventDefault(); if (e.key === 'Enter' && e.target.dataset.add) { e.preventDefault(); const b = $('s-' + e.target.dataset.add).querySelector('button'); if (b) b.click() } });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target.dataset.f, b = e.target.querySelector('button.agd,button.wa'); if (b.disabled) return;
    if (f === 'gate') {
      b.disabled = true; b.textContent = 'Entrando...';
      try { if (await store.enter($('tp').value)) draw(); else gate('Senha errada. Confira no grupo.') } catch (x) { gate('Não deu para conectar. Tente de novo.') }
      return;
    }
    if (f === 'perfil') {
      const c = $('dk').value.replace(/\D/g, ''), p = $('dp').value.trim();
      if (c.length !== 12) { $('terr').textContent = 'O código de treinador tem 12 números.'; return }
      if (!/^\d{4,8}$/.test(p)) { $('terr').textContent = 'O PIN tem de 4 a 8 números.'; return }
      b.disabled = true;
      try { await store.perfil(c, p); DX = null; await load(); dexPage() }
      catch (x) { b.disabled = false; $('terr').textContent = x.code === 'muitas' ? MUITAS : x.code === 'permission-denied' ? 'Esse código já tem cadastro com outro PIN.' : 'Não deu para entrar. Tente de novo.' }
      return;
    }
    if (f === 'rec') {
      b.disabled = true;
      try { await store.recover($('rk').value.replace(/\D/g, ''), $('rp').value.trim()); DX = null; $('tform').innerHTML = ''; await load(); page() }
      catch (x) { b.disabled = false; $('terr').textContent = x.code === 'muitas' ? MUITAS : 'Código ou PIN não confere.' }
      return;
    }
    const pin = $('tpin') ? $('tpin').value.trim() : '';
    draft.nick = $('tn').value.trim(); draft.code = $('tk').value.replace(/\D/g, '');
    const bad = !draft.nick ? 'Coloque seu nick.' : draft.code.length !== 12 ? 'O código de treinador tem 12 números.' : $('tpin') && !/^\d{4,8}$/.test(pin) ? 'O PIN tem de 4 a 8 números.' : !draft.have.length && !draft.want.length ? 'Coloque pelo menos um Pokémon.' : '';
    if (bad) { $('terr').textContent = bad; return }
    b.disabled = true;
    try { await store.save(draft, pin); draft = null; $('tform').innerHTML = ''; await load(); page() }
    catch (x) { b.disabled = false; $('terr').textContent = x.code !== 'permission-denied' ? 'Não deu para salvar. Tente de novo.' : mine ? 'Este aparelho perdeu o acesso à lista. Recarregue a página e recupere com seu PIN.' : 'Esse código já tem cadastro. Cancele e use "Já tenho cadastro".'; if (mine && x.code === 'permission-denied') store.forget() }
  });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const { t, k, i, code } = b.dataset;
    if (t === 'push') pushOn(b);
    else if (t === 'dxfecha') { fx = ofertas().map(osig); try { localStorage.setItem('dex-fecha', JSON.stringify(fx)) } catch (x) { } dof(); selo() }
    else if (t === 'pushx') { try { localStorage.setItem('dex-pushx', '1') } catch (x) { } avisoBox() }
    else if (t === 'leitor') {
      /* leitor de prints (leitor.js): devolve as marcações [modalidade, bit] já revisadas pela pessoa */
      if (window.Leitor && DX) window.Leitor.abre({ PD, spr, marca: l => { let n = 0; for (const [m, x] of l) if (DX[m] && !tem(DX[m], x)) { DX[m][x >> 3] |= 1 << (x & 7); n++ } if (n) { dgrid(); dsujo = true; dsalva() } return n } });
    }
    else if (t === 'desp') { desp = !desp; try { localStorage.setItem('dex-esp', desp ? '1' : '0') } catch (x) { } b.setAttribute('aria-pressed', desp); dgrid() }
    else if (t === 'dmod') { dm = 'ey'.includes(dm) && 'dx'.includes(k) ? BRI[k] : k; root.querySelectorAll('[data-t=dmod]').forEach(x => x.setAttribute('aria-selected', x === b)); dgrid() }
    else if (t === 'dshiny') { dm = BRI[dm] || dm; dgrid() }
    else if (t === 'dxall') {
      const v = b.dataset.v === '1', u = DX[dm], l = dvis.filter(r => !!tem(u, r[0]) !== v);
      if (l.length > 30 && !confirm((v ? 'Marcar ' : 'Desmarcar ') + l.length + ' Pokémon?')) return;
      l.forEach(r => { if (v) u[r[0] >> 3] |= 1 << (r[0] & 7); else u[r[0] >> 3] &= ~(1 << (r[0] & 7)) });
      dgrid(); dsujo = true; clearTimeout(dtimer); dtimer = setTimeout(dsalva, 800); $('dxst').textContent = '…';
    }
    else if (t === 'dx') {
      const n = +b.dataset.b, u = DX[dm]; u[n >> 3] ^= 1 << (n & 7); const on = !!tem(u, n);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); dcount();
      if (dshow !== 'todos') b.remove();
      dsujo = true; clearTimeout(dtimer); dtimer = setTimeout(dsalva, 1500); $('dxst').textContent = '…';
    }
    else if (t === 'edit') { draft = JSON.parse(JSON.stringify(mine || { nick: '', code: '', have: [], want: [] })); delete draft.uid; form(); $('tn').focus() }
    else if (t === 'rec') recover();
    else if (t === 'retry') draw();
    else if (t === 'cancel') { draft = null; $('tform').innerHTML = '' }
    else if (t === 'add') {
      const l = draft[k], x = [+i, 0, null], inp = root.querySelector(`[data-add=${k}]`);
      if (l.length >= MAX) $('terr').textContent = `O limite é de ${MAX} Pokémon por lista.`; else if (!l.some(y => key(y) === key(x))) l.push(x);
      inp.value = ''; suggest(k, ''); chips(); inp.focus();
    }
    else if (t === 'del' || t === 'shiny') {
      const side = b.closest('ul').id.slice(2), l = draft[side], n = l.findIndex(x => key(x) === k);
      if (t === 'del') l.splice(n, 1); else { const x = [l[n][0], l[n][1] ? 0 : 1, l[n][2]]; if (!l.some(y => key(y) === key(x))) l[n] = x }
      chips();
    }
    else if (t === 'bg') {
      const side = b.closest('ul').id.slice(2), open = pick && pick.side === side && pick.k === k;
      ['have', 'want'].forEach(s => $('fp-' + s).innerHTML = ''); pick = null;
      if (!open) { pick = { side, k }; fundos(); $('fp-' + side).scrollIntoView({ block: 'nearest' }) }
    }
    else if (t === 'bgclose') { $('fp-' + pick.side).innerHTML = ''; pick = null }
    else if (t === 'setbg' && pick) {
      const l = draft[pick.side], n = l.findIndex(y => key(y) === pick.k), f = b.dataset.f, x = [l[n][0], l[n][1], f === 'n' ? null : +f];
      if (!l.some((y, j) => j !== n && key(y) === key(x))) l[n] = x;
      $('fp-' + pick.side).innerHTML = ''; pick = null; chips();
    }
    else if (t === 'copy') { try { await navigator.clipboard.writeText(code); b.textContent = 'Copiado!' } catch (x) { b.textContent = 'Não deu' } setTimeout(() => b.textContent = 'Copiar código', 1800) }
    else if (t === 'remove' && confirm('Apagar seu cadastro das Trocas?')) { try { await store.remove(); DX = null; draft = null; $('tform').innerHTML = ''; await load(); page() } catch (x) { $('terr').textContent = 'Não deu para apagar. Tente de novo.' } }
  });
  /* ao abrir o site, já confere se tem troca para a dex (para o aviso no botão Living Dex) */
  if (store.ready() && store.me) setTimeout(() => load().catch(() => { }), 1200);
  return { draw };
})();
