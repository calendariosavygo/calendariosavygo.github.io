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
  const spr = ([i, s]) => { const p = PIC.get(i); if (p && p[2].startsWith('img/')) return p[2] + (s && p[3] ? 's' : '') + '.png'; const b = s && (!p || p[3]) ? 's' : ''; return GOI.has(String(i)) ? `img/go/${i}${b}.webp` : `img/t/${i}${b}.png` };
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
  /* DSV: último conteúdo da dex lido ou gravado (null = não sabe; lê antes de gravar) */
  let DSV = null;
  const store = (() => {
    const V = 'https://www.gstatic.com/firebasejs/12.0.0/';
    const CFG = { apiKey: 'AIzaSyDhVx6WtT-M--oFC86Qlouqr7p-BozvjSM', authDomain: 'calendariosavygo.firebaseapp.com', projectId: 'calendariosavygo', appId: '1:671764548792:web:4668e32ef277ab8551384d' };
    const get = k => { try { return localStorage.getItem('trocas-' + k) || '' } catch (e) { return '' } };
    const set = (k, v) => { try { v ? localStorage.setItem('trocas-' + k, v) : localStorage.removeItem('trocas-' + k) } catch (e) { } };
    let g = get('grupo'), fs, db, uid, on, APP;
    /* só funciona no endereço oficial (cópias em outro site não conversam com o nosso Firebase) */
    const OK = ['calendariosavygo.github.io', 'localhost', '127.0.0.1'].includes(location.hostname);
    const open = () => on = on || (async () => {
      if (!OK) throw new Error('Esta cópia não é o Calendário SavyGO oficial: https://calendariosavygo.github.io/');
      const [a, b, c] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(V + 'firebase-' + x + '.js')));
      const app = APP = a.initializeApp(CFG);
      /* App Check (Fraud Defense / reCAPTCHA Enterprise): o Firebase só atende pedidos vindos do site oficial */
      try { const k = await import(V + 'firebase-app-check.js'); k.initializeAppCheck(app, { provider: new k.ReCaptchaEnterpriseProvider('6LenxEsuAAAAABhP8cQtJsP2Oz_UvaLLnm2zKbGB'), isTokenAutoRefreshEnabled: true }) } catch (e) { }
      const auth = b.getAuth(app);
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
      forget: () => { set('eu', ''); DSV = null },
      leave: () => { g = ''; set('grupo', '') },
      recover: async (code, pin) => { await open(); await own(code, pin); set('eu', code); DSV = null },
      save: async (p, pin) => {
        await open(); if (pin) await own(p.code, pin);
        await fs.setDoc(ref('trocas', p.code), { nick: p.nick, have: p.have.map(key), want: p.want.map(key), ...(p.bd ? { bd: p.bd, bx: p.bx || '' } : {}), ...(p.rk ? { rk: true } : {}), ...(p.tr ? { tr: p.tr } : {}), ...(p.av || DXE.av ? { av: p.av || DXE.av } : {}), at: fs.serverTimestamp() });
        set('eu', p.code); DSV = null;
      },
      remove: async () => { await open(); const c = get('eu'); DSV = null; await fs.deleteDoc(ref('trocas', c)); await fs.deleteDoc(ref('dex', c)); await fs.deleteDoc(ref('donos', c)); set('eu', '') },
      /* Living Dex: grupos/{g}/dex/{código} = { m: { modalidade: bits em base64url }, at }; só o dono lê e grava */
      perfil: async (code, pin) => { await open(); await own(code, pin); set('eu', code); DSV = null },
      dexGet: async () => { await open(); const s = await fs.getDoc(ref('dex', get('eu'))), m = s.exists() ? s.data().m || {} : {}; DSV = { ...m }; return m },
      badges: async o => { await open(); await fs.setDoc(ref('trocas', get('eu')), { ...o, at: fs.serverTimestamp() }, { merge: true }) },
      meGet: async () => { await open(); const s = await fs.getDoc(ref('trocas', get('eu'))); return s.exists() ? s.data() : null },
      /* as regras só aceitam uns 20 campos mudando por gravação: compara com o último salvo (DSV) e grava em partes de até 10 campos.
         Se outro aparelho mudou a dex no meio, a gravação é recusada: relê o documento e tenta de novo uma vez */
      dexSave: async m => {
        await open(); const r = ref('dex', get('eu'));
        const grava = async () => {
          if (!DSV) { const s = await fs.getDoc(r); DSV = s.exists() ? { ...(s.data().m || {}) } : {} }
          const ks = [...new Set([...Object.keys(m), ...Object.keys(DSV)])].filter(k => m[k] !== DSV[k]);
          for (let i = 0; i === 0 || i < ks.length; i += 10) { const p = { ...DSV }; for (const k of ks.slice(i, i + 10)) { if (k in m) p[k] = m[k]; else delete p[k] } await fs.setDoc(r, { m: p, at: fs.serverTimestamp() }); DSV = p }
        };
        try { await grava() } catch (e) { if (e.code !== 'permission-denied') throw e; DSV = null; await grava() }
      },
      /* avisos no celular: o token do aparelho fica em push/{código}; só o robô (GitHub Actions) lê */
      pushSave: async tk => { await open(); await fs.setDoc(ref('push', get('eu')), { t: fs.arrayUnion(tk), at: fs.serverTimestamp() }, { merge: true }) },
      app: async () => { await open(); return APP }
    };
  })();

  let all = [], mine = null, draft = null, q = '';
  const clean = p => ({
    uid: p.uid, nick: String(p.nick || '').slice(0, 20), av: /^t\d\d[vmi-](\d\d)?$/.test(p.av || '') ? p.av : '', bd: String(p.bd || '').replace(/[^a-z0-9,]/g, '').slice(0, 160), bx: String(p.bx || '').replace(/[^a-z0-9]/g, '').slice(0, 12), rk: p.rk === true, tr: Math.max(0, Math.min(99, p.tr | 0)), code: String(p.code || '').replace(/\D/g, '').slice(0, 12),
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
  const PDR = PD.filter(r => r[5] === 'r' || r[1] === r[3] && PR.has(r[3]) && !PRV.has(r[3])), PDM = PD.filter(r => !'rcdxeytu'.includes(r[5] || '-'));
  /* aba Fantasias: Pokémon com traje, clones e Mewtwo de Armadura (linhas com "c"; imagem e nome vêm do cadastro das Trocas) */
  const PDC = PD.filter(r => r[5] === 'c');
  /* abas Dinamax e Gigantamax (categorias da Pokédex do GO): linhas "d" (7º campo = imagem da forma normal) e "x" (imagem própria) */
  const PDD = PD.filter(r => r[5] === 'd'), PDX = PD.filter(r => r[5] === 'x');
  /* brilhantes de Dinamax ("e") e Gigantamax ("y"): o botão Brilhantes dentro dessas abas troca d<->e e x<->y */
  const PDE = PD.filter(r => r[5] === 'e'), PDY = PD.filter(r => r[5] === 'y'), ABA = m => ({ e: 'd', y: 'x', u: 't' })[m] || m, BRI = { d: 'e', e: 'd', x: 'y', y: 'x', t: 'u', u: 't' };
  /* Megas e Primitivos (linhas "t"; brilhantes "u", mesmo id): campo t e u no Firebase */
  const PDT = PD.filter(r => r[5] === 't'), PDU = PD.filter(r => r[5] === 'u');
  /* Todas as modalidades, menos Sombroso e Purificado, mostram as variações (padrões de Vivillon, cores de Flabébé, cortes de Furfrou...) no lugar da linha única */
  const VM = new Set(['n', 's', 'h', 'b', 'z', 'k', 'g', 'q', 'l', 'sl', 'sg', 'sq']), PDV = PDM.flatMap(r => r[1] === r[3] && PRV.has(r[3]) ? PD.filter(v => v[5] === 'r' && v[3] === r[3]) : [r]);
  /* Só as 1025 espécies: sem fêmeas, formas e variações (escolha guardada no aparelho) */
  const PESP = PDM.filter(r => typeof r[1] === 'number' && r[1] <= 1025);
  let desp = false; try { desp = localStorage.getItem('dex-esp') === '1' } catch (e) { }
  /* combinações (2026-12-20): Normal, Sombroso, Purificado e Sortudo juntam Brilhante + 100% ou 0% + XXL ou XXS. Campos que já existiam mantêm o nome; os novos são tipo + s + h/z + g/q (ex.: "ozq" = Sombroso 0% XXS). 0% não existe em Purificado (purificar soma 2 em cada atributo) nem em Sortudo (mínimo 12). CB = campo novo -> campo de origem (lista e disponíveis) */
  const CBX = { n: 'n', ns: 's', nsh: 'b', nsz: 'k', nh: 'h', nz: 'z', ng: 'g', nq: 'q', nsg: 'sg', nsq: 'sq', o: 'o', os: 'v', p: 'p', ps: 'w', l: 'l', ls: 'sl' }, CBT = {}, CB = {}, CBC = {}, CBL = [];
  for (const ti of 'nopl') for (const sh of ['', 's']) for (const iv of ['', 'h', 'z']) for (const tm of ['', 'g', 'q']) {
    if (iv === 'z' && 'pl'.includes(ti)) continue;
    const k = ti + sh + iv + tm, nm = CBX[k] || k; CBT[k] = nm; if (CBX[k]) continue;
    CB[nm] = CBX[ti + sh]; CBC[nm] = ti === 'n' ? CBX['n' + sh + iv] || CBX['n' + sh] : ti;
    CBL.push([nm, [{ n: 'Normal', o: 'Sombroso', p: 'Purificado', l: 'Sortudo' }[ti], sh && 'brilhante', iv === 'h' ? '100%' : iv === 'z' ? '0%' : '', tm === 'g' ? 'XXL' : tm === 'q' ? 'XXS' : ''].filter(Boolean).join(' ')]);
  }
  const base = (m, e = desp) => CB[m] ? base(CB[m], e) : m === 'f' || m === 'sf' ? PDC : m === 'd' ? PDD : m === 'x' ? PDX : m === 'e' ? PDE : m === 'y' ? PDY : m === 't' ? PDT : m === 'u' ? PDU : m === 'r' || m === 'sr' ? (e ? PESP.filter(r => PR.has(r[3])) : PDR) : e ? PESP : VM.has(m) ? PDV : PDM;
  const linhas = () => base(dm).filter(r => existe(dm, r) || dm === 'n' && r[4] === 0);
  const MOD = [['n', 'Normal'], ['s', 'Brilhante'], ['b', 'Brilhante 100%'], ['h', '100%'], ['z', '0%'], ['k', 'Brilhante 0%'], ['o', 'Sombroso'], ['p', 'Purificado'], ['l', 'Sortudo'], ['f', 'Fantasias'], ['g', 'XXL'], ['q', 'XXS'], ['d', 'Dinamax'], ['x', 'Gigantamax'], ['r', 'Regionais'], ['e', 'Dinamax brilhante'], ['y', 'Gigantamax brilhante'], ['t', 'Megas'], ['u', 'Megas brilhantes'], ['v', 'Sombroso brilhante'], ['w', 'Purificado brilhante'], ['sl', 'Sortudo brilhante'], ['sr', 'Regionais brilhantes'], ['sf', 'Fantasias brilhantes'], ['sg', 'XXL brilhante'], ['sq', 'XXS brilhante'], ...CBL];
  /* brilhantes das coleções (2026-12-19). No salvamento só vão os campos com marcação (gravação substitui o documento inteiro); SHM = campos que mostram a imagem brilhante */
  const MNOVOS = new Set(['v', 'w', 'sl', 'sr', 'sf', 'sg', 'sq']), SHM = new Set(['s', 'b', 'e', 'y', 'k', 'u', ...MNOVOS]);
  for (const [k, p] of Object.entries(CB)) if (SHM.has(p)) SHM.add(k);
  const GEN = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb = s => { const u = new Uint8Array(Math.ceil(NB / 8)); try { const r = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); for (let i = 0; i < r.length && i < u.length; i++) u[i] = r.charCodeAt(i) } catch (e) { } return u };
  const tem = (u, b) => u[b >> 3] >> (b & 7) & 1;
  /* cada modalidade tem o seu campo no Firebase. Antes, Fantasias, Dinamax e Gigantamax ficavam no campo da Normal (bits próprios):
     ao carregar, essas marcações antigas passam para o campo certo; ao salvar, saem da Normal */
  const NOVAS = 'fdxey', BNOVA = PD.filter(r => 'cdxey'.includes(r[5] || '-')).map(r => r[0]);
  const dxload = m => { DXE = { c: m.c, av: m.av, ...Object.fromEntries([...FK.n, ...FK.s].map(k => [k, m[k]])) }; COLS = null; cview = null; const d = Object.fromEntries(MOD.map(([k]) => [k, unb(m[k])])); for (const k of NOVAS) for (const b of BNOVA) if (tem(d.n, b)) d[k][b >> 3] |= 1 << (b & 7); for (const k of NOVAS) for (const r of base(k)) d.n[r[0] >> 3] &= ~(1 << (r[0] & 7)); for (const b of BNOVA) d.n[b >> 3] &= ~(1 << (b & 7)); return d };
  /* o que existe em cada modalidade no GO (window.PKA, gerado por disponiveis.js). Só isso entra na conta,
     para a dex poder ser completada. Na Normal, os que ainda não chegaram aparecem tracejados, fora da conta. */
  const PKA = window.PKA || {}, DK = { n: 'n', h: 'n', z: 'n', g: 'n', q: 'n', s: 's', b: 's', k: 's', o: 'o', p: 'o', l: 'l', v: 'v', w: 'v', sf: 'c' };
  const DISP = Object.fromEntries(Object.entries(DK).map(([m, k]) => [m, PKA[k] ? unb(PKA[k]) : null]));
  /* Sortudo brilhante = brilhante e sortudo; XXL/XXS brilhante = brilhante; Regionais brilhantes: variação sem código de forma segue a espécie */
  const existe = (m, r) => CB[m] ? existe(CB[m], r) : m === 'sl' ? existe('s', r) && existe('l', r) : m === 'sg' || m === 'sq' ? existe('s', r) : m === 'sr' ? r[4] !== 0 && (r[5] === 'r' && !r[6] ? existe('s', PD.find(x => x[1] === r[3]) || r) : existe('s', r)) : r[5] === 'r' && r[4] === 0 ? false : m === 'r' || r[5] === 'r' && !r[6] || (DISP[m] ? !!tem(DISP[m], r[0]) : r[4] !== 0);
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
    el.innerHTML = o.length ? `<div class="dxtroca dxd"><button type="button" class="dxx" data-t="dxfecha" aria-label="Fechar aviso" title="Fechar">×</button><details><summary><span class="t"><b>🤝 Trocas que te servem</b><small>${o.length} ${o.length === 1 ? 'pessoa tem' : 'pessoas têm'} Pokémon que falta na sua dex</small></span></summary><ul>${o.map(({ p, l }) => `<li><span><b>${esc(p.nick)}</b> tem ${l.map(x => esc(label(x))).join(', ')}</span><button class="cp" data-t="copy" data-code="${p.code}">Copiar código</button></li>`).join('')}</ul></details></div>` : '';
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
      : localStorage.getItem('dex-pushx') ? '' : '<div class="dxtroca dxd"><button type="button" class="dxx" data-t="pushx" aria-label="Fechar aviso" title="Fechar">×</button><details><summary><span class="t"><b>🔔 Avisos no celular</b><small>Saiba quando aparecer troca para a sua dex</small></span></summary><p class="agn" style="margin:4px 0 8px">Quando alguém do grupo colocar para troca um Pokémon que falta na sua dex, chega uma notificação.</p><button type="button" class="wa" data-t="push">Ativar avisos</button></details></div>';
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
      try { const m = await Promise.race([store.dexGet(), new Promise((_, no) => setTimeout(() => no(new Error('tempo')), 9000))]); const pc = localStorage.getItem('dexp-' + store.me) && dcget(); if (pc) { DX = dxload(pc); dsujo = true; setTimeout(dsalva, 600) } else { DX = dxload(m); dcset(m) } OFL = false; bdsync() }
      catch (e) { const oc = e.code !== 'permission-denied' && dcget(); if (oc) { DX = dxload(oc); OFL = true } else { $('trocas').innerHTML = `${vbar()}<h2>Minha Living Dex</h2><p class="note">${e.code === 'permission-denied' ? 'Este aparelho perdeu o acesso ao seu perfil. Entre de novo com seu código e PIN.' : 'Não deu para carregar. Tente de novo.'}</p>`; if (e.code === 'permission-denied') store.forget(); return } }
    }
    if (!COLS) cini();
    if (!dold) return cview ? colView() : colList();
    $('trocas').innerHTML = `${vbar()}<button type="button" class="link" data-t="cnovo">← Voltar para as coleções</button><div class="lh"><h2>Minha Living Dex</h2><button type="button" class="dxesp" id="dxesp" data-t="desp" aria-pressed="${desp}" title="Mostra só uma de cada espécie, sem fêmeas, formas e variações">Só as 1025 espécies</button>${LEITOR ? '<button type="button" class="cp ltbtn" data-t="leitor">📷 Ler prints da bolsa</button>' : ''}<span class="dxst" id="dxst" aria-live="polite"></span></div>
      <div class="dxmod" role="tablist">${MOD.filter(([k]) => !'eyku'.includes(k) && !MNOVOS.has(k) && !CB[k]).map(([k, t]) => `<button role="tab" data-t="dmod" data-k="${k}" aria-selected="${k === ABA(dm)}">${t}</button>`).join('')}</div><div id="dxsub"></div>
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
      const f = /^#?(\d{1,4})\s*-\s*#?(\d{1,4})$/.exec(t); if (f) { const a = Math.min(+f[1], +f[2]), b = Math.max(+f[1], +f[2]); return r => ('cdxeytu'.includes(r[5] || '-') || (typeof r[1] === 'number' ? r[1] <= 1025 : r[5] === 'r')) && r[3] >= a && r[3] <= b }
      const n = num(t); if (n) return lista ? r => r[1] === n || 'rcdxeytu'.includes(r[5] || '-') && r[3] === n : r => r[3] === n;
      const w = norm(t); return r => norm(r[2]).includes(w);
    });
    return r => fs.some(f => f(r));
  }
  let dvis = [];
  function dgrid() {
    const u = DX[dm], bq = dbusca(dq), sh = 'sbeyku'.includes(dm), g = GEN[dg - 1];
    $('dxsub').innerHTML = 'dxt'.includes(ABA(dm)) ? `<button type="button" class="dxesp dxbri" data-t="dshiny" aria-pressed="${'ey'.includes(dm)}">✨ Brilhantes</button>` : '';
    const l = dvis = linhas().filter(r => (!g || r[3] >= g[0] && r[3] <= g[1]) && (!bq || bq(r)) && (dshow === 'todos' || (dshow === 'tem') === !!tem(u, r[0])));
    const falta = l.filter(r => !tem(u, r[0])).length, md = MOD.find(m => m[0] === dm)[1];
    $('dxacts').innerHTML = (bq || g) && l.length ? `<button type="button" class="wa" data-t="dxall" data-v="1"${falta ? '' : ' disabled'}>Marcar ${falta === l.length ? 'os' : 'os que faltam dos'} ${l.length} em ${md}</button>${l.length - falta ? `<button type="button" class="cp" data-t="dxall" data-v="0">Desmarcar ${l.length - falta}</button>` : ''}` : '';
    $('dxgrid').dataset.mod = dm;
    $('dxgrid').innerHTML = l.map(r => `<button type="button" class="dx${tem(u, r[0]) ? ' on' : ''}${r[4] === 0 ? ' nr' : ''}" data-t="dx" data-b="${r[0]}" aria-pressed="${!!tem(u, r[0])}"${r[4] === 0 ? ' title="Ainda não chegou ao Pokémon GO"' : ''}><img src="${spr(['d', 'e'].includes(r[5]) ? [r[6], sh ? 1 : 0] : [r[1], sh ? 1 : 0])}" alt="" loading="lazy"><small>#${r[3]}</small><span>${esc(r[2])}</span></button>`).join('') || '<p class="agn">Nenhum Pokémon aqui.</p>';
    dcount();
  }
  /* modo offline: cópia da dex no aparelho; dexp- = tem coisa marcada sem internet esperando subir */
  let OFL = false;
  const dcget = () => { try { return JSON.parse(localStorage.getItem('dexc-' + store.me) || 'null') } catch (e) { return null } };
  const dcset = m => { try { localStorage.setItem('dexc-' + store.me, JSON.stringify(m)) } catch (e) { } };
  addEventListener('online', () => { if (DX && (dsujo || localStorage.getItem('dexp-' + store.me))) { dsujo = true; dsalva() } });
  async function dsalva() {
    clearTimeout(dtimer); if (!dsujo || !DX) return; dsujo = false;
    const st = $('dxst'); if (st) st.textContent = 'Salvando…';
    const m = { ...Object.fromEntries(MOD.filter(([k]) => DX[k].some(x => x)).map(([k]) => [k, b64(DX[k])])), ...extras() }; dcset(m);
    try { await store.dexSave(m); localStorage.removeItem('dexp-' + store.me); if (OFL) { OFL = false; const o = document.querySelector('.dxofl'); if (o) o.remove() } if ($('dxst')) $('dxst').textContent = 'Salvo ✓'; bdsync() }
    catch (e) { dsujo = true; if (e.code !== 'permission-denied') { localStorage.setItem('dexp-' + store.me, '1'); if (!navigator.onLine) { if ($('dxst')) $('dxst').textContent = '📴 Guardado no aparelho'; return } } if ($('dxst')) $('dxst').textContent = e.code === 'permission-denied' ? 'Sem acesso: entre de novo com seu PIN' : 'Não salvou. Tentando de novo…'; if (e.code !== 'permission-denied') dtimer = setTimeout(dsalva, 5000) }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) dsalva() });

  /* ---------- Coleções: a Living Dex organizada em coleções (Normal, Brilhante, Sombroso, Fundos...) ----------
     Cada coleção aponta para um campo que já existe no Firebase (MOD), então as marcações são as mesmas das abas antigas.
     Campos extras do documento da dex (regras: base64url, até 1.500 caracteres cada):
       c = lista de coleções da pessoa (JSON em base64url; vazio = coleções padrão)
       a, i, j = Pokémon com fundo marcados: pares [id do fundo em fundos.js, nº da Pokédex], 20 bits cada (fundo*2048 + nº) */
  const CREG = [['Kanto', 1, 151], ['Johto', 152, 251], ['Hoenn', 252, 386], ['Sinnoh', 387, 493], ['Unova', 494, 649], ['Kalos', 650, 721], ['Alola', 722, 809], ['Galar', 810, 898], ['Hisui', 899, 905], ['Paldea', 906, 1025]];
  const cbola = (cima, extra = '', frente = '') => `<svg class="cl-ic" viewBox="0 0 48 48" aria-hidden="true">${extra}<circle cx="24" cy="26" r="17" fill="#fff" stroke="#222" stroke-width="2.5"/><path d="M7 26a17 17 0 0 1 34 0z" fill="${cima}" stroke="#222" stroke-width="2.5"/><path d="M7 26h34" stroke="#222" stroke-width="2.5"/><circle cx="24" cy="26" r="5" fill="#fff" stroke="#222" stroke-width="2.5"/>${frente}</svg>`;
  /* selo com o símbolo do filtro da bolsa do GO (img/sim) */
  const cselo = (cor, sim, w = 12) => `<circle cx="38" cy="38" r="9.5" fill="${cor}" stroke="#0c1a2b" stroke-width="2"/><image href="img/sim/${sim}.webp" x="${38 - w / 2}" y="${38 - w / 2}" width="${w}" height="${w}"/>`;
  const CICO = {
    n: cbola('#ee4b4b'),
    f: cbola('#ee4b4b', '', '<image href="img/t/20125.png" x="19" y="15" width="31" height="31"/>'),
    l: cbola('#f2c230', '<circle cx="24" cy="26" r="20.5" fill="none" stroke="#ffd54a" stroke-width="3" opacity=".85"/>', cselo('#c98a00', 'lucky', 13)),
    o: cbola('#5b2a8c', '', cselo('#7b3fb5', 'shadow', 12)),
    p: cbola('#9fe3f5', '<circle cx="24" cy="26" r="20.5" fill="none" stroke="#bff0ff" stroke-width="3" opacity=".85"/>', cselo('#3fb6d9', 'purified', 13)),
    d: cbola('#e0457b', '<g fill="none" stroke="#e8204f" stroke-width="2.4" stroke-linecap="round"><path d="M8 6.5q4-4 8-1q3-3 7-.5q4-3 8 0q4-2.5 8 1.5"/><path d="M6 6.5q2 3.5 7 3q5 2 11 .5q6 1.5 11-.5q5 .5 7-3"/><path d="M14 3.5q5-2.5 10-.5q5-2 10 .5" stroke="#ff7a96" stroke-width="1.8"/></g>'),
    x: cbola('#b0124d', '<circle cx="24" cy="26" r="22" fill="#e0457b" opacity=".35"/>'),
    r: cbola('#2b93c9', '<circle cx="38" cy="10" r="7" fill="#2b93c9" stroke="#fff" stroke-width="1.5"/><path d="M31 10h14M38 3v14" stroke="#fff" stroke-width="1"/>'),
    b: cbola('#1fbf7a', '<rect x="3" y="3" width="42" height="42" rx="8" fill="none" stroke="#1fbf7a" stroke-width="2"/>'),
    m: cbola('#ee4b4b', '', '<image href="img/sim/mega.png" x="27" y="27" width="22" height="22"/>')
  };
  const caura = (id, cor, op) => `<defs><radialGradient id="${id}"><stop offset=".62" stop-color="${cor}" stop-opacity="${op}"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></radialGradient></defs><circle cx="24" cy="26" r="23.5" fill="url(#${id})"/>`;
  const CSTAR = '<path d="M24 0.5l2.3 4.8 5.2.6-3.9 3.6 1.1 5.2-4.7-2.7-4.7 2.7 1.1-5.2-3.9-3.6 5.2-.6z" fill="#ffd23f" stroke="#8a6500" stroke-width="1"/>';
  const cicone = c => c.t !== 'n' ? CICO[c.t] : cbola('#ee4b4b', (c.s ? caura('aug', '#ffd23f', .9) : '') + (c.h && !c.s ? caura('aur', '#ff4d4d', .75) : '') + (c.z ? caura('auz', '#000', .45) : ''), c.s && c.h ? CSTAR : '');
  const CORES = [['', 'Padrão', 'conic-gradient(#1fbf7a,#6a26d9,#d81b7f,#1fbf7a)'], ['vermelho', 'Vermelho', '#ff4d5e'], ['amarelo', 'Amarelo', '#ffd000'], ['branco', 'Branco', '#ffffff'], ['preto', 'Preto', '#111827'], ['azul', 'Azul', '#4f8cff']];
  const CRGB = { vermelho: '255,77,94', amarelo: '255,208,0', branco: '255,255,255', preto: '0,0,0', azul: '79,140,255' };
  const hexrgb = x => /^#[0-9a-f]{6}$/i.test(x || '') ? [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)).join(',') : null;
  /* atributos da grade conforme a cor escolhida (pré-definida ou livre, #rrggbb) */
  const ccorgrade = c => hexrgb(c.k) ? `data-cor="k-cus" style="--kr:${hexrgb(c.k)};--kb:${c.k}"` : `data-cor="${c.k ? 'k-' + c.k : { v: 'o', w: 'p', sl: 'l', sr: 'r', sf: 'f', sg: 'g', sq: 'q', ...CBC }[campo(c)] || campo(c)}"`;
  const qrgb = q => CRGB[q] || hexrgb(q);
  const CQS = [['', 'Padrão'], ['amarelo', 'Amarelo'], ['vermelho', 'Vermelho'], ['azul', 'Azul'], ['preto', 'Preto'], ['branco', 'Branco']];
  const CTIPOS = [['n', 'Normal'], ['f', 'Fantasias'], ['l', 'Sortudo'], ['o', 'Sombroso'], ['p', 'Purificado'], ['d', 'Dinamax'], ['x', 'Gigantamax'], ['r', 'Regionais'], ['b', 'Fundos e localidades'], ['m', 'Megas']];
  /* coleção = { t: tipo, u: 1 = não variante (só as espécies), s: brilhante, h: 100%, z: 0%, g: 1 = com fêmeas, m: 'xxl'|'xxs', n: nome } */
  const CPAD = [['Normal', { t: 'n' }], ['Brilhante', { t: 'n', s: 1 }], ['Brilhante 100% (Shundo)', { t: 'n', s: 1, h: 1 }], ['100% (Hundo)', { t: 'n', h: 1 }], ['0% (Nundo)', { t: 'n', z: 1 }], ['Sombroso', { t: 'o' }], ['Purificado', { t: 'p' }], ['Sortudo', { t: 'l' }], ['Fantasias', { t: 'f' }], ['XXL', { t: 'n', m: 'xxl' }], ['XXS', { t: 'n', m: 'xxs' }], ['Dinamax', { t: 'd' }], ['Gigantamax', { t: 'x' }], ['Megas', { t: 'm' }], ['Regionais', { t: 'r' }], ['Fundos e localidades', { t: 'b' }]].map(([n, c]) => ({ ...c, g: 1, n }));
  const cmulti = t => 'nrlop'.includes(t);
  /* campo do Firebase de cada coleção; null = combinação que ainda não tem campo */
  const campo = c => {
    if (c.t === 'b') return 'F';
    if (c.t === 'm') return c.h || c.z || c.m ? null : c.s ? 'u' : 't';
    if (c.t === 'd' || c.t === 'x') return c.h || c.z || c.m ? null : c.s ? BRI[c.t] : c.t;
    if ('nopl'.includes(c.t)) return c.h && c.z ? null : CBT[c.t + (c.s ? 's' : '') + (c.h ? 'h' : c.z ? 'z' : '') + (c.m === 'xxl' ? 'g' : c.m === 'xxs' ? 'q' : '')] || null;
    return c.h || c.z || c.m ? null : c.s ? { o: 'v', p: 'w', l: 'sl', r: 'sr', f: 'sf' }[c.t] || null : c.t;
  };
  const BIT = new Map(PD.map(r => [r[0], r])), femea = r => typeof r[1] === 'string' && /f$/.test(r[1]) && !r[5];
  const u8 = s => { try { const r = atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, ch => ch.charCodeAt(0)) } catch (e) { return new Uint8Array(0) } };
  let cvi = 0, DXE = {}, COLS = null, FSET = null, FSES = null, cfv = (() => { try { return localStorage.getItem('fundos-vista') || 'pk' } catch (e) { return 'pk' } })(), cftipo = '', cfano = '', cview = null, cfiltro = 'todos', cfech = new Set(), cq = '', nv = null, dold = false;
  function cini() {
    try { const j = DXE.c ? JSON.parse(new TextDecoder().decode(u8(DXE.c))) : null; COLS = Array.isArray(j) && j.length ? j.filter(c => c && CTIPOS.some(t => t[0] === c.t) && campo(c)) : null } catch (e) { COLS = null }
    if (!COLS || !COLS.length) COLS = CPAD.map(c => ({ ...c }));
    for (const c of COLS) if (c.t === 'm' && c.n === 'Mega') c.n = 'Megas';
    const dec = K => { const S = new Set(), u = u8(K.map(k => DXE[k] || '').join('')); for (let p = 0; p + 20 <= u.length * 8; p += 20) { let v = 0; for (let k = 0; k < 20; k++) v = v * 2 + (u[p + k >> 3] >> 7 - (p + k & 7) & 1); if (v) S.add((v >> 11) + '-' + (v & 2047)) } return S };
    FSET = dec(FK.n); FSES = dec(FK.s);
  }
  /* fundos marcados: normais em a, i, j, fa, fb; brilhantes em sa..se (1.500 caracteres cada, 20 bits por marcação) */
  const FK = { n: ['a', 'i', 'j', 'fa', 'fb'], s: ['sa', 'sb', 'sc', 'sd', 'se'] }, FMAX = 7500, FS = c => c.s ? FSES : FSET;
  const cenc = () => b64(new TextEncoder().encode(JSON.stringify(COLS)));
  const fenc = (S = FSET, K = FK.n) => {
    const p = [...S].map(k => k.split('-').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), u = new Uint8Array(Math.ceil(p.length * 20 / 8)); let bit = 0;
    for (const [f, d] of p) { const v = f * 2048 + d; for (let k = 19; k >= 0; k--) { if (v >> k & 1) u[bit >> 3] |= 128 >> (bit & 7); bit++ } }
    const s = u.length ? b64(u) : ''; return { ...Object.fromEntries(K.map((k, n) => [k, s.slice(n * 1500, n * 1500 + 1500)])), cabe: s.length <= FMAX };
  };
  /* o que vai junto no salvamento, além das modalidades */
  const extras = () => { if (!COLS) return Object.fromEntries(Object.entries(DXE).filter(([, v]) => v)); const o = {}, c = JSON.stringify(COLS) === JSON.stringify(CPAD) ? '' : cenc(), f = fenc(), g = fenc(FSES, FK.s); if (c) o.c = c; if (DXE.av) o.av = DXE.av; for (const k of FK.n) if (f[k]) o[k] = f[k]; for (const k of FK.s) if (g[k]) o[k] = g[k]; return o };
  /* fundos: família (agrupamento da vista "Por fundo"), nome curto, ano, tipo e selo NOVO (window.PKFN: data em que entrou no site; 14 dias) */
  const FFAM = [[/^(Beisebol|MLB|NFL)|^Philips Stadion/, 'Esportes'], [/^Avião Pokémon/, 'Avião Pokémon'], [/· Equipe /, 'Equipes'], [/^Temporada/, 'Temporadas'], [/^Dia Comunitário/, 'Dia Comunitário'], [/mundial/i, 'Mundial'], [/^Festival/, 'Festivais'], [/ anos|aniversário/i, 'Aniversários']];
  let FINFO = null, FFAMS = null;
  function finfo() {
    if (FINFO) return FINFO;
    const L = window.PKF || [], N = window.PKFN || {}, cnt = {}, raw = f => { const r = FFAM.find(([re]) => re.test(f[1])); if (r) return r[1]; const p = f[1].includes(' · ') ? f[1].split(' · ')[0] : f[1]; return p.replace(/\s*\(?\d{4}\)?(\s.*)?$/, '').replace(/\s*\(\d\)$/, '').trim() };
    for (const f of L) { const k = raw(f); cnt[k] = (cnt[k] || 0) + 1 }
    FINFO = new Map(L.map(f => { let fam = raw(f); if (cnt[fam] < 2) fam = f[2] ? 'Outros especiais' : 'Outros presenciais'; const nome = f[1].startsWith(fam) && f[1].slice(fam.length).replace(/^[\s·]+/, '') || f[1]; return [f[0], { fam, nome, ano: (/\b(20\d\d)\b/.exec(f[1]) || [])[1] || (window.PKFA || {})[f[0]] || '', ev: f[2] ? 1 : 0, novo: !!N[f[0]] && Date.now() - Date.parse(N[f[0]]) < 14 * 864e5 }] }));
    const c2 = {}; for (const i of FINFO.values()) c2[i.fam] = (c2[i.fam] || 0) + 1;
    FFAMS = Object.keys(c2).sort((a, b) => /^Outros/.test(a) - /^Outros/.test(b) || c2[b] - c2[a] || a.localeCompare(b));
    return FINFO;
  }
  function cfundos() {
    const I = finfo(), V = window.PKFV || [], D = new Set(window.PKFD || []), out = [];
    for (const f of window.PKF || []) {
      if (!Array.isArray(f[4])) continue; const fi = I.get(f[0]), o = { sub: f[1], ev: f[2], bg: `img/f/q/${f[0]}.jpg`, f: f[0], fam: fi.fam, ano: fi.ano };
      for (const d of f[4]) { const r = PIDX.get(d); if (r) out.push({ ...o, k: f[0] + '-' + d, dex: d, nome: r[2] + (D.has(f[0]) ? ' Dinamax' : ''), img: spr([d, 0]), img2: spr([d, 1]), hid: d }) }
      for (const tid of f[5] || []) { const ci = (window.PKFC || []).indexOf(tid), p = PIC.get(tid), dx = p && +(/^pm(\d+)/.exec(p[2]) || [])[1]; if (ci >= 0 && dx) out.push({ ...o, k: f[0] + '-' + (1100 + ci), dex: dx, nome: NAME.get(tid) || p[0], img: spr([tid, 0]), img2: spr([tid, 1]), tr: 1, hid: tid }) }
      for (const b of f[6] || []) { const r = BIT.get(b), ci = V.indexOf(b); if (r && ci >= 0) out.push({ ...o, k: f[0] + '-' + (1500 + ci), dex: r[3], nome: r[2], img: spr([r[1], 0]), img2: spr([r[1], 1]), vr: 1, hid: r[1] }) }
    }
    return out.sort((a, b) => a.dex - b.dex || (a.tr || 0) - (b.tr || 0) || (a.vr || 0) - (b.vr || 0));
  }
  /* cartão de um Pokémon com fundo (na brilhante, a imagem grande é a brilhante e a bolinha mostra a normal) */
  const G2 = new Set(window.PKG2 || []), hd = (x, s, def) => def && G2.has(x.hid + (s ? 's' : '')) && (!s || def !== x.img) ? 'img/go2/' + x.hid + (s ? 's' : '') + '.webp' : def;
  const cfcard = (c, x) => { const fi = finfo().get(x.f) || {}, [a, b] = c.s ? [hd(x, 1, x.img2), hd(x, 0, x.img)] : [hd(x, 0, x.img), hd(x, 1, x.img2)]; return `<button type="button" class="cl-fd${ctem(c, x) ? ' on' : ''}" data-t="cpk" data-k="${x.k}" aria-pressed="${ctem(c, x)}"><span class="cena"><img class="fb" src="${x.bg}" alt="" loading="lazy">${fi.novo ? '<em class="cl-novo">NOVO</em>' : ''}<img class="p" src="${a}" alt="" loading="lazy">${c.s || !b ? '' : `<span class="bola"><img src="${b}" alt="" loading="lazy"></span>`}</span><b>${esc(x.nome)}</b><small>${esc(x.sub)}</small></button>` };
  /* janela de um fundo (vista "Por fundo"): os Pokémon daquele fundo para marcar */
  function cfundoDlg(fid) {
    const c = cview, d = $('cldlg'), fi = finfo().get(fid), f = (window.PKF || []).find(x => x[0] === fid), xs = (c.l || []).filter(x => x.f === fid); if (!f) return;
    d.innerHTML = `<div class="cl-dl cl-fdl"><button type="button" class="cl-x" data-t="cfecha" aria-label="Fechar">×</button><div class="cl-fdh" style="background-image:url('img/f/b/${fid}.jpg')"><i>${fi.ev ? 'Especial' : 'Localização'}</i>${fi.novo ? '<em class="cl-novo">NOVO</em>' : ''}</div><h2>${esc(f[1])}</h2><div class="cl-gridf" ${ccorgrade(c)}>${xs.map(x => cfcard(c, x)).join('')}</div><div class="cl-fim"><button type="button" class="wa" data-t="cfecha">Pronto</button></div></div>`;
    d.onclose = () => { d.onclose = null; credesenha() }; if (!d.open) d.showModal();
  }
  /* itens de cada coleção */
  function citens(c) {
    if (c.t === 'b') return cfundos();
    const m = campo(c), sh = SHM.has(m), esp = !!c.u && cmulti(c.t);
    let l = base(m, esp).filter(r => existe(m, r) || m === 'n' && r[4] === 0);
    if (!c.g && !esp) l = l.filter(r => !femea(r));
    return l.map(r => ({ k: r[0], dex: r[3], nome: r[2], nr: r[4] === 0 && !existe(m, r), img: spr(['d', 'e'].includes(r[5]) ? [r[6], sh ? 1 : 0] : [r[1], sh ? 1 : 0]) }));
  }
  const ctem = (c, x) => c.t === 'b' ? FS(c).has(x.k) : !!tem(DX[campo(c)], x.k);
  const cpoe = (c, x, v) => { if (c.t === 'b') return v ? FS(c).add(x.k) : FS(c).delete(x.k); const u = DX[campo(c)]; if (v) u[x.k >> 3] |= 1 << (x.k & 7); else u[x.k >> 3] &= ~(1 << (x.k & 7)) };
  const cconta = (c, l = citens(c)) => { const v = l.filter(x => !x.nr); return [v.filter(x => ctem(c, x)).length, v.length] };
  const pct = (f, t, n = 1) => (t ? f / t * 100 : 0).toFixed(n), pcb = (f, t, n) => pct(f, t, n).replace('.', ','), nbr = n => (+n).toLocaleString('pt-BR');
  const CGEN = '<svg class="cl-gen" viewBox="0 0 28 16" role="img" aria-label="fêmea e macho"><g class="f"><circle cx="6" cy="5.6" r="3.6"/><path d="M6 9.2v5.3M3.6 12.2h4.8"/></g><g class="m"><circle cx="18.4" cy="10.2" r="3.6"/><path d="m21 7.6 4-4M21.6 3.6h3.4V7"/></g></svg>';
  const ctags = (c, cu) => [cmulti(c.t) && (c.u ? (cu ? 'Única' : 'Não variante') : (cu ? 'Multi' : 'Multivariante')), c.s && '✨ Brilhante', c.h && '100%', c.z && '0%', cmulti(c.t) && !c.u && c.g && (cu ? CGEN : CGEN + 'Gênero'), c.m && c.m.toUpperCase()].filter(Boolean).map(t => `<span class="cl-tag">${t}</span>`).join('');
  const cguarda = () => { dsujo = true; clearTimeout(dtimer); dtimer = setTimeout(dsalva, 1200); if ($('dxst')) $('dxst').textContent = '…' };
  function ctoast(t) { let e = $('cltoast'); if (!e) { e = document.createElement('div'); e.id = 'cltoast'; e.className = 'cl-toast'; document.body.appendChild(e) } e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2400) }
  /* idioma do jogo para a busca: pergunta sempre; a última escolha vem primeiro */
  function cidioma(fn) {
    let d = $('clidi'); if (!d) { d = document.createElement('dialog'); d.id = 'clidi'; d.className = 'cl-idi'; document.body.appendChild(d) }
    const en = localStorage.getItem('busca-en') === '1', b = (v, t) => `<button type="button" class="cp${v === en ? ' on' : ''}" data-en="${v ? 1 : 0}">${t}</button>`;
    d.innerHTML = `<h3>Em que idioma está o seu jogo?</h3><p>A busca da bolsa só funciona no idioma do jogo.</p><div>${b(false, '🇧🇷 Português')}${b(true, '🇺🇸 English')}</div><button type="button" class="x" aria-label="Fechar">×</button>`;
    d.onclick = e => { const x = e.target.closest('[data-en]'); if (x) { const v = x.dataset.en === '1'; localStorage.setItem('busca-en', v ? '1' : '0'); d.close(); fn(v) } else if (e.target === d || e.target.closest('.x')) d.close() };
    d.showModal();
  }
  /* texto de busca do Pokémon GO: números em faixas + palavras do jogo */
  function cbusca(c, l, en) {
    const ns = [...new Set(l.map(x => x.dex))].sort((a, b) => a - b), p = [];
    for (let i = 0; i < ns.length; i++) { let j = i; while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++; p.push(j > i ? ns[i] + '-' + ns[j] : '' + ns[i]); i = j }
    const ev = c.t === 'b' && new Set(l.map(x => x.ev ? 1 : 0)), fb = !ev ? '' : ev.size > 1 ? (en ? 'locationbackground,specialbackground' : 'fundo') : ev.has(1) ? (en ? 'specialbackground' : 'fundo&!fundodelocalidade') : (en ? 'locationbackground' : 'fundodelocalidade');
    const w = [c.t === 'b' ? fb : (en ? { f: 'costume', l: 'lucky', o: 'shadow', p: 'purified', d: 'dynamax', x: 'gigantamax', m: 'megaevolve' } : { f: 'traje', l: 'sortudo', o: 'sombroso', p: 'purificado', d: 'dinamax', x: 'gigantamax', m: 'megaevoluir' })[c.t], c.s && (en ? 'shiny' : 'brilhante'), c.h && '4*', c.z && (en ? '0attack&0defense&0hp' : '0ataque&0defesa&0ps'), c.m].filter(Boolean);
    return p.join(',') + w.map(x => '&' + x).join('');
  }

  /* tela 1: minhas coleções */
  /* recursos extras (dexmais.js): só baixa quando a pessoa usa */
  let DMP = null;
  const dmais = () => DMP = DMP || new Promise((ok, no) => { const s = document.createElement('script'), m = document.querySelector('meta[name=dexmais]'); s.src = m ? m.content : 'dexmais.js'; s.onload = () => ok(window.DexMais); s.onerror = () => { DMP = null; s.remove(); no() }; document.head.appendChild(s) });
  const fdec = s => { const r = new Set(), u = u8(s); for (let p = 0; p + 20 <= u.length * 8; p += 20) { let v = 0; for (let k = 0; k < 20; k++) v = v * 2 + (u[p + k >> 3] >> 7 - (p + k & 7) & 1); if (v) r.add((v >> 11) + '-' + (v & 2047)) } return r };
  const DAPI = { get COLS() { return COLS }, get DX() { return DX }, get FSET() { return FSET }, get cview() { return cview }, CREG, PD, MOD, avsvg: (c, px) => avsvg(c, px), campo, citens, cbusca, cconta, ctem, spr, esc, pct, ctoast, b64, unb, extras,
    PKF: () => window.PKF || [], fundosB64: () => { const sh = cview && cview.s, K = sh ? FK.s : FK.n, f = sh ? fenc(FSES, K) : fenc(); return K.map(k => f[k]).join('') }, fundosSet: fdec,
    marcaFundos: l => { for (const k of l) FSET.add(k); cguarda(); if (cview) credesenha(); else colList() },
    bdtop: p => bdtop(p), get eu() { return mine },
    rkLista: async () => { all = (await store.list()).map(clean); mine = all.find(p => p.uid === store.me) || null; return all },
    rkSet: async v => { if (!mine) throw new Error('sem perfil'); const bd = (await dmais()).badges(DAPI), tr = ctr(); await store.badges({ rk: v, bd, bx: mine.bx || '', tr }); Object.assign(mine, { rk: v, bd, tr }) },
    get BDG() { return BDG }, get BDM() { return BDM }, get BX() { return mine ? mine.bx || '' : BXL || '' },
    destaca: async c => { const bd = (await dmais()).badges(DAPI), tr = ctr(); try { await store.badges({ bd, bx: c, tr }); BXL = c; if (mine) Object.assign(mine, { bd, bx: c, tr }); ctoast(c ? 'Destaque do perfil: ' + BDM[c][1] + ' ' + BDM[c][2] : 'Badge tirado do perfil') } catch (e) { ctoast(store.me ? 'Não deu para salvar agora. Tente mais tarde.' : 'Crie seu perfil nas Trocas para mostrar os badges.') } },
    restaura: m => { DX = dxload(m); cini(); cview = null; dsujo = true; dsalva(); colList() } };
  async function dmx(f, ...a) { try { (await dmais())[f](DAPI, ...a) } catch (e) { ctoast('Não deu para abrir. Confira a internet e tente de novo.') } }
  const CTROF = c => '<svg viewBox="0 0 24 24" class="' + c + '" aria-hidden="true"><path d="M7 3h10v2h3v2.5A4.5 4.5 0 0 1 16.2 12 5.5 5.5 0 0 1 13 14.8V17h3v2H8v-2h3v-2.2A5.5 5.5 0 0 1 7.8 12 4.5 4.5 0 0 1 4 7.5V5h3zm0 4H6v.5a2.5 2.5 0 0 0 1.4 2.2A6 6 0 0 1 7 8zm10 0v1a6 6 0 0 1-.4 1.7A2.5 2.5 0 0 0 18 7.5V7z"/><rect x="7" y="19" width="10" height="2.5" rx="1"/></svg>';
  /* aviso de evento: Pokémon dos eventos dos próximos 8 dias que faltam na coleção Normal (✨ se falta o brilhante e o evento tem brilhante) */
  let evRx = null;
  function evAviso() {
    const el = $('dxev'); const E = window.EVS; if (!el || !E || !DX) return;
    const now = Date.now(), lim = now + 8 * 864e5, evs = E.filter(e => +new Date(e.e) >= now && +new Date(e.s) <= lim).map(e => ({ e, k: +new Date(e.s) > now ? +new Date(e.s) : 2e13 + (+new Date(e.e)) })).sort((a, b) => a.k - b.k).map(x => x.e); if (!evs.length) return;
    const cN = { t: 'n' }, cS = { t: 'n', s: 1 }, L = citens(cN).filter(x => !x.nr), byN = new Map(L.map(x => [x.nome, x])), LS = new Map(citens(cS).filter(x => !x.nr).map(x => [x.nome, x]));
    if (!evRx) evRx = new RegExp('(?<![\\p{L}])(' + [...byN.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}])', 'gu');
    const out = [];
    for (const ev of evs) {
      const tx = [ev.t, ev.d, ...(ev.sec || []).flatMap(([h, l]) => [h, ...(l || [])])].join(' \n '), br = /brilhante/i.test(tx) && !/brilhantes? não/i.test(tx);
      const f = [...new Set(tx.match(evRx) || [])].map(n => { const x = byN.get(n), sx = LS.get(n); return { x, sx, n: !ctem(cN, x), s: br && sx && !ctem(cS, sx) } }).filter(o => o.n || o.s);
      if (f.length) out.push({ ev, f });
    }
    if (!out.length) return;
    const dt = ev => { const a = new Date(ev.s), o = { day: 'numeric', month: 'numeric' }; return a <= now ? 'rolando agora' : a.toLocaleDateString('pt-BR', o) };
    const U = [...new Map(out.flatMap(o => o.f).map(o => [o.x.nome, o])).values()];
    el.innerHTML = `<details class="dxev"><summary><span class="t"><b>📅 Nos próximos eventos</b><small>${U.length} Pokémon que você não tem</small></span><span class="m">${U.slice(0, 3).map(o => `<img src="${o.n ? o.x.img : o.sx.img}" alt="" title="${esc(o.x.nome)}" loading="lazy">`).join('')}${U.length > 3 ? `<small>+${U.length - 3}</small>` : ''}</span></summary>${out.slice(0, 4).map(({ ev, f }) => `<div class="dxevi"><b>${esc(ev.t)} <small>${dt(ev)}</small></b><div>${f.slice(0, 10).map(o => `<span title="${esc(o.x.nome)}${o.n ? '' : ' (falta o brilhante)'}"><img src="${o.n ? o.x.img : o.sx.img}" alt="" loading="lazy">${o.s ? '<i>✨</i>' : ''}<small>${esc(o.x.nome)}</small></span>`).join('')}</div></div>`).join('')}<p>Pela coleção Normal; ✨ = falta o brilhante e o evento pode ter brilhante.</p></details>`;
  }
  /* treinador (treinador.js): cartão no topo da Living Dex e editor; o código fica em m.av da dex e é copiado para av do doc trocas (Mural e Ranking) */
  const temb = k => window.TREINADOR && TREINADOR.TIME[k] ? `<img class="tr-emb" src="${TREINADOR.TIME[k][2]}" alt="">` : '';
  const avsvg = (c, px) => window.TREINADOR && c ? TREINADOR.svg(c, px, 1) : '';
  function trcard() {
    const T = window.TREINADOR; if (!T) return ''; const o = T.ler(DXE.av), tm = T.TIME[o.t];
    return `<div class="tr-card"${tm ? ` style="--tm:${tm[1]}"` : ''}><span class="tr-av">${T.svg(DXE.av || '', 3.6, 1)}</span><span class="tr-tx"><small>${T.tit(o)}${tm ? ' · ' + tm[0] : ''}</small><b>${esc(mine && mine.nick || 'Convidado')}</b>${o.l ? `<i class="tr-nv">Nível ${o.l}</i>` : DXE.av ? '<em>Toque no lápis para pôr seu nível</em>' : '<em>Toque no lápis para escolher o seu</em>'}</span>${tm ? temb(o.t) : ''}<button type="button" class="tr-ed" data-t="ctred" aria-label="Escolher meu treinador"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg></button></div>`;
  }
  // Formato antigo (abas): guardado; true mostra de novo o link no fim da Living Dex
  const ABAS = false;
  // Leitor de prints da bolsa (leitor.js): escondido em 2026-12-20 (confundia Pokémon parecidos e marcava sombroso impossível); true mostra os botões de novo
  const LEITOR = false;
  let trv = null;
  const trnivel = () => { const i = $('trnv'); if (i && trv) { const n = Math.round(+i.value); trv.l = n >= 1 && n <= 80 ? n : 0 } };
  const trcod = o => TREINADOR.cod(o);
  /* Calendário: só 10 treinadores liberados (5 homens, 5 mulheres), liberados primeiro na lista; os outros aparecem apagados e não dá para escolher */
  const TRLIV = [0, 1, 2, 5, 8, 13, 16, 21, 30, 40], trlivre = i => !window.TREINADOR || window.DEXABERTO || TRLIV.includes(+i);
  const trordem = n => { const a = Array.from({ length: n }, (_, i) => i); return window.DEXABERTO ? a : [...a.filter(trlivre), ...a.filter(i => !trlivre(i))] };
  function trjanela() {
    const T = window.TREINADOR, d = $('cldlg'), o = trv, tm = T.TIME[o.t], sy = d.open ? d.scrollTop : 0;
    const bt = (g, k, ins) => `<button type="button" class="tr-op" data-t="ctrop" data-g="${g}" data-k="${k}" aria-pressed="${String(o[g]) === String(k)}"${g === 's' && !trlivre(k) ? ' disabled' : ''}>${ins}</button>`;
    d.innerHTML = `<div class="cl-dl tr-dl"><button type="button" class="cl-x" data-t="cfecha" aria-label="Fechar">×</button><h2>Meu treinador</h2>
      <div class="tr-wrap"><div class="tr-prev"${tm ? ` style="--tm:${tm[1]}"` : ''}>${T.svg(trcod(o), 5)}<span><small>${T.tit(o)}${tm ? ' · ' + tm[0] : ''}</small><b>${esc(mine && mine.nick || 'Convidado')}</b>${o.l ? `<i class="tr-nv">Nível ${o.l}</i>` : ''}</span></div><div class="tr-col">
      <h3>Nível no Pokémon GO</h3><label class="tr-lv"><input id="trnv" type="number" inputmode="numeric" min="1" max="80" placeholder="1 a 80" value="${o.l || ''}"><small>opcional</small></label>
      <h3>Time</h3><div class="tr-ops tr-tm">${['v', 'm', 'i', '-'].map(k => bt('t', k, T.TIME[k] ? temb(k) + `<small>${T.TIME[k][0]}</small>` : '<span class="tr-sem">—</span><small>Nenhum</small>')).join('')}</div>
      <h3>Treinador</h3><div class="tr-ops tr-sp">${trordem(T.N).map(i => bt('s', i, `<img src="${T.src(i)}" alt="" loading="lazy">`)).join('')}</div>
      ${mine ? '' : '<p class="agn">O nick aparece aqui quando você tiver cadastro no Mural de trocas.</p>'}</div></div>
      <div class="cl-fim"><button type="button" class="wa" data-t="ctrsalva"${o.s < 0 ? ' disabled' : ''}>Salvar treinador</button></div></div>`;
    if (!d.open) d.showModal(); d.scrollTop = sy;
  }
  /* troca de treinador/time com a janela aberta: só atualiza o que mudou (redesenhar tudo fazia a prévia e o nick piscarem) */
  function trpatch() {
    const T = window.TREINADOR, d = $('cldlg'), o = trv, tm = T.TIME[o.t], p = d.querySelector('.tr-prev'); if (!p) return trjanela();
    d.querySelectorAll('.tr-op').forEach(b => b.setAttribute('aria-pressed', String(String(o[b.dataset.g]) === b.dataset.k)));
    if (tm) p.style.setProperty('--tm', tm[1]); else p.style.removeProperty('--tm');
    const im = p.querySelector('img.av'); if (im && o.s >= 0) { const s = T.src(o.s); if (im.getAttribute('src') !== s) im.src = s } else p.firstElementChild.outerHTML = T.svg(trcod(o), 5);
    const sm = p.querySelector('small'); if (sm) sm.textContent = T.tit(o) + (tm ? ' · ' + tm[0] : '');
    let nv = p.querySelector('.tr-nv'); if (o.l) { if (!nv) { nv = document.createElement('i'); nv.className = 'tr-nv'; p.querySelector('span').appendChild(nv) } nv.textContent = 'Nível ' + o.l } else if (nv) nv.remove();
    const sv = d.querySelector('[data-t=ctrsalva]'); if (sv) sv.disabled = o.s < 0;
  }
  /* Calendário (sem window.DEXABERTO): Living Dex limitada. Só Normal e Fantasias (com Brilhante, 100%, 0% e gênero; sem XXL/XXS); o resto aparece apagado, sem aviso, e não abre. O DexGOPro não tem esse limite */
  const CAL = !window.DEXABERTO, CALTP = 'nf', CALOK = c => CALTP.includes(c.t) && !c.m, CTRAVA = c => CAL && !CALOK(c);
  function colList() {
    cview = null; const CC = COLS.map(c => cconta(c)), TR = CC.filter(([f, t]) => t && f === t).length;
    const MT = COLS.flatMap((c, i) => (c.mt || []).map(r => { const g = CREG.find(x => x[0] === r); if (!g) return null; const [f, t] = cconta(c, citens(c).filter(x => x.dex >= g[1] && x.dex <= g[2])); return { c, i, r, f, t } }).filter(Boolean));
    $('trocas').innerHTML = `${vbar()}<div class="lh"><h2>Minha Living Dex</h2><div class="lh-d">${LEITOR ? `<button type="button" class="cl-lt cl-ltp" data-t="leitor"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="4"/><circle cx="12" cy="13" r="1.4" class="f"/><path d="M17.5 9h.01"/></svg><span>Ler prints<span class="acl"> da bolsa</span></span></button>` : ''}<span class="dxst" id="dxst" aria-live="polite"></span></div></div>${trcard()}
      <div id="dxof"></div><div id="dxev"></div><div id="dxpush"></div>
      ${MT.length ? `<h3 class="cl-h">🎯 Minhas metas</h3><div class="cl-metas">${MT.map(m => `<button type="button" class="cl-meta${m.t && m.f === m.t ? ' ok' : ''}" data-t="cmetavai" data-i="${m.i}" data-k="${m.r}">${cicone(m.c)}<span><b>${esc(m.c.n)} · ${m.r}</b><span class="cl-bar"><i style="width:${pct(m.f, m.t)}%"></i></span><small>${m.t && m.f === m.t ? '🏆 Meta cumprida! ' : ''}${m.f} / ${m.t}</small></span></button>`).join('')}</div>` : ''}
      <div class="cl-mais"><button type="button" class="cp" data-t="cmx" data-k="stats"><i class="acx">📊</i> <span>Estatísticas<span class="acl"> e conquistas</span></span></button><button type="button" class="cp" data-t="cmx" data-k="verCodigo"><i class="acx">👀</i> <span>Coleção de um amigo</span></button><button type="button" class="cp" data-t="cmx" data-k="backup"><i class="acx">💾</i> <span>Backup</span></button><button type="button" class="cp" data-t="cmx" data-k="ranking"><i class="acx">🏅</i> <span>Ranking<span class="acl"> do grupo</span></span></button></div>
      ${OFL ? '<p class="note dxofl">📴 Sem internet: mostrando a cópia salva no aparelho. O que você marcar fica guardado e sobe sozinho quando a internet voltar.</p>' : ''}
      <div class="cl-hw"><h3 class="cl-h">Minhas coleções</h3><span class="cl-trof${TR ? '' : ' zero'}" title="Coleções completas">${CTROF('cl-tsv')}<b>${TR}</b> <small>${TR === 1 ? 'troféu' : 'troféus'} de ${COLS.length}</small></span></div>
      <div class="cl-cols">${COLS.map((c, i) => { const [f, t] = CC[i];
        const tv = CTRAVA(c); return `<div class="cl-col${tv ? ' trava' : ''}${t && f === t ? ' fim' : ''}${qrgb(c.q) ? ' cq' : ''}" data-i="${i}"${qrgb(c.q) ? ` style="--q:${qrgb(c.q)}"` : ''}><button type="button" class="cl-abre" data-t="${tv ? 'cnada' : 'cabre'}" data-i="${i}"${tv ? ' aria-disabled="true" aria-label="' + esc(c.n) + ': indisponível"' : ''}>${t && f === t ? `<span class="cl-taca" title="Coleção completa!">${CTROF('')}</span>` : ''}${cicone(c)}<span class="cl-ct"><b>${esc(c.n)}</b><span class="cl-tags">${ctags(c, 1)}</span><span class="cl-bar"><i style="width:${pct(f, t)}%"></i></span><small>${t && f === t ? '<b class="cl-ok">Completa!</b> ' : ''}${nbr(f)} / ${nbr(t)} (${pcb(f, t)}%)</small></span></button><button type="button" class="cl-mov" data-i="${i}" aria-label="Arrastar para mudar a ordem de ${esc(c.n)}" title="Segure e arraste para mudar a ordem">⠿</button><button type="button" class="cl-del" data-t="cdel" data-i="${i}" aria-label="Apagar a coleção ${esc(c.n)}" title="Apagar coleção">🗑</button><label class="cl-qdot" title="Cor da coleção" style="--c:${qrgb(c.q) ? 'rgb(' + qrgb(c.q) + ')' : 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)'}"><input type="color" class="clq" data-i="${i}" value="${hexrgb(c.q) ? c.q : '#4f8cff'}" aria-label="Escolher a cor da coleção ${esc(c.n)}"></label></div>` }).join('')}
      <button type="button" class="cl-col cl-nova" data-t="cnova">➕ Nova coleção</button></div>
      <p class="agn">Apagar uma coleção não apaga as marcações: se criar de novo, elas voltam. Coleções com as mesmas características mostram as mesmas marcações.</p>
      ${ABAS ? '<button type="button" class="link" data-t="cold">Ver no formato antigo (abas)</button>' : ''}<dialog id="cldlg" class="cl-dlg"></dialog>`;
    dof(); selo(); avisoBox(); carrasta(); setTimeout(evAviso, 60);
    try { const p = sessionStorage.getItem('dex-ver'); if (p) { sessionStorage.removeItem('dex-ver'); dmx('ver', p) } } catch (e) { }
  }
  /* arrastar pela alça ⠿ para mudar a ordem das coleções (dedo ou mouse) */
  function carrasta() {
    const box = document.querySelector('.cl-cols'); if (!box) return;
    box.addEventListener('pointerdown', e => {
      const hd = e.target.closest('.cl-mov'); if (!hd) return; e.preventDefault();
      const el = hd.closest('.cl-col'); el.classList.add('arr');
      const mv = ev => { const o = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.cl-col[data-i]'); if (o && o !== el) { const r = o.getBoundingClientRect(), depois = ev.clientY > r.top + r.height / 2 || (Math.abs(ev.clientY - (r.top + r.height / 2)) < r.height / 2 && ev.clientX > r.left + r.width / 2 && r.top === el.getBoundingClientRect().top); o.parentNode.insertBefore(el, depois ? o.nextSibling : o) } if (ev.clientY < 60) scrollBy(0, -12); else if (ev.clientY > innerHeight - 60) scrollBy(0, 12) };
      const fim = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim); el.classList.remove('arr');
        const nova = [...box.querySelectorAll('.cl-col[data-i]')].map(x => COLS[+x.dataset.i]); if (nova.some((c, k) => c !== COLS[k])) { COLS = nova; cguarda(); colList() } };
      addEventListener('pointermove', mv); addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
    });
  }

  /* tela 2: coleção aberta */
  function colView(topo) {
    const c = cview, l = citens(c), fundo = c.t === 'b', bq = dbusca(cq), [f, t] = cconta(c, l), fim = t > 0 && f === t;
    const fdv = fundo && cfv === 'fd', ffil = fundo && (cftipo || cfano), ANOS = fundo ? [...new Set([...finfo().values()].map(i => i.ano).filter(Boolean))].sort().reverse() : [];
    const vis = l.filter(x => (cfiltro === 'todos' || (cfiltro === 'tem') === ctem(c, x)) && (!ffil || (!cftipo || (cftipo === 'e') === !!x.ev) && (!cfano || x.ano === cfano)) && (!bq || bq(fundo ? [0, x.dex, x.nome + ' · ' + x.sub, x.dex] : BIT.get(x.k) || [])));
    const secs = fdv ? FFAMS.map(n => [n, l.filter(x => x.fam === n), vis.filter(x => x.fam === n)]).filter(s => s[2].length) : CREG.map(([n, a, b]) => [n, l.filter(x => x.dex >= a && x.dex <= b), vis.filter(x => x.dex >= a && x.dex <= b)]).filter(s => s[1].length && (!bq && !ffil || s[2].length));
    const fcards = v => { const g = new Map(); for (const x of v) { if (!g.has(x.f)) g.set(x.f, 0) } return [...g.keys()].map(fid => { const all = l.filter(y => y.f === fid && !y.nr), fe = all.filter(y => ctem(c, y)).length, fi = finfo().get(fid); return `<button type="button" class="cl-fb${all.length && fe === all.length ? ' ok' : ''}" data-t="cfundo" data-k="${fid}"><span class="cena"><img class="fb" src="img/f/b/${fid}.jpg" alt="" loading="lazy"><i>${fi.ev ? 'Especial' : 'Localização'}</i>${fi.novo ? '<em class="cl-novo">NOVO</em>' : ''}<span class="fpk">${[...new Map(all.map(y => [y.dex + (y.vr ? 'v' : ''), y])).values()].slice(0, 3).map(y => `<img src="${c.s ? y.img2 : y.img}" alt="" loading="lazy">`).join('')}</span></span><b>${esc(fi.nome)}</b><small>${fe} / ${all.length} Pokémon</small><span class="cl-bar"><i style="width:${pct(fe, all.length)}%"></i></span></button>` }).join('') };
    const novos = fundo ? (window.PKF || []).filter(f => (finfo().get(f[0]) || {}).novo) : [];
    const card = x => fundo
      ? cfcard(c, x)
      : `<button type="button" class="cl-pk${ctem(c, x) ? ' on' : ''}${x.nr ? ' nr' : ''}" data-t="cpk" data-k="${x.k}" aria-pressed="${ctem(c, x)}"${x.nr ? ' title="Ainda não chegou ao Pokémon GO"' : ''}><img src="${x.img}" alt="" loading="lazy"><small>#${x.dex}</small>${esc(x.nome)}${x.nr ? '<em class="cl-nl">Não lançado</em>' : ''}</button>`;
    const falta = vis.filter(x => !x.nr && !ctem(c, x)).length, temv = vis.filter(x => ctem(c, x)).length;
    $('trocas').innerHTML = `${vbar()}<div class="lh"><button type="button" class="cp" data-t="cvolta">← Minhas coleções</button><span class="dxst" id="dxst" aria-live="polite"></span></div>
      <div class="cl-cab">${cicone(c)}<div><h2>${esc(c.n)}</h2><div class="cl-tags">${ctags(c)}</div></div></div>
      <div class="cl-prog${fim ? ' fim' : ''}"><span class="cl-bar"><i id="clpb" style="width:${pct(f, t)}%"></i></span><span id="clpn">${nbr(f)} / ${nbr(t)} (${pcb(f, t, 2)}%)</span></div>
      ${LEITOR ? `<div class="cl-ltw in">${fundo ? `<button type="button" class="cl-lt" data-t="cmx" data-k="fundosLeitor"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="4"/><circle cx="12" cy="13" r="1.4" class="f"/><path d="M17.5 9h.01"/></svg><span>Ler fundos dos prints<small>Marca sozinho os fundos que você tem</small></span></button>` : `<button type="button" class="cl-lt" data-t="leitor"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="4"/><circle cx="12" cy="13" r="1.4" class="f"/><path d="M17.5 9h.01"/></svg><span>Ler prints da bolsa<small>Marca sozinho o que você tem</small></span></button>`}</div>` : ''}
      ${fim ? `<p class="dxfim">🏆 Coleção ${esc(c.n)} completa! Você pegou todos os ${t}.</p>` : ''}
      <div class="cl-acoes"><div class="cl-seg" role="group" aria-label="Mostrar">${[['todos', 'Todos'], ['tem', 'Tenho'], ['falta', 'Falta']].map(([k, n]) => `<button type="button" data-t="cfiltro" data-k="${k}" aria-pressed="${cfiltro === k}">${n}</button>`).join('')}</div>
      <div class="cl-ac4"><button type="button" class="cp" data-t="cbusca"><i class="acx">📋</i> <span>Copiar busca<span class="acl"> do jogo</span></span></button><button type="button" class="cp" data-t="cmx" data-k="falta"><i class="acx">📝</i> <span>O que falta</span></button><button type="button" class="cp" data-t="cmx" data-k="share"><i class="acx">📤</i> <span>Compartilhar</span></button><button type="button" class="cp" data-t="cmx" data-k="link"><i class="acx">🔗</i> <span>Mostrar para um amigo</span></button></div>${c.t === 'b' || campo({ ...c, s: c.s ? 0 : 1 }) ? `<button type="button" class="dxesp dxbri" data-t="cshiny" aria-pressed="${!!c.s}">✨ Brilhantes</button>` : ''}</div>
      <div class="cl-cores"><span>Cor do cartão</span><label class="cl-cor cl-livre${hexrgb(c.k) ? ' on' : ''}" title="Escolher outra cor" style="--c:${hexrgb(c.k) ? c.k : 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)'}"><input type="color" id="clcor" value="${hexrgb(c.k) ? c.k : '#ff7a00'}" aria-label="Escolher outra cor para o cartão"></label></div>
      ${fundo ? `<div class="cl-fvis"><div class="cl-seg" role="group" aria-label="Ver">${[['pk', 'Por Pokémon'], ['fd', 'Por fundo']].map(([k, n]) => `<button type="button" data-t="cfv" data-k="${k}" aria-pressed="${cfv === k}">${n}</button>`).join('')}</div><select id="clano" class="cl-ano" aria-label="Ano do fundo"><option value="">Ano</option>${ANOS.map(a => `<option${a === cfano ? ' selected' : ''}>${a}</option>`).join('')}</select><div class="cl-seg" role="group" aria-label="Tipo de fundo">${[['', 'Todos'], ['l', 'Localização'], ['e', 'Especial']].map(([k, n]) => `<button type="button" data-t="cftipo" data-k="${k}" aria-pressed="${cftipo === k}">${n}</button>`).join('')}</div></div>` : ''}
      <input id="clq" type="search" class="cl-q" placeholder="Buscar: nome, #número ou vários (1, 4, 7, 152-160)" aria-label="Buscar na coleção" value="${esc(cq)}" autocomplete="off">
      ${bq && vis.length ? `<div class="dxacts"><button type="button" class="wa" data-t="cvarios" data-v="1"${falta ? '' : ' disabled'}>Marcar ${falta === vis.length ? 'os' : 'os que faltam dos'} ${vis.length}</button>${temv ? `<button type="button" class="cp" data-t="cvarios" data-v="0">Desmarcar ${temv}</button>` : ''}</div>` : ''}
      ${fundo ? '<p class="agn">Fundos de localidade (cidades, estádios, eventos presenciais) e fundos especiais (eventos, temporadas, Dia Comunitário). Cada card é um Pokémon com um desses fundos. Toque para marcar; a bolinha mostra a versão brilhante.</p>' + (novos.length ? `<details class="cl-novos"><summary>🆕 ${novos.length} ${novos.length > 1 ? 'fundos novos' : 'fundo novo'} nos últimos 14 dias</summary><p>${novos.map(f => esc(f[1]) + ' (' + l.filter(x => x.f === f[0]).length + ' Pokémon)').join(' · ')}</p></details>` : '') : '<p class="agn">Toque nos Pokémon para marcar ou desmarcar. Salva sozinho. Os de borda tracejada ainda não chegaram ao Pokémon GO.</p>'}
      <div class="cl-chips">${secs.map(([n]) => `<button type="button" class="cl-chip" data-t="cvai" data-k="${n}">${n}</button>`).join('')}</div>
      <div class="${SHM.has(campo(c)) ? 'cl-sh' : ''}">${secs.map(([n, all, v]) => { const [fr, tr] = cconta(c, all), fe = cfech.has(n);
        return `<section class="cl-reg" id="clr-${n}"><div class="cl-rh">${fdv ? `<img class="cl-ri cl-rf" src="img/f/q/${(all[0] || {}).f}.jpg" alt="" loading="lazy">` : `<img class="cl-ri" src="img/reg/${n.toLowerCase()}.${n === 'Paldea' ? 'svg' : 'webp'}?v=3" alt="">`}<div><b>${n}</b><small>${nbr(fr)} / ${nbr(tr)} (${pcb(fr, tr, 2)}%)</small> <button type="button" class="cl-link" data-t="ctudo" data-k="${n}">${tr && fr === tr ? 'Desmarcar tudo' : 'Selecionar tudo'}</button>${fundo ? '' : `<button type="button" class="cl-link cl-mt" data-t="cmeta" data-k="${n}" aria-pressed="${(c.mt || []).includes(n)}" title="Fixar como meta na lista de coleções">${(c.mt || []).includes(n) ? '🎯 É meta' : '🎯 Virar meta'}</button>`}<button type="button" class="cl-link" data-t="cdobra" data-k="${n}" aria-expanded="${!fe}">${fe ? 'Ver mais ↓' : 'Ver menos ↑'}</button></div></div>
          ${fe ? '' : v.length ? fdv ? `<div class="cl-gridfb">${fcards(v)}</div>` : `<div class="${fundo ? 'cl-gridf' : 'cl-grid'}" ${ccorgrade(c)}>${v.map(card).join('')}</div>` : '<p class="agn">Nada aqui com esse filtro.</p>'}</section>` }).join('') || '<p class="agn">Nenhum Pokémon aqui.</p>'}</div><dialog id="cldlg" class="cl-dlg"></dialog>`;
    cview.l = l; cview.vis = vis; cview.secs = secs; ctopo();
    if (topo) scrollTo(0, $('trocas').getBoundingClientRect().top + scrollY - 70);
  }
  /* barra das regiões grudada logo abaixo do cabeçalho do site; destaca a região que está na tela */
  let cgr = [];
  const ctopo = () => { cgr = [...document.querySelectorAll('body *')].filter(e => !e.closest('.cl-chips,.subir,.cl-toast,dialog') && /fixed|sticky/.test(getComputedStyle(e).position)); cmede() };
  const cmede = () => { let b = 0; for (const e of cgr) { const r = e.getBoundingClientRect(); if (r.height && r.top <= 2 && r.bottom > 0 && r.height < innerHeight / 3) b = Math.max(b, r.bottom) } document.documentElement.style.setProperty('--cltopo', Math.round(b) + 'px'); return b };
  /* vai até a região; no fim confere e corrige (imagem que carrega no caminho muda a altura) */
  const cpula = s => { const alvo = () => Math.max(0, s.getBoundingClientRect().top + scrollY - cfaixa()); let ok = 0; scrollTo({ top: alvo(), behavior: 'smooth' }); const fim = () => { if (ok++) return; removeEventListener('scrollend', fim); const y = alvo(); if (Math.abs(y - scrollY) > 4) scrollTo({ top: y }) }; addEventListener('scrollend', fim); setTimeout(fim, 1500) };
  const cfaixa = () => { const ch = document.querySelector('.cl-chips'); return cmede() + (ch ? ch.offsetHeight : 0) + 8 };
  addEventListener('scroll', () => {
    const ch = document.querySelector('.cl-chips'); if (!ch) return; const y = cfaixa() + 4; let at = null;
    for (const s of document.querySelectorAll('.cl-reg')) if (s.getBoundingClientRect().top <= y) at = s.id.slice(4);
    for (const b of ch.children) { const on = b.dataset.k === at; if ((b.getAttribute('aria-current') === 'true') !== on) { b.setAttribute('aria-current', on); if (on) ch.scrollTo({ left: b.offsetLeft - (ch.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }) } }
  }, { passive: true });
  const credesenha = () => { const y = scrollY; colView(); scrollTo(0, y) };
  function creg(s) {
    const e = s && (c => c && c[1])((cview.secs || []).find(x => 'clr-' + x[0] === s.id)); if (!e) return;
    const [fr, tr] = cconta(cview, e), sm = s.querySelector('.cl-rh small'), bt = s.querySelector('[data-t=ctudo]');
    if (sm) sm.textContent = `${fr} / ${tr} (${pct(fr, tr, 2)}%)`; if (bt) bt.textContent = tr && fr === tr ? 'Desmarcar tudo' : 'Selecionar tudo';
  }
  function cprog() {
    const c = cview, [f, t] = cconta(c, c.l); if ($('clpb')) $('clpb').style.width = pct(f, t) + '%'; if ($('clpn')) $('clpn').textContent = `${nbr(f)} / ${nbr(t)} (${pcb(f, t, 2)}%)`;
    queueMicrotask(() => selo());
  }

  /* janela: nova coleção */
  const CNOME = c => [CTIPOS.find(t => t[0] === c.t)[1], c.s && (/s$/.test(CTIPOS.find(t => t[0] === c.t)[1]) ? 'Brilhantes' : 'Brilhante'), c.h && (c.s ? '100% (Shundo)' : '100% (Hundo)'), c.z && '0% (Nundo)', c.m && c.m.toUpperCase(), cmulti(c.t) && !c.u && c.g && 'com gênero', cmulti(c.t) && c.u && '(espécies)'].filter(Boolean).join(' ');
  function cjanela() {
    const d = $('cldlg'), mu = cmulti(nv.t), ok = !!campo(nv);
    d.innerHTML = `<form method="dialog" class="cl-dl" data-f="cnova"><button type="button" class="cl-x" data-t="cfecha" aria-label="Fechar">×</button><h2>Nova coleção</h2>
      <h3>Tipo de coleção</h3><div class="cl-tipos">${CTIPOS.map(([k, n, breve]) => `<button type="button" class="cl-tipo" data-t="ctipo" data-k="${k}" aria-pressed="${nv.t === k}"${breve || CAL && !CALTP.includes(k) ? ' disabled' : ''}>${CICO[k]}${n}${breve ? '<em>em breve</em>' : ''}</button>`).join('')}</div>
      ${mu ? `<h3>Modo Pokédex</h3><div class="cl-modos"><button type="button" class="cl-modo" data-t="cmodo" data-k="0" aria-pressed="${!nv.u}"><span class="cl-ab"><i>A</i><i>B</i><i>C</i></span>Multivariante</button><button type="button" class="cl-modo" data-t="cmodo" data-k="1" aria-pressed="${!!nv.u}"><span class="cl-ab"><i>A</i></span>Não variante</button></div>
      <p class="cl-expl">${nv.u ? 'Uma de cada espécie (as 1025), igual ao contador da Pokédex do jogo.' : 'Formas, regionais e variações (Unown, Vivillon, Castform...) aparecem todas. O total não bate com o contador do jogo.'}</p>` : ''}
      <h3>Outras características</h3>
      <div class="cl-opts">${true ? `<label class="cl-sw">✨ Brilhante<input type="checkbox" data-k="s"${nv.s ? ' checked' : ''}></label>` : ''}
      ${'nolp'.includes(nv.t) ? `<label class="cl-sw">${nv.s ? '🌟 100% (Shundo)' : '💯 100% (Hundo)'}<input type="checkbox" data-k="h"${nv.h ? ' checked' : ''}></label>${'pl'.includes(nv.t) ? '' : `<label class="cl-sw">${nv.s ? '⚫ 0% brilhante (Nundo)' : '⚫ 0% (Nundo)'}<input type="checkbox" data-k="z"${nv.z ? ' checked' : ''}></label>`}
      <div class="cl-sw cl-full">Tamanho<span class="cl-seg2">${[['', 'Todos'], ['xxl', 'XXL'], ['xxs', 'XXS']].map(([k, n]) => `<button type="button" data-t="ctam" data-k="${k}" aria-pressed="${(nv.m || '') === k}"${CAL && k ? ' disabled' : ''}>${n}</button>`).join('')}</span></div>` : ''}
      ${mu && !nv.u ? `<label class="cl-sw">♀♂ Gênero (fêmeas separadas)<input type="checkbox" data-k="g"${nv.g ? ' checked' : ''}></label>` : ''}
      </div>${ok ? '' : '<p class="err">Essa combinação não existe no jogo.</p>'}
      <h3>Nome da coleção</h3><input type="text" id="clnome" maxlength="30" placeholder="${esc(CNOME(nv))}" value="${esc(nv.n || '')}">
      <div class="cl-fim"><button type="button" class="wa" data-t="ccria"${ok ? '' : ' disabled'}>Criar coleção</button></div></form>`;
    if (!d.open) d.showModal();
  }
  /* liga uma característica e desliga as que não combinam com ela */
  function cswitch(k, v) {
    nv.n = $('clnome').value; nv[k] = v ? (k === 'm' ? v : 1) : 0;
    if (v && k === 'h') nv.z = 0; if (v && k === 'z') nv.h = 0;
    if (v && !campo(nv)) for (const o of ['s', 'h', 'z', 'm']) if (o !== k && !('hz'.includes(k) && o === 's' || k === 's' && 'hz'.includes(o))) nv[o] = 0;
    if (v && !campo(nv)) for (const o of ['s', 'h', 'z', 'm']) if (o !== k) nv[o] = 0;
    cjanela();
  }
  function cclick(t, b) {
    const k = b.dataset.k;
    if (t === 'cabre') { cview = { ...COLS[+b.dataset.i] }; cvi = +b.dataset.i; cfiltro = 'todos'; cftipo = ''; cfano = ''; cfech = new Set(); cq = ''; colView(1) }
    else if (t === 'cvolta') { cview = null; colList(); scrollTo(0, $('trocas').getBoundingClientRect().top + scrollY - 70) }
    else if (t === 'cdel') { const c = COLS[+b.dataset.i]; if (COLS.length > 1 && confirm(`Apagar a coleção "${c.n}"? As marcações não são apagadas: se criar de novo, elas voltam.`)) { COLS.splice(+b.dataset.i, 1); cguarda(); colList() } else if (COLS.length === 1) ctoast('Precisa ficar pelo menos uma coleção') }
    else if (t === 'ctred') { trv = TREINADOR.ler(DXE.av); trjanela() }
    else if (t === 'ctrop') { const g = b.dataset.g; trnivel(); trv[g] = g === 's' ? +k : k; trpatch() }
    else if (t === 'ctrsalva') { trnivel(); const c = trcod(trv); if (!c) return; DXE.av = c; $('cldlg').close(); cguarda(); colList(); ctoast('Treinador salvo!'); if (mine && mine.av !== c) store.badges({ av: c }).then(() => { mine.av = c }, () => { }) }
    else if (t === 'cnova') { nv = { t: 'n' }; cjanela() }
    else if (t === 'cfecha') $('cldlg').close();
    else if (t === 'ctipo') { nv.n = $('clnome').value; nv = { t: k, n: nv.n }; cjanela() }
    else if (t === 'cmodo') { nv.n = $('clnome').value; nv.u = +k; cjanela() }
    else if (t === 'ctam') cswitch('m', k);
    else if (t === 'ccria') {
      const c = { ...nv, n: $('clnome').value.trim() || CNOME(nv) }; delete c.vis; delete c.l; for (const o in c) if (!c[o]) delete c[o]; c.n = c.n || CNOME(nv);
      COLS.push(c); if (cenc().length > 1500) { COLS.pop(); return ctoast('Chegou no limite de coleções. Apague uma para criar outra.') }
      $('cldlg').close(); cguarda(); colList(); ctoast('Coleção criada!');
    }
    else if (t === 'ccor') { cview.k = k; if (k) COLS[cvi].k = k; else delete COLS[cvi].k; cguarda(); credesenha() }
    else if (t === 'cqcor') { cview.q = k; if (k) COLS[cvi].q = k; else delete COLS[cvi].q; cguarda(); credesenha() }
    else if (t === 'cfiltro') { cfiltro = k; credesenha() }
    else if (t === 'cmx') dmx(k);
    else if (t === 'cmeta') { const m = new Set(COLS[cvi].mt || []); if (m.has(k)) m.delete(k); else { if (COLS.reduce((s, c) => s + (c.mt || []).length, 0) >= 6) return ctoast('Até 6 metas. Tire uma para fixar outra.'); m.add(k) } if (m.size) COLS[cvi].mt = [...m]; else delete COLS[cvi].mt; cview.mt = COLS[cvi].mt; cguarda(); credesenha(); ctoast(m.has(k) ? '🎯 Meta fixada na lista de coleções' : 'Meta removida') }
    else if (t === 'cmetavai' && CTRAVA(COLS[+b.dataset.i])) { }
    else if (t === 'cmetavai') { cview = { ...COLS[+b.dataset.i] }; cvi = +b.dataset.i; cfiltro = 'todos'; cfech = new Set(); cq = ''; colView(1); setTimeout(() => { const s = $('clr-' + k); if (s) scrollTo(0, s.getBoundingClientRect().top + scrollY - 120) }, 60) }
    else if (t === 'cfv') { cfv = k; try { localStorage.setItem('fundos-vista', k) } catch (e) { } credesenha() }
    else if (t === 'cftipo') { cftipo = k; credesenha() }
    else if (t === 'cfundo') cfundoDlg(+k);
    else if (t === 'cshiny') { cview.s = cview.s ? 0 : 1; credesenha() }
    else if (t === 'cvai') { const s = $('clr-' + k); if (s) cpula(s) }
    else if (t === 'cdobra') { cfech.has(k) ? cfech.delete(k) : cfech.add(k); credesenha() }
    else if (t === 'ctudo' || t === 'cvarios') {
      const c = cview, r = CREG.find(x => x[0] === k), l = (t === 'ctudo' ? c.l.filter(x => r && !(c.t === 'b' && cfv === 'fd') ? x.dex >= r[1] && x.dex <= r[2] : x.fam === k) : c.vis).filter(x => !x.nr || ctem(c, x));
      const v = t === 'cvarios' ? b.dataset.v === '1' : !l.every(x => ctem(c, x)), m = l.filter(x => ctem(c, x) !== v);
      if (m.length > 30 && !confirm((v ? 'Marcar ' : 'Desmarcar ') + m.length + ' Pokémon?')) return;
      if (c.t === 'b' && v && (FS(c).size + m.length) * 20 / 6 > FMAX) return ctoast('Chegou no limite de fundos marcados.');
      m.forEach(x => cpoe(c, x, v)); cguarda(); credesenha();
    }
    else if (t === 'cpk') {
      const c = cview, key = c.t === 'b' ? k : +k, x = c.l.find(y => y.k === key); if (!x) return;
      const v = !ctem(c, x); if (c.t === 'b' && v && (FS(c).size + 1) * 20 / 6 > FMAX) return ctoast('Chegou no limite de fundos marcados.');
      cpoe(c, x, v); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); cprog(); cguarda(); creg(b.closest('.cl-reg'));
      if (cfiltro !== 'todos' && !b.closest('dialog')) b.remove();
    }
    else if (t === 'cbusca') { const l = cview.vis; if (!l.length) return ctoast('Nada para copiar com esse filtro'); cidioma(en => { const s = cbusca(cview, l, en); (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => ctoast(en ? 'Copied! Paste it in the Pokémon search' : 'Copiado! Cole na busca da bolsa do jogo'), () => prompt('Copie o texto:', s)) }) }
    else if (t === 'cold') { dold = true; dexPage() }
    else if (t === 'cnovo') { dold = false; dexPage() }
    else return false;
    return true;
  }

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
      <header><div><h3>${avsvg(p.av, 1.5)}${esc(p.nick)}${me ? ' <small>(você)</small>' : ''}</h3>${bdlinha(p)}<p>${p.code.replace(/(\d{4})(?=\d)/g, '$1 ')}</p></div><button class="cp" data-t="copy" data-code="${p.code}">Copiar código</button></header>
      ${give.length && take.length ? `<p class="note">Combina com você! Tem ${names(give)} e procura ${names(take)}.</p>` : give.length ? `<p class="note">Tem o que você procura: ${names(give)}.</p>` : take.length ? `<p class="note">Procura o que você tem: ${names(take)}.</p>` : ''}${dx.length ? `<p class="note dexn">Tem para a sua Living Dex: ${names(dx)}.</p>` : ''}
      <div class="t2"><div>${list('Tem para trocar', p.have, give)}</div><div>${list('Procura', p.want, take)}</div></div></article>`).join('')
      || `<p class="note">${w ? 'Ninguém tem nem procura isso ainda.' : 'Ninguém se cadastrou ainda. Crie a primeira lista!'}</p>`;
  }
  /* badges do perfil (conquistas da Living Dex) */
  const BDG = [['pp','🌱','Primeiros passos','Marcar o primeiro Pokémon'],['c1','📘','Colecionador','100 na Normal'],['s50','✨','Brilho no olhar','50 brilhantes'],['h1','💯','Hundo!','Primeiro 100%'],['z1','🎲','Nundo!','Primeiro 0%'],['kt','🏠','Kanto completo','Os 151 de Kanto na Normal'],['f10','🖼️','Fotógrafo','10 fundos'],['o50','🟣','Lado sombrio','50 sombrosos'],['p50','🤍','Purificador','50 purificados'],['l50','🍀','Sorte grande','50 sortudos'],['fa30','🎭','Desfile de trajes','30 Fantasias'],['g20','🐘','Gigantões','20 XXL'],['q20','🐭','Miudinhos','20 XXS'],['r50','🌍','Viajante','50 regionais'],['d50','⚡','Força Dinamax','50 Dinamax'],['b1','💎','Shundo!','Primeiro brilhante 100%'],['k1','🌑','Nundo brilhante','Primeiro brilhante 0%'],['c5','📗','Pokédex de respeito','500 na Normal'],['h50','🔥','Coleção de Hundos','50 Pokémon 100%'],['u10','💠','Mega brilho','10 Megas brilhantes'],['t1','🏆','Primeiro troféu','Completar uma coleção'],['s300','🌟','Caçador de brilhantes','300 brilhantes'],['c10','📕','Quase lá','1.000 na Normal'],['f50','📸','Fotógrafo profissional','50 fundos'],['gx','🌋','Gigantes','Todos os Gigantamax'],['rg','🗺️','Volta ao mundo','Todos os regionais'],['mg','🧬','Mestre Mega','Todos os Megas'],['t5','🥇','Estante cheia','5 troféus'],['s1k','🌠','Lenda brilhante','1.000 brilhantes'],['dx','📚','Pokédex completa','Coleção Normal completa'],['t10','🏛️','Museu','10 troféus'],['lnd','👑','Lenda do SavyGO','Todas as coleções']];
  const BDM = Object.fromEntries(BDG.map(b => [b[0], b]));
  const bdl = p => (p.bd || '').split(',').filter(c => BDM[c]);
  const bdtop = p => bdl(p).includes(p.bx) ? p.bx : '';
  const bdlinha = p => { const l = bdl(p); const t = BDM[bdtop(p)]; if (!t) return ''; return `<button type="button" class="tbd" data-t="tbd" data-n="${esc(l.map(c => BDM[c][1] + ' ' + BDM[c][2]).join(' · '))}" title="Conquistas da Living Dex"><b>${t[1]} ${t[2]}</b></button>`; };
  let bdT = 0, BXL = null;
  const ctr = () => COLS ? COLS.filter(c => { const [f, t] = cconta(c); return t && f === t }).length : 0;
  const bdsync = () => { if (!store.me) return; clearTimeout(bdT); bdT = setTimeout(async () => { try { if (!COLS) return; const D = await dmais(), bd = D.badges(DAPI), tr = ctr(); let cur = mine; if (!cur) { cur = await store.meGet(); if (!cur) return } const bx = bd.split(',').includes(cur.bx) ? cur.bx : ''; BXL = bx; if ((cur.bd || '') === bd && (cur.bx || '') === bx && (cur.tr | 0) === tr) return; await store.badges({ bd, bx, tr }); if (mine) Object.assign(mine, { bd, bx, tr }) } catch (e) { } }, 4000) };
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
      else if (view === 'dex' && store.me && dcget()) page();
      else $('trocas').innerHTML = '<h2>Trocas</h2><p class="note">Não deu para carregar. Confira sua internet e tente de novo.</p><button class="link" data-t="retry">Tentar de novo</button>';
    }
  }

  const root = $('trocas');
  root.addEventListener('change', e => { const q = e.target.closest('input.clq'); if (q && COLS) { COLS[+q.dataset.i].q = q.value; cguarda(); colList() } });
  root.addEventListener('change', e => { if (e.target.id === 'clano' && cview) { cfano = e.target.value; credesenha() } });
  root.addEventListener('change', e => { if (e.target.id === 'clcor' && cview) { cview.k = e.target.value; COLS[cvi].k = e.target.value; cguarda(); credesenha() } });
  root.addEventListener('change', e => { const w = e.target.closest('.cl-sw input'); if (w && nv) cswitch(w.dataset.k, w.checked) });
  root.addEventListener('input', e => {
    if (e.target.id === 'clq') { const v = e.target.value; cq = v; credesenha(); const q = $('clq'); if (q) { q.focus(); q.setSelectionRange(v.length, v.length) } return }
    if (e.target.dataset.add) suggest(e.target.dataset.add, e.target.value);
    if (e.target.dataset.fq && pick) { const v = e.target.value; fundos(v); const i = $('fp-' + pick.side).querySelector('[data-fq]'); i.focus(); i.setSelectionRange(v.length, v.length) }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.fq) e.preventDefault(); if (e.key === 'Enter' && e.target.dataset.add) { e.preventDefault(); const b = $('s-' + e.target.dataset.add).querySelector('button'); if (b) b.click() } });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.target.dataset.f === 'cnova') { const c = e.target.querySelector('[data-t=ccria]'); if (!c.disabled) cclick('ccria', c); return }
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
    if (t.startsWith('c') && cclick(t, b)) return;
    if (t === 'push') pushOn(b);
    else if (t === 'dxfecha') { fx = ofertas().map(osig); try { localStorage.setItem('dex-fecha', JSON.stringify(fx)) } catch (x) { } dof(); selo() }
    else if (t === 'pushx') { try { localStorage.setItem('dex-pushx', '1') } catch (x) { } avisoBox() }
    else if (t === 'leitor') {
      /* leitor de prints (leitor.js): devolve as marcações [modalidade, bit] já revisadas pela pessoa */
      if (window.Leitor && DX) window.Leitor.abre({ PD, spr, marca: l => { let n = 0; for (const [m, x] of l) if (DX[m] && !tem(DX[m], x)) { DX[m][x >> 3] |= 1 << (x & 7); n++ } if (n) { if (cview) credesenha(); else if ($('dxgrid')) dgrid(); else colList(); dsujo = true; dsalva() } return n } });
    }
    else if (t === 'desp') { desp = !desp; try { localStorage.setItem('dex-esp', desp ? '1' : '0') } catch (x) { } b.setAttribute('aria-pressed', desp); dgrid() }
    else if (t === 'dmod') { dm = 'eyu'.includes(dm) && 'dxt'.includes(k) ? BRI[k] : k; root.querySelectorAll('[data-t=dmod]').forEach(x => x.setAttribute('aria-selected', x === b)); dgrid() }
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
    else if (t === 'tbd') ctoast(b.dataset.n);
    else if (t === 'copy') { try { await navigator.clipboard.writeText(code); b.textContent = 'Copiado!' } catch (x) { b.textContent = 'Não deu' } setTimeout(() => b.textContent = 'Copiar código', 1800) }
    else if (t === 'remove' && confirm('Apagar seu cadastro das Trocas?')) { try { await store.remove(); DX = null; draft = null; $('tform').innerHTML = ''; await load(); page() } catch (x) { $('terr').textContent = 'Não deu para apagar. Tente de novo.' } }
  });
  /* ao abrir o site, já confere se tem troca para a dex (para o aviso no botão Living Dex) */
  if (store.ready() && store.me) setTimeout(() => load().catch(() => { }), 1200);
  return { draw };
})();
