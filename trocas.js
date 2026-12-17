/* Aba Trocas: cada pessoa cadastra o que tem e o que procura.
   Dados no Firestore: grupos/{hash da senha}/trocas/{código} é público para quem tem a senha;
   donos/{código} guarda o PIN e ninguém consegue ler. As regras ficam no console do Firebase. */
window.Trocas = (() => {
  const $ = i => document.getElementById(i), MAX = 40;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const PK = window.PKT || [], NAME = new Map(PK.map(([n, i]) => [i, n])), PIC = new Map(PK.filter(x => x[2]).map(x => [x[1], x]));
  /* trajes e formas usam os ícones do jogo; os outros, os do PokeAPI */
  const spr = ([i, s]) => { const p = PIC.get(i); return p && p[2].startsWith('img/') ? p[2] + '.png' : `img/t/${i}${s && (!p || p[3]) ? 's' : ''}.png` };
  const label = ([i, s]) => NAME.get(i) + (s ? ' Brilhante' : '');
  const key = x => x[0] + (x[1] ? 's' : '');

  const store = (() => {
    const V = 'https://www.gstatic.com/firebasejs/12.0.0/';
    const CFG = { apiKey: 'AIzaSyDhVx6WtT-M--oFC86Qlouqr7p-BozvjSM', authDomain: 'calendariosavygo.firebaseapp.com', projectId: 'calendariosavygo', appId: '1:671764548792:web:4668e32ef277ab8551384d' };
    const get = k => { try { return localStorage.getItem('trocas-' + k) || '' } catch (e) { return '' } };
    const set = (k, v) => { try { v ? localStorage.setItem('trocas-' + k, v) : localStorage.removeItem('trocas-' + k) } catch (e) { } };
    let g = get('grupo'), fs, db, uid, on;
    const open = () => on = on || (async () => {
      const [a, b, c] = await Promise.all(['app', 'auth', 'firestore-lite'].map(x => import(V + 'firebase-' + x + '.js')));
      const app = a.initializeApp(CFG), auth = b.getAuth(app);
      await auth.authStateReady();
      uid = (auth.currentUser || (await b.signInAnonymously(auth)).user).uid; fs = c; db = c.getFirestore(app);
    })().catch(e => { on = null; throw e });
    const ref = (c, id) => fs.doc(db, 'grupos', g, c, id);
    const list = async () => {
      await open();
      const s = await fs.getDocs(fs.query(fs.collection(db, 'grupos', g, 'trocas'), fs.orderBy('at', 'desc'), fs.limit(300)));
      const un = l => Array.isArray(l) ? l.map(x => [parseInt(x, 10), /s$/.test(x) ? 1 : 0]) : [];
      return s.docs.map(d => ({ ...d.data(), uid: d.id, code: d.id, have: un(d.data().have), want: un(d.data().want) }));
    };
    const own = (code, pin) => fs.setDoc(ref('donos', code), { uid, pin });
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
      remove: async () => { await open(); const c = get('eu'); await fs.deleteDoc(ref('trocas', c)); await fs.deleteDoc(ref('donos', c)); set('eu', '') }
    };
  })();

  let all = [], mine = null, draft = null, q = '';
  const clean = p => ({
    uid: p.uid, nick: String(p.nick || '').slice(0, 20), code: String(p.code || '').replace(/\D/g, '').slice(0, 12),
    ...Object.fromEntries(['have', 'want'].map(k => [k, (p[k] || []).filter(x => NAME.has(x[0])).slice(0, MAX)]))
  });
  const load = async () => { all = (await store.list()).map(clean); mine = all.find(p => p.uid === store.me) || null };

  const chip = (x, ed, hit) => `<li class="${hit ? 'hit' : ''}"><img src="${spr(x)}" alt="" loading="lazy"><span>${esc(label(x))}</span>${ed ? `<button type="button" data-t="shiny" data-k="${key(x)}" aria-pressed="${!!x[1]}" aria-label="${esc(NAME.get(x[0]))} Brilhante">★</button><button type="button" data-t="del" data-k="${key(x)}" aria-label="Tirar ${esc(label(x))}">×</button>` : ''}</li>`;

  function gate(msg = '') {
    $('trocas').innerHTML = `<h2>Trocas</h2><p>Veja quem do grupo quer trocar Pokémon e coloque a sua lista.</p>
    <form class="tf" data-f="gate"><label for="tp">Senha do grupo</label><input id="tp" type="text" autocomplete="off" autocapitalize="none" required><p class="err" role="alert">${msg}</p><button class="agd">Entrar</button><p class="agn">A senha está no grupo do WhatsApp. Você só digita uma vez neste aparelho.</p></form>`;
  }
  function page() {
    $('trocas').innerHTML = `<div class="lh"><h2>Trocas</h2><button class="agd" data-t="edit">${mine ? 'Editar minha lista' : 'Criar minha lista'}</button></div>${mine ? '' : '<button class="link" data-t="rec">Já tenho cadastro em outro aparelho</button>'}
    <div id="tform"></div>
    <label class="tsl" for="tq">Buscar Pokémon ou treinador</label><input id="tq" type="search" placeholder="Ex.: Lapras" value="${esc(q)}"><div id="twall" aria-live="polite"></div>`;
    $('tq').oninput = e => { q = e.target.value; wall() };
    wall();
  }
  function wall() {
    const w = norm(q.trim()), has = (l, x) => l.some(y => key(y) === key(x));
    const rows = all.map(p => {
      const me = mine && p.uid === mine.uid;
      const give = mine && !me ? p.have.filter(x => has(mine.want, x)) : [], take = mine && !me ? p.want.filter(x => has(mine.have, x)) : [];
      return { p, me, give, take, n: me ? 9 : give.length && take.length ? 3 : give.length ? 2 : take.length ? 1 : 0 };
    }).filter(({ p }) => !w || norm(p.nick).includes(w) || [...p.have, ...p.want].some(x => norm(label(x)).includes(w))).sort((a, b) => b.n - a.n);
    const names = l => l.map(x => esc(label(x))).join(', ');
    const list = (t, l, hits) => `<h4>${t}</h4>${l.length ? `<ul class="tl">${l.map(x => chip(x, 0, hits.includes(x) || w && norm(label(x)).includes(w))).join('')}</ul>` : '<p class="agn">Nada na lista.</p>'}`;
    $('twall').innerHTML = rows.map(({ p, me, give, take }) => `<article class="tc${me ? ' me' : ''}">
      <header><div><h3>${esc(p.nick)}${me ? ' <small>(você)</small>' : ''}</h3><p>${p.code.replace(/(\d{4})(?=\d)/g, '$1 ')}</p></div><button class="cp" data-t="copy" data-code="${p.code}">Copiar código</button></header>
      ${give.length && take.length ? `<p class="note">Combina com você! Tem ${names(give)} e procura ${names(take)}.</p>` : give.length ? `<p class="note">Tem o que você procura: ${names(give)}.</p>` : take.length ? `<p class="note">Procura o que você tem: ${names(take)}.</p>` : ''}
      <div class="t2"><div>${list('Tem para trocar', p.have, give)}</div><div>${list('Procura', p.want, take)}</div></div></article>`).join('')
      || `<p class="note">${w ? 'Ninguém tem nem procura isso ainda.' : 'Ninguém se cadastrou ainda. Crie a primeira lista!'}</p>`;
  }
  function form() {
    const side = (k, t) => `<fieldset><legend>${t}</legend><input type="search" data-add="${k}" placeholder="Digite o nome do Pokémon" aria-label="${t}: buscar Pokémon" autocomplete="off"><div class="sug" id="s-${k}"></div><ul class="tl ed" id="l-${k}"></ul></fieldset>`;
    $('tform').innerHTML = `<form class="tf wide" data-f="save"><div class="t2"><p><label for="tn">Seu nick no jogo</label><input id="tn" maxlength="20" required value="${esc(draft.nick)}"></p><p><label for="tk">Código de treinador</label><input id="tk" inputmode="numeric" maxlength="16" placeholder="0000 0000 0000" required ${mine ? 'readonly' : ''} value="${draft.code.replace(/(\d{4})(?=\d)/g, '$1 ')}"></p></div>${mine ? '' : `<p style="margin-top:14px"><label for="tpin">Crie um PIN de 4 a 8 números</label><input id="tpin" inputmode="numeric" maxlength="8" autocomplete="off" required></p><p class="agn">Guarde o PIN. Com ele você edita sua lista em outro aparelho. Não use o do banco nem o do celular.</p>`}
    <div class="t2">${side('have', 'Tenho para trocar')}${side('want', 'Estou procurando')}</div><p class="agn">Busque também por traje: Pikachu chapéu, Eevee flores, natalino. Toque na estrela para marcar como Brilhante. Míticos ficam de fora porque quase nenhum pode ser trocado no jogo.</p><p class="err" id="terr" role="alert"></p>
    <div class="act"><button class="wa">Salvar</button><button type="button" class="cp" data-t="cancel">Cancelar</button></div>${mine ? '<button type="button" class="link" data-t="remove">Apagar meu cadastro</button>' : ''}</form>`;
    chips();
  }
  function recover() {
    $('tform').innerHTML = `<form class="tf" data-f="rec"><label for="rk">Código de treinador</label><input id="rk" inputmode="numeric" maxlength="16" required><label for="rp" style="margin-top:12px">Seu PIN</label><input id="rp" inputmode="numeric" maxlength="8" autocomplete="off" required><p class="err" id="terr" role="alert"></p><div class="act"><button class="wa">Recuperar</button><button type="button" class="cp" data-t="cancel">Cancelar</button></div><p class="agn">Esqueceu o PIN? Peça no grupo para apagarem o cadastro antigo.</p></form>`;
    $('rk').focus();
  }
  const chips = () => ['have', 'want'].forEach(k => $('l-' + k).innerHTML = draft[k].map(x => chip(x, 1)).join(''));
  function suggest(k, v) {
    const w = norm(v.trim());
    $('s-' + k).innerHTML = w.length < 2 ? '' : PK.filter(([n]) => { const m = norm(n); return w.split(/\s+/).every(y => m.includes(y)) }).sort((a, b) => norm(b[0]).startsWith(w) - norm(a[0]).startsWith(w) || !!a[2] - !!b[2]).slice(0, 120)
      .map(([n, i]) => `<button type="button" data-t="add" data-k="${k}" data-i="${i}"><img src="${spr([i, 0])}" alt="" loading="lazy">${esc(n)}</button>`).join('') || '<p class="agn">Não achei. Confira o nome.</p>';
  }
  async function draw() {
    if (!store.ready()) return gate();
    if (!$('twall')) $('trocas').innerHTML = '<h2>Trocas</h2><p>Carregando as listas...</p>';
    if ($('tform') && $('tform').innerHTML) return;
    try { await load(); page() } catch (e) {
      if (e.code === 'permission-denied') { store.leave(); gate('A senha do grupo mudou. Digite a nova.') }
      else $('trocas').innerHTML = '<h2>Trocas</h2><p class="note">Não deu para carregar. Confira sua internet e tente de novo.</p><button class="link" data-t="retry">Tentar de novo</button>';
    }
  }

  const root = $('trocas');
  root.addEventListener('input', e => { if (e.target.dataset.add) suggest(e.target.dataset.add, e.target.value) });
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.add) { e.preventDefault(); const b = $('s-' + e.target.dataset.add).querySelector('button'); if (b) b.click() } });
  root.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target.dataset.f, b = e.target.querySelector('button.agd,button.wa'); if (b.disabled) return;
    if (f === 'gate') {
      b.disabled = true; b.textContent = 'Entrando...';
      try { if (await store.enter($('tp').value)) draw(); else gate('Senha errada. Confira no grupo.') } catch (x) { gate('Não deu para conectar. Tente de novo.') }
      return;
    }
    if (f === 'rec') {
      b.disabled = true;
      try { await store.recover($('rk').value.replace(/\D/g, ''), $('rp').value.trim()); $('tform').innerHTML = ''; await load(); page() }
      catch (x) { b.disabled = false; $('terr').textContent = 'Código ou PIN não confere.' }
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
    if (t === 'edit') { draft = JSON.parse(JSON.stringify(mine || { nick: '', code: '', have: [], want: [] })); delete draft.uid; form(); $('tn').focus() }
    else if (t === 'rec') recover();
    else if (t === 'retry') draw();
    else if (t === 'cancel') { draft = null; $('tform').innerHTML = '' }
    else if (t === 'add') {
      const l = draft[k], x = [+i, 0], inp = root.querySelector(`[data-add=${k}]`);
      if (l.length >= MAX) $('terr').textContent = `O limite é de ${MAX} Pokémon por lista.`; else if (!l.some(y => key(y) === key(x))) l.push(x);
      inp.value = ''; suggest(k, ''); chips(); inp.focus();
    }
    else if (t === 'del' || t === 'shiny') {
      const side = b.closest('ul').id.slice(2), l = draft[side], n = l.findIndex(x => key(x) === k);
      if (t === 'del') l.splice(n, 1); else { const x = [l[n][0], l[n][1] ? 0 : 1]; if (!l.some(y => key(y) === key(x))) l[n] = x }
      chips();
    }
    else if (t === 'copy') { try { await navigator.clipboard.writeText(code); b.textContent = 'Copiado!' } catch (x) { b.textContent = 'Não deu' } setTimeout(() => b.textContent = 'Copiar código', 1800) }
    else if (t === 'remove' && confirm('Apagar seu cadastro das Trocas?')) { try { await store.remove(); draft = null; $('tform').innerHTML = ''; await load(); page() } catch (x) { $('terr').textContent = 'Não deu para apagar. Tente de novo.' } }
  });
  return { draw };
})();
