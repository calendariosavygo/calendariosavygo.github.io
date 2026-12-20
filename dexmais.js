/* Living Dex: recursos extras (estatísticas, conquistas, backup, o que falta, compartilhar, dex de amigo, fundos pelo leitor).
   Só é baixado quando a pessoa usa um deles: o resto do site não fica mais pesado. Recebe de trocas.js o objeto A com o que precisa. */
window.DexMais = (() => {
  const css = `.dmx{max-width:min(560px,94vw);width:100%;border:0;border-radius:18px;padding:18px;background:var(--card,#13233a);color:inherit;box-shadow:0 20px 60px #0009}
.dmx::backdrop{background:#0a1220cc}.dmx h2{font:800 22px "Baloo 2",sans-serif;margin:0 0 8px}.dmx h3{font:800 16px "Baloo 2",sans-serif;margin:16px 0 6px}
.dmx .dmf{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}.dmx .dmx-x{position:absolute;top:10px;right:12px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer}
.dmr{display:grid;grid-template-columns:minmax(0,175px) minmax(36px,1fr) auto;gap:8px;align-items:center;margin:5px 0;font-size:14px}.dmr b{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dmb{height:9px;border-radius:9px;background:#ffffff1f;overflow:hidden}.dmb i{display:block;height:100%;background:linear-gradient(90deg,#1fbf7a,#4fd1a5);border-radius:9px}.dmb.ok i{background:linear-gradient(90deg,#f5c542,#ffdf7e)}
.dmc{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.dmc>div{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;border:2px solid var(--line,#2a3d57);font-size:13px;line-height:1.2}.dmc>div.on{border-color:#f5c542;background:linear-gradient(120deg,#f5c54233,transparent)}.dmrk{list-style:none;margin:0;padding:0;display:grid;gap:6px}.dmrk li{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;border:2px solid var(--line,#2a3d57);border-left:6px solid var(--tm,var(--line,#2a3d57))}.dmpl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 10px}.dmpl span{display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 4px;border-radius:12px;border:2px solid var(--line,#2a3d57);border-top:5px solid var(--tm);text-align:center}.dmpl img{width:34px;height:34px;object-fit:contain}.dmpl b{font-size:14px}.dmpl small{font-size:11px;opacity:.85}.dmrk li.eu{border-color:#f5c542}.dmrk .ps{width:30px;text-align:center;font-weight:800;font-size:18px}.dmrk .nm{flex:1;min-width:0}.dmrk .nm b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dmrk small{display:block;font-size:11px;opacity:.8}.dmrk .nr{text-align:right;font-weight:800}.dmc>div.on{cursor:pointer}.dmc>div.bx{box-shadow:0 0 0 2px #f5c542,0 0 14px #f5c54288}.dmc>div:not(.on){opacity:.55;filter:grayscale(1)}.dmc span{font-size:22px}.dmc small{display:block;opacity:.8;font-size:11px}
.dmg{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px;max-height:52vh;overflow:auto;padding:2px}.dmg>div{position:relative;text-align:center;font-size:11px;padding:4px;border-radius:10px;border:2px solid var(--line,#2a3d57)}.dmg img{width:100%;aspect-ratio:1;object-fit:contain}.dmg .a{border-color:#4fd1a5}.dmg .b{border-color:#ff8fab}
.dmx select,.dmx textarea{width:100%;font:inherit;padding:8px;border-radius:10px;border:2px solid var(--line,#2a3d57);background:var(--bg,#0c1a2b);color:inherit}.dmx textarea{min-height:180px}
.dmx .dmseg{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.dmx .dmseg button{flex:1;min-width:110px}.dmx .dmseg button[aria-pressed=true]{background:#1c6b55;border-color:#4fd1a5;color:#fff}
.dmfd{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:6px 0 12px}.dmfd label{display:flex;gap:6px;align-items:center;font-size:12px;padding:5px;border-radius:10px;border:2px solid var(--line,#2a3d57);cursor:pointer}.dmfd label:has(input:checked){border-color:#4fd1a5;background:#1c6b5555}.dmfd img{width:40px;height:40px;border-radius:8px;object-fit:cover}
.dmn{font-size:13px;opacity:.85}`;
  let dl;
  const caixa = (html) => {
    if (!dl) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); dl = document.createElement('dialog'); dl.className = 'dmx'; document.body.appendChild(dl); dl.addEventListener('click', e => { if (e.target === dl || e.target.closest('[data-dm=x]')) dl.close() }) }
    dl.innerHTML = `<button type="button" class="dmx-x" data-dm="x" aria-label="Fechar">×</button>${html}`; if (!dl.open) dl.showModal(); return dl;
  };
  const RG = A => A.CREG;
  const regiao = (A, dex) => (RG(A).find(([, a, b]) => dex >= a && dex <= b) || ['Outros'])[0];
  const conta = (A, c, l) => A.cconta(c, l);
  const copia = (A, s, ok) => (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => A.ctoast(ok), () => prompt('Copie o texto:', s));

  /* ---------- conquistas ---------- */
  function conquistas(A) {
    const n = d => conta(A, d)[0], tot = d => conta(A, d), cols = A.COLS.map(c => conta(A, c)), tr = cols.filter(([f, t]) => t && f === t).length;
    const N = n({ t: 'n' }), S = n({ t: 'n', s: 1 }), H = n({ t: 'n', h: 1 }), O = n({ t: 'o' }), R = n({ t: 'r' }), F = A.FSET ? A.FSET.size : 0, [mf, mt] = tot({ t: 'm' });
    const kanto = (() => { const c = { t: 'n' }, l = A.citens(c).filter(x => x.dex <= 151); const [f, t] = conta(A, c, l); return t && f === t })();
    const T = c => { const [f, t] = tot(c); return t > 0 && f === t };
    const ok = { pp: N + S + H + O > 0, c1: N >= 100, c5: N >= 500, c10: N >= 1000, kt: kanto, s50: S >= 50, s300: S >= 300, s1k: S >= 1000, h1: H >= 1, h50: H >= 50,
      z1: n({ t: 'n', z: 1 }) >= 1, b1: n({ t: 'n', s: 1, h: 1 }) >= 1, k1: n({ t: 'n', s: 1, z: 1 }) >= 1, o50: O >= 50, p50: n({ t: 'p' }) >= 50, l50: n({ t: 'l' }) >= 50,
      fa30: n({ t: 'f' }) >= 30, g20: n({ t: 'n', m: 'xxl' }) >= 20, q20: n({ t: 'n', m: 'xxs' }) >= 20, r50: R >= 50, rg: T({ t: 'r' }), d50: n({ t: 'd' }) >= 50, gx: T({ t: 'x' }),
      f10: F >= 10, f50: F >= 50, mg: mt > 0 && mf === mt, u10: n({ t: 'm', s: 1 }) >= 10, dx: T({ t: 'n' }), t1: tr >= 1, t5: tr >= 5, t10: tr >= 10, lnd: A.COLS.length > 0 && tr === A.COLS.length };
    return A.BDG.map(([c, e, nm, d]) => [e, nm, d, !!ok[c], c]);
  }

  /* ---------- estatísticas ---------- */
  function stats(A, sel = 0) {
    const cols = A.COLS.map((c, i) => ({ c, i, v: conta(A, c) })), tr = cols.filter(x => x.v[1] && x.v[0] === x.v[1]).length;
    const perto = cols.filter(x => x.v[1] && x.v[0] < x.v[1]).sort((a, b) => b.v[0] / b.v[1] - a.v[0] / a.v[1]).slice(0, 5);
    const cq = conquistas(A), ok = cq.filter(x => x[3]).length;
    const c = A.COLS[sel] || A.COLS[0], l = A.citens(c), por = c.t === 'b' ? [] : RG(A).map(([n, a, b]) => [n, conta(A, c, l.filter(x => x.dex >= a && x.dex <= b))]).filter(x => x[1][1]);
    const bar = (f, t) => `<span class="dmb${t && f === t ? ' ok' : ''}"><i style="width:${A.pct(f, t)}%"></i></span>`;
    caixa(`<h2>📊 Estatísticas</h2>
      <p class="dmn">🏆 <b>${tr}</b> de ${A.COLS.length} coleções completas · ${cols.reduce((s, x) => s + x.v[0], 0).toLocaleString('pt-BR')} marcações no total</p>
      <h3>Mais perto de completar</h3>${perto.length ? perto.map(x => `<div class="dmr"><b>${A.esc(x.c.n)}</b>${bar(...x.v)}<span>faltam ${(x.v[1] - x.v[0]).toLocaleString('pt-BR')}</span></div>`).join('') : '<p class="dmn">Tudo completo! 👑</p>'}
      <h3>Por região</h3><select data-dm="sel">${A.COLS.map((x, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${A.esc(x.n)}</option>`).join('')}</select>
      ${por.length ? por.map(([n, [f, t]]) => `<div class="dmr"><b>${n}</b>${bar(f, t)}<span>${f}/${t}</span></div>`).join('') : '<p class="dmn">Essa coleção não é dividida por região.</p>'}
      <h3>Conquistas (${ok}/${cq.length})</h3><p class="dmn">Toque numa conquista que você já tem para mostrar no seu perfil do mural de trocas (só aparece a que você escolher). Toque de novo na que tem ⭐ para tirar.</p><div class="dmc">${cq.map(([e, n, d, on, c]) => `<div class="${on ? 'on' : ''}${on && c === A.BX ? ' bx' : ''}"${on ? ` data-bx="${c}" role="button" tabindex="0"` : ''}><span>${e}</span><div><b>${n}${on && c === A.BX ? ' ⭐' : ''}</b><small>${d}</small></div></div>`).join('')}</div>`);
    dl.querySelectorAll('[data-bx]').forEach(x => x.onclick = () => A.destaca(x.dataset.bx === A.BX ? '' : x.dataset.bx).then(() => stats(A, sel)));
    dl.querySelector('[data-dm=sel]').onchange = e => stats(A, +e.target.value);
  }

  /* ---------- backup ---------- */
  function backup(A) {
    caixa(`<h2>💾 Backup da Living Dex</h2>
      <p>Guarda tudo o que você marcou (todas as coleções, fundos e a sua lista de coleções) num arquivo no seu aparelho.</p>
      <p class="dmn">O arquivo não tem seu código nem seu PIN. Para restaurar, entre no seu perfil e escolha o arquivo.</p>
      <div class="dmf"><label class="cp">📂 Restaurar de um arquivo<input type="file" accept=".json,application/json" hidden data-dm="arq"></label><button type="button" class="wa" data-dm="baixa">⬇️ Baixar backup</button></div>`);
    dl.querySelector('[data-dm=baixa]').onclick = () => {
      const m = { ...Object.fromEntries(A.MOD.map(([k]) => [k, A.b64(A.DX[k])])), ...A.extras() };
      const b = new Blob([JSON.stringify({ savygo: 'livingdex', v: 1, at: new Date().toISOString(), m })], { type: 'application/json' });
      const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = `savygo-living-dex-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      A.ctoast('Backup baixado ✓');
    };
    dl.querySelector('[data-dm=arq]').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text()), m = j && j.savygo === 'livingdex' && j.m;
        const ok = m && typeof m === 'object' && Object.entries(m).every(([k, v]) => /^[a-z]$/.test(k) && typeof v === 'string' && v.length <= 1500 && /^[A-Za-z0-9_-]*$/.test(v));
        if (!ok) return A.ctoast('Esse arquivo não é um backup da Living Dex.');
        if (!confirm('Trocar TUDO o que está marcado agora pelo backup de ' + new Date(j.at).toLocaleDateString('pt-BR') + '?')) return;
        A.restaura(m); dl.close(); A.ctoast('Backup restaurado ✓');
      } catch (x) { A.ctoast('Não deu para ler esse arquivo.') }
    };
  }

  /* ---------- o que falta ---------- */
  function falta(A) {
    const c = A.cview; if (!c) return; const l = (c.l || A.citens(c)).filter(x => !x.nr && !A.ctem(c, x));
    if (!l.length) return A.ctoast('Não falta nada nessa coleção! 🏆');
    const g = {}; for (const x of l) (g[regiao(A, x.dex)] = g[regiao(A, x.dex)] || []).push(x);
    const txt = `Falta na minha coleção "${c.n}" (${l.length}):\n` + Object.entries(g).map(([r, v]) => `\n*${r}* (${v.length})\n` + v.map(x => c.t === 'b' ? `${x.nome} · ${x.sub}` : `#${x.dex} ${x.nome}`).join(', ')).join('\n');
    const bq = A.cbusca(c, l), be = A.cbusca(c, l, 1);
    caixa(`<h2>📋 O que falta</h2><p class="dmn">${l.length} Pokémon.</p><h3>🔎 Busca do jogo</h3><p class="dmn">Cole na busca da bolsa do Pokémon GO: aparecem só os que estão faltando aqui. Se aparecer algum, você já tem e esqueceu de marcar.</p><div class="dmf" style="margin:0 0 6px"><button type="button" class="wa" data-dm="pt">🇧🇷 Português</button><button type="button" data-dm="en">🇺🇸 English</button></div><textarea readonly data-dm="tq" style="min-height:70px">${A.esc(localStorage.getItem('busca-en') === '1' ? be : bq)}</textarea><div class="dmf"><button type="button" class="wa" data-dm="bq">🔎 Copiar busca do jogo</button></div><h3>📝 Lista para o grupo</h3><p class="dmn">Para mandar no grupo ou procurar nas Trocas.</p><textarea readonly>${A.esc(txt)}</textarea><div class="dmf"><button type="button" class="cp" data-dm="cp">📋 Copiar lista</button></div>`);
    let en = localStorage.getItem('busca-en') === '1'; const tq = dl.querySelector('[data-dm=tq]'), idi = v => { en = v; localStorage.setItem('busca-en', v ? '1' : '0'); tq.value = v ? be : bq; dl.querySelector('[data-dm=pt]').className = v ? '' : 'wa'; dl.querySelector('[data-dm=en]').className = v ? 'wa' : '' };
    idi(en); dl.querySelector('[data-dm=pt]').onclick = () => idi(false); dl.querySelector('[data-dm=en]').onclick = () => idi(true);
    dl.querySelector('[data-dm=bq]').onclick = () => copia(A, en ? be : bq, en ? 'Copied! Paste it in the Pokémon search' : 'Busca copiada! Cole na bolsa do jogo');
    dl.querySelector('[data-dm=cp]').onclick = () => copia(A, txt, 'Lista copiada ✓');
  }

  /* ---------- compartilhar (imagem só com números: sem código, PIN nem nome) ---------- */
  async function share(A) {
    const c = A.cview; if (!c) return; const l = c.l || A.citens(c), [f, t] = conta(A, c, l), p = String(A.pct(f, t, 1)).replace('.', ','), fim = t > 0 && f === t;
    const tr = A.COLS.filter(x => { const [a, b] = conta(A, x); return b && a === b }).length;
    A.ctoast('Montando o cartão…');
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    const im = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s });
    try { await Promise.all(['900 80px "Baloo 2"', '800 40px "Nunito Sans"'].map(s => document.fonts.load(s))) } catch (e) { }
    const tem = l.filter(y => !y.nr && A.ctem(c, y)), amostra = (tem.length ? tem : l).filter((y, i, a) => i % Math.max(1, Math.floor(a.length / 7)) === 0).slice(0, 7);
    const [bg, logo, savy, ...pk] = await Promise.all([im('img/fundo-inverno.jpg'), im('img/logo.png'), im('img/app/icone-512.png'), ...amostra.map(y => im(y.img))]);
    const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r) };
    const texto = (s, X, Y, tam, fill, stroke, lw) => { x.font = `900 ${tam}px "Baloo 2",sans-serif`; x.lineJoin = 'round'; if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.strokeText(s, X, Y) } x.fillStyle = fill; x.fillText(s, X, Y) };
    const cabe = (s, max, tam) => { x.font = `900 ${tam}px "Baloo 2",sans-serif`; while (tam > 30 && x.measureText(s).width > max) { tam -= 4; x.font = `900 ${tam}px "Baloo 2",sans-serif` } return tam };
    // fundo: banner do site + degradê roxo do SavyGO
    if (bg) { const k = Math.max(W / bg.width, H / bg.height) * 1.25; x.filter = 'blur(26px) saturate(1.3)'; x.drawImage(bg, (W - bg.width * k) / 2, (H - bg.height * k) / 2, bg.width * k, bg.height * k); x.filter = 'none' } else { x.fillStyle = '#1d3b6e'; x.fillRect(0, 0, W, H) }
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b2f6b88'); g.addColorStop(.3, '#4a1d96dd'); g.addColorStop(.75, '#2a0b5cf2'); g.addColorStop(1, '#12062aff'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // pokébola marca d'água
    x.save(); x.globalAlpha = .07; x.strokeStyle = '#fff'; x.lineWidth = 34; x.beginPath(); x.arc(W - 120, 560, 330, 0, 7); x.stroke(); x.beginPath(); x.moveTo(W - 450, 560); x.lineTo(W + 210, 560); x.stroke(); x.beginPath(); x.arc(W - 120, 560, 90, 0, 7); x.stroke(); x.restore();
    // topo: logo Pokémon GO + selo SavyGO
    if (logo) { const w = 470, h = logo.height * w / logo.width; x.drawImage(logo, 60, 50, w, h) }
    if (savy) { x.save(); x.shadowColor = '#0008'; x.shadowBlur = 24; x.beginPath(); x.arc(W - 170, 170, 120, 0, 7); x.clip(); x.drawImage(savy, W - 290, 50, 240, 240); x.restore() }
    x.textAlign = 'center';
    texto('MINHA LIVING DEX', W / 2, 420, 74, '#ffcb05', '#2a4fa8', 16);
    const nm = c.n.length > 30 ? c.n.slice(0, 29) + '…' : c.n; texto(nm, W / 2, 510, cabe(nm, 940, 70), '#fff', '#1b0b3a', 12);
    // cartão central
    x.save(); x.shadowColor = '#0009'; x.shadowBlur = 40; rr(70, 560, W - 140, 440, 44); x.fillStyle = '#ffffff1f'; x.fill(); x.restore();
    rr(70, 560, W - 140, 440, 44); x.lineWidth = 4; x.strokeStyle = fim ? '#ffcb05' : '#ffffff55'; x.stroke();
    texto(p + '%', W / 2, 760, cabe(p + '%', 860, 210), fim ? '#ffcb05' : '#fff', '#2a4fa8', 22);
    rr(140, 805, W - 280, 52, 26); x.fillStyle = '#00000055'; x.fill();
    const bw = Math.max(52, (W - 280) * (t ? f / t : 0)); g = x.createLinearGradient(140, 0, 140 + bw, 0); g.addColorStop(0, fim ? '#ffcb05' : '#31c48d'); g.addColorStop(1, fim ? '#ffe680' : '#7ef0c3'); rr(140, 805, bw, 52, 26); x.fillStyle = g; x.fill();
    rr(150, 812, bw - 20, 14, 7); x.fillStyle = '#ffffff55'; x.fill();
    x.font = '800 46px "Nunito Sans",sans-serif'; x.fillStyle = '#fff'; x.fillText(`${f.toLocaleString('pt-BR')} de ${t.toLocaleString('pt-BR')} Pokémon`, W / 2, 935);
    // selo de completa
    if (fim) { x.save(); x.translate(W - 150, 590); x.rotate(.18); rr(-150, -42, 300, 84, 42); x.fillStyle = '#ffcb05'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#2a4fa8'; x.stroke(); x.fillStyle = '#2a4fa8'; x.font = '900 40px "Baloo 2",sans-serif'; x.fillText('COMPLETA!', 0, 14); x.restore() }
    // prateleira de Pokémon da coleção
    const n = pk.filter(Boolean).length, sz = 128, gap = 10, tot = n * sz + (n - 1) * gap; let px = (W - tot) / 2;
    rr(60, 1040, W - 120, 170, 40); x.fillStyle = '#00000040'; x.fill();
    for (const i of pk) { if (!i) continue; const k = Math.min(sz / i.width, sz / i.height), w = i.width * k, h = i.height * k; x.save(); x.shadowColor = '#000a'; x.shadowBlur = 14; x.drawImage(i, px + (sz - w) / 2, 1060 + (sz - h) / 2, w, h); x.restore(); px += sz + gap }
    // rodapé: troféus
    x.font = '900 50px "Baloo 2",sans-serif'; x.fillStyle = '#ffcb05'; x.fillText(`🏆 ${tr} ${tr === 1 ? 'troféu' : 'troféus'} no SavyGO`, W / 2, 1290);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], 'living-dex-savygo.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
    caixa(`<h2>📤 Compartilhar</h2><p class="dmn">O cartão mostra só o nome da coleção, os números e alguns Pokémon dela. Não vai seu código, PIN nem apelido.</p><img src="${url}" alt="Cartão do seu progresso" style="width:100%;border-radius:12px"><div class="dmf"><a class="cp" href="${url}" download="living-dex-savygo.png">⬇️ Baixar</a>${navigator.canShare && navigator.canShare({ files: [file] }) ? '<button type="button" class="wa" data-dm="sh">📤 Enviar</button>' : ''}</div>`);
    const b = dl.querySelector('[data-dm=sh]'); if (b) b.onclick = () => navigator.share({ files: [file], title: 'Minha Living Dex' }).catch(() => { });
  }

  /* ---------- link para um amigo do grupo ver a coleção ---------- */
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = s => JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')))));
  const DEF = c => Object.fromEntries(Object.entries(c).filter(([k]) => 'tushzgm'.includes(k)));
  function link(A) {
    const c = A.cview; if (!c) return; const d = DEF(c), b = c.t === 'b' ? A.fundosB64() : A.b64(A.DX[A.campo(c)]);
    const u = `${location.origin}${location.pathname}#ver=${enc({ v: 1, n: c.n, d, b })}`;
    caixa(`<h2>🔗 Mostrar para um amigo</h2><p>Mande este link para alguém do grupo. Ele vê o que você tem <b>só nesta coleção</b> e compara com a dele.</p>
      <p class="dmn">🔒 Só abre para quem entra com a senha do grupo. Seu código, PIN e as outras coleções não vão no link. O link mostra o que você tinha agora; marcou mais, mande de novo.</p>
      <div class="dmf"><button type="button" class="wa" data-dm="cp">📋 Copiar link</button></div>`);
    dl.querySelector('[data-dm=cp]').onclick = () => copia(A, u, 'Link copiado ✓ Mande para o amigo');
  }
  function verCodigo(A) {
    caixa(`<h2>👀 Ver a coleção de um amigo</h2><p>Cole aqui o link que o amigo mandou (ele gera no botão “🔗 Mostrar para um amigo”, dentro da coleção).</p><textarea data-dm="t" style="min-height:90px" placeholder="https://calendariosavygo.github.io/#ver=..."></textarea><div class="dmf"><button type="button" class="wa" data-dm="ok">Ver</button></div>`);
    dl.querySelector('[data-dm=ok]').onclick = () => { const s = dl.querySelector('[data-dm=t]').value.trim(), m = /ver=([A-Za-z0-9_-]+)/.exec(s); if (!m) return A.ctoast('Esse link não é de uma coleção.'); ver(A, m[1]) };
  }
  function ver(A, p, fil = 'todos') {
    let o; try { o = dec(p) } catch (e) { return A.ctoast('Link de coleção inválido.') }
    if (!o || o.v !== 1 || !o.d || typeof o.b !== 'string' || !/^[A-Za-z0-9_-]*$/.test(o.b) || !A.campo(o.d)) return A.ctoast('Link de coleção inválido.');
    const d = o.d, l = A.citens(d).filter(x => !x.nr), del = d.t === 'b' ? A.fundosSet(o.b) : A.unb(o.b);
    const ele = x => d.t === 'b' ? del.has(x.k) : !!(del[x.k >> 3] >> (x.k & 7) & 1), eu = x => A.ctem(d, x);
    const fe = l.filter(ele).length, a = l.filter(x => ele(x) && !eu(x)), b = l.filter(x => eu(x) && !ele(x));
    const vis = fil === 'a' ? a : fil === 'b' ? b : l;
    caixa(`<h2>👀 ${A.esc(String(o.n || 'Coleção').slice(0, 40))}</h2><p class="dmn">Coleção de um amigo: ele tem <b>${fe}</b> de ${l.length} (${String(A.pct(fe, l.length)).replace('.', ',')}%).</p>
      <div class="dmseg">${[['todos', `Tudo (${l.length})`], ['a', `Ele tem, você não (${a.length})`], ['b', `Você tem, ele não (${b.length})`]].map(([k, n]) => `<button type="button" class="cp" data-dm="f" data-k="${k}" aria-pressed="${fil === k}">${n}</button>`).join('')}</div>
      <div class="dmg">${vis.slice(0, 600).map(x => `<div class="${ele(x) && !eu(x) ? 'a' : eu(x) && !ele(x) ? 'b' : ''}"${ele(x) ? '' : ' style="opacity:.4"'}><img src="${x.img}" alt="" loading="lazy">#${x.dex}</div>`).join('') || '<p class="dmn">Nada aqui.</p>'}</div>
      <p class="dmn">Borda verde: ele tem e você não (bom para pedir nas Trocas). Borda rosa: você tem e ele não. Apagado: ele ainda não tem.</p>`);
    dl.querySelectorAll('[data-dm=f]').forEach(btn => btn.onclick = () => ver(A, p, btn.dataset.k));
  }

  /* ---------- fundos pelo leitor de prints ---------- */
  function fundosLeitor(A) {
    if (!window.Leitor) return A.ctoast('O leitor não carregou. Recarregue a página.');
    A.ctoast('Na bolsa, busque por "fundo" e tire os prints em ordem da Pokédex.');
    window.Leitor.abre({ PD: A.PD, spr: A.spr, marca: l => {
      const dex = [...new Set(l.map(([, b]) => (A.PD.find(r => r[0] === b) || [])[3]).filter(Boolean))].sort((x, y) => x - y);
      setTimeout(() => { const d = document.getElementById('leitor'); if (d && d.open) d.close(); escolheFundos(A, dex) }, 0);
      return dex.length;
    } });
  }
  function escolheFundos(A, dex) {
    const F = A.PKF(), it = dex.map(n => [n, F.filter(f => Array.isArray(f[4]) && f[4].includes(n))]).filter(x => x[1].length);
    if (!it.length) return A.ctoast('Nenhum desses Pokémon tem fundo cadastrado.');
    const nome = n => (A.PD.find(r => r[1] === n) || [, , '#' + n])[2];
    caixa(`<h2>🖼️ Qual é o fundo?</h2><p class="dmn">Reconheci ${it.length} Pokémon que podem ter fundo. Marque o fundo de cada um (o leitor não sabe qual é o fundo, só o Pokémon).</p>
      ${it.map(([n, fs]) => `<h3>#${n} ${A.esc(nome(n))}</h3><div class="dmfd">${fs.map(f => `<label><input type="checkbox" value="${f[0]}-${n}"${A.FSET.has(f[0] + '-' + n) ? ' checked disabled' : ''}><img src="img/f/${f[0]}.jpg" alt="" loading="lazy">${A.esc(f[1])}</label>`).join('')}</div>`).join('')}
      <div class="dmf"><button type="button" class="wa" data-dm="ok">✅ Marcar selecionados</button></div>`);
    dl.querySelector('[data-dm=ok]').onclick = () => { const v = [...dl.querySelectorAll('input:checked:not(:disabled)')].map(i => i.value); if (!v.length) return dl.close(); A.marcaFundos(v); dl.close(); A.ctoast(v.length + ' fundo(s) marcado(s) ✓') };
  }

  /* ---------- ranking do grupo (só quem entrou) ---------- */
  async function ranking(A) {
    const T = '<h2>🏅 Ranking do grupo</h2>';
    caixa(T + '<p class="dmn">Carregando…</p>');
    let l; try { l = await A.rkLista() } catch (e) { caixa(T + '<p class="dmn">Não deu para carregar. Confira a internet e tente de novo.</p>'); return }
    const eu = A.eu, nb = p => (p.bd || '').split(',').filter(c => A.BDM[c]).length;
    const r = l.filter(p => p.rk).sort((a, b) => b.tr - a.tr || nb(b) - nb(a) || a.nick.localeCompare(b.nick));
    const med = i => ['🥇', '🥈', '🥉'][i] || (i + 1) + 'º';
    const TR = window.TREINADOR, tm = p => TR ? TR.TIME[TR.ler(p.av).t] : null;
    const pl = TR ? ['v', 'm', 'i'].map(k => { const q = r.filter(p => TR.ler(p.av).t === k); return { k, n: q.length, t: q.reduce((a, p) => a + p.tr, 0) } }) : [];
    const placar = pl.some(x => x.n) ? `<div class="dmpl">${pl.map(x => `<span style="--tm:${TR.TIME[x.k][1]}"><img src="${TR.TIME[x.k][2]}" alt=""><b>${TR.TIME[x.k][0]}</b><small>${x.n} ${x.n === 1 ? 'treinador' : 'treinadores'} · 🏆 ${x.t}</small></span>`).join('')}</div>` : '';
    caixa(T + `<p class="dmn">Quem quiser entra e aparece aqui com troféus (coleções completas) e badges. Ninguém vê a sua coleção, só esses números.</p>
      <div class="dmf" style="margin:0 0 10px">${eu ? `<button type="button" class="${eu.rk ? '' : 'wa'}" data-dm="rk">${eu.rk ? 'Sair do ranking' : '🏅 Entrar no ranking'}</button>` : '<p class="dmn">Crie seu perfil no Mural de trocas para entrar no ranking.</p>'}</div>
      ${placar}${r.length ? `<ol class="dmrk">${r.map((p, i) => { const t = A.BDM[A.bdtop(p)]; const c = tm(p); return `<li class="${eu && p.uid === eu.uid ? 'eu' : ''}"${c ? ` style="--tm:${c[1]}"` : ''}><span class="ps">${med(i)}</span><span class="nm"><b>${A.avsvg ? A.avsvg(p.av, 1.9) : ''}${A.esc(p.nick)}</b>${t ? `<small>${t[1]} ${t[2]}</small>` : ''}</span><span class="nr">🏆 ${p.tr}<small>🎖️ ${nb(p)}</small></span></li>` }).join('')}</ol>` : '<p class="dmn">Ninguém entrou ainda. Seja o primeiro!</p>'}`);
    const b = dl.querySelector('[data-dm=rk]');
    if (b) b.onclick = async () => { b.disabled = true; try { await A.rkSet(!eu.rk); ranking(A) } catch (e) { b.disabled = false; A.ctoast('Não deu para salvar agora. Tente mais tarde.') } };
  }
  const badges = A => conquistas(A).filter(x => x[3]).map(x => x[4]).join(',');
  return { ranking, badges, stats, backup, falta, share, link, verCodigo, ver, fundosLeitor };
})();
