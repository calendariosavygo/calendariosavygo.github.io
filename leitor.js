/* Leitor de prints da bolsa do Pokémon GO (Living Dex): acha os cards pela barra verde de PS, recorta cada Pokémon,
   lê os ícones (brilhante, sombroso, purificado, sortudo, Dinamax, Gigantamax) e compara com os ícones oficiais do jogo.
   Tudo no aparelho: os prints não saem dele. Depois da revisão, marca na Living Dex. */
window.Leitor = (() => {
  const BIN = 'leitor.bin?v=02c676dc';
const LC = (() => {
  const COL = [0.184, 0.5, 0.816];
  const isBar = (d, W, x, y) => { const i = (y * W + x) * 4; return d[i + 1] > 200 && d[i] < 150 && d[i + 2] > 150 && d[i + 2] < 205 };
  /* barras: em cada coluna, linhas onde a barra verde aparece inteira (centro e as duas pontas) */
  function barras(im) {
    const W = im.width, H = im.height, d = im.data, out = [];
    COL.forEach((cf, col) => {
      const x = Math.round(cf * W), e = Math.round(0.055 * W); let prev = false;
      for (let y = 0; y < H; y++) { const b = isBar(d, W, x, y) && isBar(d, W, x - e, y) && isBar(d, W, x + e, y); if (b && !prev) out.push({ col, yb: y }); prev = b }
    });
    return out;
  }
  /* topo da lista: abaixo da barra de busca (a faixa cinza-esverdeada do "Search") */
  function topoLista(im) {
    const W = im.width, H = im.height, d = im.data, x = Math.round(0.5 * W);
    let fim = 0; for (let y = 0; y < H * 0.25; y++) { const i = (y * W + x) * 4; if (d[i] > 205 && d[i] < 235 && d[i + 1] > 220 && d[i + 2] > 195 && d[i + 2] < 225 && d[i + 1] - d[i + 2] > 8) fim = y }
    return fim;
  }
  const conta = (im, x0, y0, x1, y1, f) => { const W = im.width, d = im.data; let n = 0; x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(W, Math.round(x1)); y1 = Math.min(im.height, Math.round(y1)); for (let y = y0; y < y1; y++)for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; if (f(d[i], d[i + 1], d[i + 2])) n++ } return n };
  /* ícones do card, em frações da largura da tela (W) */
  function icones(im, cx, yb) {
    const W = im.width, a = (f, x0, y0, x1, y1) => conta(im, cx + x0 * W, yb + y0 * W, cx + x1 * W, yb + y1 * W, f) / (W * W / 1e4);
    const brilho = a((r, g, b) => r < 60 && g < 120 && b > 80 && b - r > 45, -0.11, -0.25, -0.02, -0.18);
    const sombra = a((r, g, b) => r > 170 && r < 225 && g > 120 && g < 185 && b > 205 && b - g > 45, -0.14, -0.16, -0.04, -0.05);
    const purif = a((r, g, b) => r < 160 && g > 200 && b > 205 && b - r > 60, -0.14, -0.16, -0.04, -0.05);
    const rosa = (r, g, b) => r > 170 && r - g > 40 && b - g > 15 && r >= b - 10;
    const dyna = a((r, g, b) => rosa(r, g, b) && g > 150, -0.02, -0.33, 0.14, -0.17);
    const gmax = a((r, g, b) => rosa(r, g, b) && g <= 150, -0.02, -0.33, 0.14, -0.17);
    const ouro = (r, g, b) => r > 215 && g > 185 && b > 100 && r - b > 25 && r >= g - 5 && g >= b;
    const sortudo = a(ouro, -0.11, -0.27, -0.05, -0.19);
    return { brilho, sombra, purif, dyna, gmax, sortudo };
  }
  const fundo = (r, g, b) => r > 205 && g > 225 && b > 205 || g >= 222 && b >= 215 && r >= 150 && g >= b - 12;
  function pontua(p, d, m, G, ignora) {
    let e = 0, n = 0;
    for (let i = 0; i < G * G; i++) {
      if (!m[i] || ignora && ignora[i]) continue; const j = i * 4, fg = !fundo(p[j], p[j + 1], p[j + 2]);
      if (d[j + 3] > 127) { const df = Math.abs(p[j] - d[j]) + Math.abs(p[j + 1] - d[j + 1]) + Math.abs(p[j + 2] - d[j + 2]); e += fg ? df : Math.max(df, 120); n++ }
      else if (fg) { e += 180; n++ }
    }
    return n ? e / n : 999;
  }

  /* caixa do Pokémon no card: pixels que não são fundo, fora dos ícones e do texto do CP */
  const texto = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 70;
  function caixa(im, cx, yb, ic) {
    ic = ic || icones(im, cx, yb); const temX = ic.dyna > 1.2 || ic.gmax > 1.2, temOuro = ic.sortudo > 15;
    const W = im.width, d = im.data, X0 = Math.round(cx - 0.15 * W), X1 = Math.round(cx + 0.15 * W), Y0 = Math.round(yb - 0.335 * W), Y1 = Math.round(yb - 0.058 * W);
    const gw = X1 - X0, gh = Y1 - Y0, m = new Uint8Array(gw * gh);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; if (fundo(r, g, b)) continue;
      const u = (x - cx) / W, v = (y - yb) / W;
      if (v > -0.165 && (u < -0.045 || u > 0.055)) continue;
      if (v < -0.235 && texto(r, g, b)) continue;
      if (u < -0.01 && u > -0.12 && v > -0.27 && v < -0.16 && b - r > 25 && g < b + 10 && r < 170) continue;
      if (u > 0.05 && v < -0.24 && r > 190 && r - b > 50 && g > 120) continue;
      if (r > 230 && g > 185 && b < 175 && b > 40 && (u < -0.1 || u > 0.1)) continue;
      if (temOuro && r > 215 && g > 185 && b > 80 && r - b > 30) continue;
      if (r > 170 && r - g > 40 && b - g > 15 && u > -0.02 && v < -0.17) continue;
      if (temX && u > -0.03 && v < -0.13 && r > 175 && r - g > 18 && b - g > 4) continue;
      m[(y - Y0) * gw + x - X0] = 1;
    }
    /* manchas ligadas (8 vizinhos); fica a maior e as que encostam nela */
    const lab = new Int32Array(gw * gh), info = []; let id = 0; const st = [];
    for (let p = 0; p < m.length; p++) { if (!m[p] || lab[p]) continue; id++; let n = 0, a0 = 1e9, b0 = 1e9, a1 = -1, b1 = -1; st.push(p); lab[p] = id;
      while (st.length) { const q = st.pop(), qx = q % gw, qy = (q / gw) | 0; n++; if (qx < a0) a0 = qx; if (qx > a1) a1 = qx; if (qy < b0) b0 = qy; if (qy > b1) b1 = qy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue; const o = ny * gw + nx; if (m[o] && !lab[o]) { lab[o] = id; st.push(o) } } }
      info.push({ n, a0, b0, a1, b1 }) }
    if (!info.length) return null;
    const big = info.reduce((x, y) => y.n > x.n ? y : x); if (big.n < 30) return null;
    const mg = Math.round(0.02 * W); let [a0, b0, a1, b1] = [big.a0, big.b0, big.a1, big.b1];
    for (const c of info) if (c !== big && c.n >= 6 && c.a1 >= a0 - mg && c.a0 <= a1 + mg && c.b1 >= b0 - mg && c.b0 <= b1 + mg) { a0 = Math.min(a0, c.a0); b0 = Math.min(b0, c.b0); a1 = Math.max(a1, c.a1); b1 = Math.max(b1, c.b1) }
    return [X0 + a0, Y0 + b0, X0 + a1 + 1, Y0 + b1 + 1];
  }
  /* desenha a caixa num quadrado GxG, centralizada, sem distorcer */
  function encaixa(src, bx, G) {
    const [x0, y0, x1, y1] = bx, w = x1 - x0, h = y1 - y0, k = G / Math.max(w, h), dw = w * k, dh = h * k;
    const c2 = document.createElement('canvas'); c2.width = c2.height = G * 4; const x2 = c2.getContext('2d'); x2.imageSmoothingQuality = 'high'; x2.drawImage(src, x0, y0, w, h, (G - dw) * 2, (G - dh) * 2, dw * 4, dh * 4);
    const c = document.createElement('canvas'); c.width = c.height = G; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c2, 0, 0, G, G);
    return { d: x.getImageData(0, 0, G, G).data, ar: w / h };
  }
  return { caixa, encaixa, barras, topoLista, icones, pontua, COL };
})();
  /* ---- referências: ícones oficiais do GO reduzidos a 16x16 (leitor.bin, baixado só quando o leitor é usado) ---- */
  let DB = null;
  async function carrega() {
    if (DB) return DB;
    const r = await fetch(BIN); if (!r.ok) throw new Error('bin');
    const buf = new Uint8Array(await r.arrayBuffer()), dv = new DataView(buf.buffer), G = buf[0], n = dv.getUint16(1, true), N = G * G, list = [];
    let o = 3;
    for (let k = 0; k < n; k++) {
      const v = dv.getUint16(o, true), ar = Math.exp(buf[o + 2] / 50 - 2.5), d = new Uint8Array(N * 4); o += 3;
      for (let i = 0; i < N; i++) { const w = dv.getUint16(o, true); o += 2; d[i * 4] = (w >> 11 << 3) + 4; d[i * 4 + 1] = ((w >> 5 & 63) << 2) + 2; d[i * 4 + 2] = ((w & 31) << 3) + 4 }
      for (let i = 0; i < N; i += 8) { const b = buf[o++]; for (let j = 0; j < 8; j++) d[(i + j) * 4 + 3] = b >> j & 1 ? 255 : 0 }
      list.push({ bit: v & 0x7fff, sh: v >> 15, ar, d });
    }
    return DB = { G, list, M: new Uint8Array(N).fill(1) };
  }
  const abre = f => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); ok(i) }; i.onerror = () => { URL.revokeObjectURL(u); no() }; i.src = u });
  /* um print: reduz para 590 px de largura (a escala em que o leitor foi ajustado), acha os cards e reconhece cada um */
  async function lePrint(f) {
    const img = await abre(f), W = 590, H = Math.round(img.height * W / img.width);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
    const im = x.getImageData(0, 0, W, H), topo = LC.topoLista(im), { G, list, M } = DB, out = [];
    for (const b of LC.barras(im)) {
      if (b.yb - 0.30 * W < topo) continue;
      const cx = LC.COL[b.col] * W, ic = LC.icones(im, cx, b.yb), bx = LC.caixa(im, cx, b.yb, ic); if (!bx) continue;
      const e = LC.encaixa(c, bx, G), sh = ic.brilho > 1.2 ? 1 : 0, la = Math.log(e.ar);
      const sc = [], sf = new Float32Array(list.length).fill(Infinity); list.forEach((r, k) => { if (r.sh === sh && ROW.has(r.bit)) { const v = LC.pontua(e.d, r.d, M, G) + 60 * Math.abs(la - Math.log(r.ar)); sf[k] = v; sc.push([v, r.bit]) } });
      sc.sort((a, b) => a[0] - b[0]);
      const alt = []; for (const [, bit] of sc) { if (!alt.includes(bit)) alt.push(bit); if (alt.length >= 6) break }
      const t = document.createElement('canvas'), p = 4, w = bx[2] - bx[0] + p * 2, h = bx[3] - bx[1] + p * 2, k = 64 / Math.max(w, h); t.width = Math.round(w * k); t.height = Math.round(h * k);
      t.getContext('2d').drawImage(c, bx[0] - p, bx[1] - p, w, h, 0, 0, t.width, t.height);
      const s2 = sc.find(s => ROW.get(s[1])[3] !== ROW.get(sc[0][1])[3]), duvida = sc[0][0] > 150 || (s2 ? s2[0] - sc[0][0] : 99) < 6;
      /* as notas de todos os candidatos só ficam guardadas nos duvidosos (a ordem da Pokédex usa depois): economiza memória com muitos prints */
      out.push({ sf: duvida ? sf : null, yb: b.yb, col: b.col, bit: alt[0], alt, crop: t.toDataURL('image/jpeg', .8), duvida,
        tg: { sh, so: ic.sombra > 3 ? 1 : 0, pu: ic.purif > 3 && ic.sombra <= 3 ? 1 : 0, lu: ic.sortudo > 15 ? 1 : 0, dy: ic.dyna > 1.2 && ic.dyna >= ic.gmax ? 1 : 0, gm: ic.gmax > 1.2 && ic.gmax > ic.dyna ? 1 : 0 } });
    }
    /* na ordem de leitura: linha por linha, da esquerda para a direita */
    return out.sort((a, b) => Math.abs(a.yb - b.yb) > 8 ? a.yb - b.yb : a.col - b.col);
  }

  /* bolsa ordenada por número: em todos os prints, na ordem, a Pokédex só cresce. Um duvidoso entre dois confiáveis
     (ex.: entre dois Butterfree) só pode ser algo da faixa entre eles: o melhor dessa faixa vira a escolha (segue com "confira") */
  function ordem(cs) {
    const L = DB.list, dx = L.map(e => ROW.has(e.bit) ? ROW.get(e.bit)[3] : -1), conf = cs.map(c => c.duvida ? 0 : ROW.get(c.bit)[3]), cd = conf.filter(Boolean);
    let ok = 0; for (let i = 1; i < cd.length; i++) if (cd[i] >= cd[i - 1]) ok++;
    if (cd.length < 4 || ok < (cd.length - 1) * 0.85) return;
    cs.forEach((c, i) => {
      if (!c.duvida) return; let a = 0, b = 0;
      for (let j = i - 1; j >= 0 && !a; j--) a = conf[j]; for (let j = i + 1; j < cs.length && !b; j++) b = conf[j];
      if (!a) a = Math.max(1, b - 3); if (!b) b = a + 3; if (!a || b < a || b - a > 30) return;
      let best = -1; for (let k = 0; k < L.length; k++) if (c.sf[k] < Infinity && dx[k] >= a && dx[k] <= b && (best < 0 || c.sf[k] < c.sf[best])) best = k;
      if (best >= 0) { const v = L[best].bit; c.alt = [v, ...c.alt.filter(x => x !== v)].slice(0, 6); c.bit = v }
    });
  }

  /* ---- para onde vai cada Pokémon reconhecido ---- */
  let X = null, ROW = new Map(), ITENS = [];
  const TAG = [['sh', '✨', 'Brilhante'], ['so', '🟣', 'Sombroso'], ['pu', '⚪', 'Purificado'], ['lu', '🍀', 'Sortudo'], ['dy', '🔴', 'Dinamax'], ['gm', '🔺', 'Gigantamax']];
  function destinos(r, t) {
    if (r[5] === 'c') return t.sh ? [['f', r[0]], ['sf', r[0]]] : [['f', r[0]]];
    if (r[5] === 't' || r[5] === 'u') { const o = X.PD.find(x => x[5] === (t.sh ? 'u' : 't') && x[1] === r[1]); return o ? [[o[5], o[0]]] : [] }
    const esp = r[5] === 'r' ? X.PD.find(x => x[1] === r[3]) || r : r, out = [];
    if (t.dy || t.gm) {
      const kd = t.gm ? 'x' : 'd', l = X.PD.filter(x => x[5] === kd && x[3] === r[3]), m = l.find(x => kd === 'd' ? x[6] === r[1] : true) || l[0];
      if (m) { const o = t.sh ? X.PD.find(x => x[5] === (kd === 'd' ? 'e' : 'y') && x[3] === m[3] && (kd === 'x' || x[6] === m[6])) : m; if (o) out.push([t.sh ? (kd === 'd' ? 'e' : 'y') : kd, o[0]]) }
      return out;
    }
    if (t.so) out.push(['o', esp[0]]); else if (t.pu) out.push(['p', esp[0]]); else if (t.lu) out.push(['l', r[0]]);
    if (t.sh && out.length) out.push([{ o: 'v', p: 'w', l: 'sl' }[out[0][0]], out[0][1]]);
    if (t.sh) out.push(['s', r[0]]); else if (!out.length) out.push(['n', r[0]]);
    return out;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const img = (bit, sh) => { const r = ROW.get(bit); return X.spr(['d', 'e'].includes(r[5]) ? [r[6], sh] : [r[1], sh]) };
  const dlg = () => { let d = document.getElementById('leitor'); if (!d) { d = document.createElement('dialog'); d.id = 'leitor'; d.setAttribute('aria-labelledby', 'ltt'); document.body.appendChild(d); d.addEventListener('click', clique); d.addEventListener('input', busca) } return d };
  const DICAS = `<h2 id="ltt">📷 Ler prints da bolsa</h2>
    <p>O site reconhece os Pokémon dos seus prints aqui mesmo no aparelho (as imagens não são enviadas) e mostra tudo para você conferir antes de marcar.</p>
    <p class="note">⚠️ Importante: na bolsa, ordene pelo <b>número da Pokédex</b> antes de tirar os prints, e tire os prints de cima para baixo, rolando a lista. É a ordem que faz o site acertar os difíceis.</p>
    <ol class="ltd"><li>Na bolsa do jogo, toque em ordenar e escolha <b>Número</b> (pode usar a busca, ex.: <b>brilhante</b> ou <b>sombroso</b>, se quiser só uma parte).</li>
    <li>Deixe a grade com <b>3 colunas</b>, sem zoom.</li><li>Role devagar e tire os prints. Pode repetir Pokémon de um print para o outro: o site junta.</li>
    <li>Sem menus, avisos ou teclado por cima da lista.</li><li>100%, 0%, XXL e XXS não aparecem na bolsa: marque à mão depois.</li></ol>
    <p class="agn">Trajes muito novos podem ainda não ser reconhecidos; aí é só marcar à mão.</p>
    <div class="lta"><label class="wa ltf">📷 Escolher prints<input type="file" accept="image/*" multiple hidden data-l="arq"></label><button type="button" class="cp" data-l="fecha">Cancelar</button></div>`;
  async function abreLeitor(ctx) {
    X = ctx; ROW = new Map(ctx.PD.map(r => [r[0], r])); const d = dlg(); d.innerHTML = DICAS; d.showModal();
    d.querySelector('[data-l=arq]').onchange = e => ler([...e.target.files]);
  }
  /* enquanto lê: o Pikachu corre pela barra até o treinador de boné vermelho (desenho simples, não é arte oficial) e, no fim, pula nos braços dele */
  const PELE = '#f2c39b', CAP = '#d62828';
  /* de lado, olhando para o Pikachu (para a esquerda), braços esticados */
  const LADO = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M24 33L8 27" stroke="#d9a57e" stroke-width="5" stroke-linecap="round"/><rect x="18" y="45" width="7" height="10" rx="2" fill="#2b3a55"/><rect x="25" y="45" width="7" height="10" rx="2" fill="#24314a"/><rect x="16" y="28" width="18" height="18" rx="6" fill="#1e5fbf"/><rect x="16" y="28" width="4" height="18" fill="#f4f4f4"/><path d="M21 33L5 31" stroke="' + PELE + '" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="19" r="10" fill="' + PELE + '"/><path d="M36 18l3 4-4-1zM35 23l3 3-4 0z" fill="#222"/><path d="M16 17q1-11 11-11t10 11z" fill="' + CAP + '"/><path d="M17 16H8q-1 3 3 3h7z" fill="' + CAP + '"/><circle cx="20" cy="20" r="1.4" fill="#222"/><path d="M18 24q2 2 4.5 0" stroke="#222" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>';
  /* de frente para a tela, com o Pikachu no colo (os braços ficam por cima da imagem do Pikachu) */
  const FRENTE = '<svg viewBox="0 0 48 56" aria-hidden="true"><rect x="13" y="28" width="22" height="18" rx="6" fill="#1e5fbf"/><rect x="15" y="28" width="4" height="18" fill="#f4f4f4"/><rect x="29" y="28" width="4" height="18" fill="#f4f4f4"/><rect x="15" y="45" width="7" height="10" rx="2" fill="#2b3a55"/><rect x="26" y="45" width="7" height="10" rx="2" fill="#2b3a55"/><circle cx="24" cy="19" r="10" fill="' + PELE + '"/><path d="M13 17q1-11 11-11t11 11z" fill="' + CAP + '"/><path d="M15 16.5q9-3 18 0v2q-9-2.5-18 0z" fill="#b51f1f"/><path d="M20 12a4 3 0 0 1 8 0z" fill="#fff"/><path d="M18.5 20.5q2-2 4 0M25.5 20.5q2-2 4 0" stroke="#222" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M20 24q4 4 8 0z" fill="#8a2b2b"/><path d="M14 18l-3 4 4-1zM34 18l3 4-4-1z" fill="#222"/></svg>';
  const BRACOS = '<svg class="ltbr" viewBox="0 0 48 56" aria-hidden="true"><path d="M13 31q0 12 11 10M35 31q0 12-11 10" stroke="' + PELE + '" stroke-width="5" stroke-linecap="round" fill="none"/></svg>';
  const CORRIDA = `<div class="ltrun" aria-hidden="true"><div class="ltpista"><div class="dxp ltp"><i id="ltb"></i></div><img id="ltpk" src="img/go/25.webp" alt=""></div><span class="ltash" id="ltash"><span class="ltlado">${LADO}</span><span class="ltfrente">${FRENTE}<img src="img/go/25.webp" alt="">${BRACOS}</span><b id="ltcor">❤️</b></span></div>`;
  const anda = f => { const p = Math.max(0, Math.min(1, f)) * 100; const b = document.getElementById('ltb'), k = document.getElementById('ltpk'); if (b) b.style.width = p + '%'; if (k) k.style.left = p + '%' };
  const chega = () => new Promise(r => { anda(1); const k = document.getElementById('ltpk'), a = document.getElementById('ltash'), c = document.getElementById('ltcor');
    setTimeout(() => { if (k) k.classList.add('abraco') }, 350); setTimeout(() => { if (k) k.style.visibility = 'hidden'; if (a) a.classList.add('chegou'); if (c) c.classList.add('on') }, 850); setTimeout(r, 2300) });
  async function ler(fs) {
    const d = dlg(); if (!fs.length) return;
    d.innerHTML = `<h2 id="ltt">Lendo os prints…</h2>${CORRIDA}<p class="agn" id="ltn">Baixando as referências…</p>`;
    try { await carrega() } catch (e) { d.innerHTML = `<h2 id="ltt">Ler prints da bolsa</h2><p class="note">Não deu para baixar as referências. Confira a internet e tente de novo.</p><div class="lta"><button type="button" class="cp" data-l="fecha">Fechar</button></div>`; return }
    const vis = new Map(), todos = []; let sem = 0;
    fs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.lastModified - b.lastModified);
    for (let i = 0; i < fs.length; i++) {
      if (!d.open) return;
      document.getElementById('ltn').textContent = `Print ${i + 1} de ${fs.length}`; anda(i / fs.length);
      await new Promise(r => setTimeout(r, 0));
      let l = []; try { l = await lePrint(fs[i]) } catch (e) { }
      if (!l.length) sem++;
      todos.push(...l);
    }
    ordem(todos);
    for (const it of todos) { delete it.sf; const k = it.bit + TAG.map(([t]) => it.tg[t]).join(''); const v = vis.get(k); if (v) { v.n++; if (!it.duvida) v.duvida = false } else vis.set(k, { ...it, n: 1 }) }
    ITENS = [...vis.values()].sort((a, b) => b.duvida - a.duvida || ROW.get(a.bit)[3] - ROW.get(b.bit)[3]);
    await chega(); if (!d.open) return;
    ITENS.sem = sem; LISTA = false; revisa();
  }
  /* resultado: já vem tudo preenchido; um botão confirma tudo. A lista para ajustar fica escondida, para quem quiser */
  let LISTA = false;
  const NOMES = { n: ['normal', 'normais'], s: ['brilhante', 'brilhantes'], o: ['sombroso', 'sombrosos'], p: ['purificado', 'purificados'], l: ['sortudo', 'sortudos'], f: ['fantasia', 'fantasias'], d: ['Dinamax', 'Dinamax'], x: ['Gigantamax', 'Gigantamax'], e: ['Dinamax brilhante', 'Dinamax brilhantes'], y: ['Gigantamax brilhante', 'Gigantamax brilhantes'], v: ['sombroso brilhante', 'sombrosos brilhantes'], w: ['purificado brilhante', 'purificados brilhantes'], sl: ['sortudo brilhante', 'sortudos brilhantes'], sf: ['fantasia brilhante', 'fantasias brilhantes'] };
  function revisa(aberto) {
    if (aberto != null) LISTA = true;
    const d = dlg(), vivos = ITENS.filter(x => !x.fora), n = vivos.length, dv = vivos.filter(x => x.duvida).length, cont = {};
    for (const x of vivos) for (const [k] of destinos(ROW.get(x.bit), x.tg)) cont[k] = (cont[k] || 0) + 1;
    const res = Object.keys(NOMES).filter(k => cont[k]).map(k => `<li><b>${cont[k]}</b> ${NOMES[k][cont[k] > 1 ? 1 : 0]}</li>`).join('');
    d.innerHTML = `<h2 id="ltt">${n ? 'Pronto para marcar' : 'Nenhum Pokémon encontrado'}</h2>
      ${n ? `<p>Li os prints e preenchi sozinho: <b>${n}</b> Pokémon diferentes.</p><ul class="ltres">${res}</ul>` : '<p>Não achei Pokémon nesses prints. Confira se são da bolsa, em 3 colunas, sem nada por cima.</p>'}
      ${ITENS.sem && n ? `<p class="agn">${ITENS.sem > 1 ? ITENS.sem + ' prints' : '1 print'} sem nenhum Pokémon reconhecido.</p>` : ''}
      ${dv ? `<p class="agn">Em ${dv} eu não tenho certeza (selo <span class="ltq">confira</span>). Se quiser, veja na lista antes de confirmar.</p>` : ''}
      ${n ? `<button type="button" class="link ltver" data-l="lista" aria-expanded="${LISTA}">${LISTA ? 'Esconder a lista' : `Ver e ajustar a lista (${n})`}</button>` : ''}
      ${LISTA && n ? `<p class="agn">Toque num Pokémon para trocar ou ajustar; no × para tirar.</p><div class="ltg">${ITENS.map((it, i) => it.fora ? '' : card(it, i, aberto === i)).join('')}</div>` : ''}
      <div class="lta">${n ? '<button type="button" class="wa ltok" data-l="ok">✅ Confirmar e marcar tudo</button>' : ''}<button type="button" class="cp" data-l="fecha">${n ? 'Cancelar' : 'Fechar'}</button></div>`;
    if (aberto != null) { const e = d.querySelector('.lto'); if (e) e.scrollIntoView({ block: 'nearest' }) }
  }
  function card(it, i, aberto) {
    const r = ROW.get(it.bit), tags = TAG.filter(([t]) => it.tg[t]).map(([, e, n]) => `<span title="${n}">${e}</span>`).join('');
    const ed = aberto ? `<div class="lto"><p>É outro? Toque no certo:</p><div class="ltalt">${it.alt.map(b => `<button type="button" data-l="alt" data-i="${i}" data-b="${b}" aria-pressed="${b === it.bit}"><img src="${img(b, it.tg.sh)}" alt=""><span>${esc(ROW.get(b)[2])}</span></button>`).join('')}</div>
      <input type="search" data-l="q" data-i="${i}" placeholder="Ou busque pelo nome ou número" aria-label="Buscar Pokémon" autocomplete="off"><div class="ltalt" id="ltr"></div>
      <p>Marcas:</p><div class="ltt">${TAG.map(([t, e, n]) => `<button type="button" class="dxesp" data-l="tg" data-i="${i}" data-k="${t}" aria-pressed="${!!it.tg[t]}">${e} ${n}</button>`).join('')}</div>
      <button type="button" class="cp" data-l="pronto">Pronto</button></div>` : '';
    return `<div class="ltc${it.duvida ? ' ltdv' : ''}${aberto ? ' on' : ''}"><button type="button" class="ltx" data-l="tira" data-i="${i}" aria-label="Tirar ${esc(r[2])}">×</button>
      <button type="button" class="ltm" data-l="abre" data-i="${i}"><span class="ltim"><img src="${it.crop}" alt="Recorte do print"><img src="${img(it.bit, it.tg.sh)}" alt=""></span>
      <b>${esc(r[2])}</b><small>#${r[3]} ${tags}${it.n > 1 ? ` · ${it.n}x` : ''}</small>${it.duvida ? '<span class="ltq">confira</span>' : ''}</button>${ed}</div>`;
  }
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function busca(e) {
    const q = e.target.closest('[data-l=q]'); if (!q) return;
    const i = +q.dataset.i, it = ITENS[i], s = norm(q.value.trim()), n = +s.replace('#', '');
    const l = !s ? [] : X.PD.filter(r => !'dxeyu'.includes(r[5] || '-') && (n ? r[3] === n : norm(r[2]).includes(s))).slice(0, 12);
    document.getElementById('ltr').innerHTML = l.map(r => `<button type="button" data-l="alt" data-i="${i}" data-b="${r[0]}"><img src="${img(r[0], it.tg.sh)}" alt=""><span>${esc(r[2])}</span></button>`).join('');
  }
  function clique(e) {
    const b = e.target.closest('[data-l]'); if (!b || b.dataset.l === 'q' || b.dataset.l === 'arq') return;
    const { l } = b.dataset, i = +b.dataset.i, it = ITENS[i], d = dlg();
    if (l === 'fecha') d.close();
    else if (l === 'abre') revisa(d.querySelector('.ltc.on [data-l=abre]') === b ? null : i);
    else if (l === 'pronto') revisa();
    else if (l === 'lista') { LISTA = !LISTA; revisa() }
    else if (l === 'tira') { it.fora = true; revisa() }
    else if (l === 'alt') { it.bit = +b.dataset.b; it.duvida = false; revisa(i) }
    else if (l === 'tg') { const k = b.dataset.k; it.tg[k] = it.tg[k] ? 0 : 1; if (it.tg[k]) { if (k === 'so') it.tg.pu = 0; if (k === 'pu') it.tg.so = 0; if (k === 'dy') it.tg.gm = 0; if (k === 'gm') it.tg.dy = 0 } it.duvida = false; revisa(i) }
    else if (l === 'ok') {
      const marcas = ITENS.filter(x => !x.fora).flatMap(x => destinos(ROW.get(x.bit), x.tg)), novos = X.marca(marcas);
      d.innerHTML = `<h2 id="ltt">Pronto!</h2><p><b>${novos}</b> marcação(ões) nova(s) na sua Living Dex. ${marcas.length - novos ? `${marcas.length - novos} já estavam marcadas ou se repetiam.` : ''}</p><p class="agn">Lembre de marcar à mão 100%, 0%, XXL e XXS.</p><div class="lta"><button type="button" class="wa" data-l="fecha">Fechar</button></div>`;
    }
  }
  return { abre: abreLeitor, teste: async (PD, fs) => { X = { PD }; ROW = new Map(PD.map(r => [r[0], r])); await carrega(); const t = []; for (const f of fs) t.push(...await lePrint(f)); ordem(t); return t } };
})();
