/* Living Dex: recursos extras (estatísticas, conquistas, backup, o que falta, compartilhar, dex de amigo, fundos pelo leitor).
   Só é baixado quando a pessoa usa um deles: o resto do site não fica mais pesado. Recebe de trocas.js o objeto A com o que precisa. */
window.DexMais = (() => {
  const css = `.dmx{max-width:min(560px,94vw);width:100%;border:0;border-radius:18px;padding:18px;background:var(--card,#13233a);color:inherit;box-shadow:0 20px 60px #0009}
.dmx::backdrop{background:#0a1220cc}.dmx h2{font:800 22px "Baloo 2",sans-serif;margin:0 0 8px}.dmx h3{font:800 16px "Baloo 2",sans-serif;margin:16px 0 6px}
.dmx .dmf{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px}.dmx .dmx-x{position:absolute;top:10px;right:12px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer}
.dmr{display:grid;grid-template-columns:90px 1fr auto;gap:8px;align-items:center;margin:5px 0;font-size:14px}.dmr b{font-weight:800}.dmb{height:9px;border-radius:9px;background:#ffffff1f;overflow:hidden}.dmb i{display:block;height:100%;background:linear-gradient(90deg,#1fbf7a,#4fd1a5);border-radius:9px}.dmb.ok i{background:linear-gradient(90deg,#f5c542,#ffdf7e)}
.dmc{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.dmc>div{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;border:2px solid var(--line,#2a3d57);font-size:13px;line-height:1.2}.dmc>div.on{border-color:#f5c542;background:linear-gradient(120deg,#f5c54233,transparent)}.dmc>div:not(.on){opacity:.55;filter:grayscale(1)}.dmc span{font-size:22px}.dmc small{display:block;opacity:.8;font-size:11px}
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
    return [
      ['🌱', 'Primeiros passos', 'Marcar o primeiro Pokémon', N + S + H + O > 0],
      ['📘', 'Colecionador', '100 na Normal', N >= 100], ['📗', 'Pokédex de respeito', '500 na Normal', N >= 500], ['📕', 'Quase lá', '1.000 na Normal', N >= 1000],
      ['🏠', 'Kanto completo', 'Os 151 de Kanto na Normal', kanto],
      ['✨', 'Brilho no olhar', '50 brilhantes', S >= 50], ['🌟', 'Caçador de brilhantes', '300 brilhantes', S >= 300],
      ['💯', 'Hundo!', 'Primeiro 100%', H >= 1], ['🔥', 'Coleção de Hundos', '50 Pokémon 100%', H >= 50],
      ['🟣', 'Lado sombrio', '50 sombrosos', O >= 50], ['🌍', 'Viajante', '50 regionais', R >= 50], ['🖼️', 'Fotógrafo', '10 fundos', F >= 10],
      ['🧬', 'Mestre Mega', 'Todos os Megas', mt > 0 && mf === mt],
      ['🏆', 'Primeiro troféu', 'Completar uma coleção', tr >= 1], ['🥇', 'Estante cheia', '5 troféus', tr >= 5], ['👑', 'Lenda do SavyGO', 'Todas as coleções', A.COLS.length > 0 && tr === A.COLS.length]
    ];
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
      <h3>Mais perto de completar</h3>${perto.length ? perto.map(x => `<div class="dmr"><b>${A.esc(x.c.n)}</b>${bar(...x.v)}<span>faltam ${x.v[1] - x.v[0]}</span></div>`).join('') : '<p class="dmn">Tudo completo! 👑</p>'}
      <h3>Por região</h3><select data-dm="sel">${A.COLS.map((x, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${A.esc(x.n)}</option>`).join('')}</select>
      ${por.length ? por.map(([n, [f, t]]) => `<div class="dmr"><b>${n}</b>${bar(f, t)}<span>${f}/${t}</span></div>`).join('') : '<p class="dmn">Essa coleção não é dividida por região.</p>'}
      <h3>Conquistas (${ok}/${cq.length})</h3><div class="dmc">${cq.map(([e, n, d, on]) => `<div class="${on ? 'on' : ''}"><span>${e}</span><div><b>${n}</b><small>${d}</small></div></div>`).join('')}</div>`);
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
    const bq = A.cbusca(c, l);
    caixa(`<h2>📋 O que falta</h2><p class="dmn">${l.length} Pokémon.</p><h3>🔎 Busca do jogo</h3><p class="dmn">Cole na busca da bolsa do Pokémon GO: aparecem só os que estão faltando aqui. Se aparecer algum, você já tem e esqueceu de marcar.</p><textarea readonly style="min-height:70px">${A.esc(bq)}</textarea><div class="dmf"><button type="button" class="wa" data-dm="bq">🔎 Copiar busca do jogo</button></div><h3>📝 Lista para o grupo</h3><p class="dmn">Para mandar no grupo ou procurar nas Trocas.</p><textarea readonly>${A.esc(txt)}</textarea><div class="dmf"><button type="button" class="cp" data-dm="cp">📋 Copiar lista</button></div>`);
    dl.querySelector('[data-dm=bq]').onclick = () => copia(A, bq, 'Busca copiada! Cole na bolsa do jogo');
    dl.querySelector('[data-dm=cp]').onclick = () => copia(A, txt, 'Lista copiada ✓');
  }

  /* ---------- compartilhar (imagem só com números: sem código, PIN nem nome) ---------- */
  async function share(A) {
    const c = A.cview; if (!c) return; const [f, t] = conta(A, c), p = A.pct(f, t, 1), tr = A.COLS.filter(x => { const [a, b] = conta(A, x); return b && a === b }).length;
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080; const x = cv.getContext('2d');
    try { await document.fonts.load('800 40px "Baloo 2"') } catch (e) { }
    const g = x.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#5b21b6'); g.addColorStop(1, '#db2777'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = '#ffffff14'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(980 - i * 40, 120 + i * 30, 160 - i * 12, 0, 7); x.fill() }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '800 54px "Baloo 2",sans-serif'; x.fillText('Minha Living Dex', 540, 170);
    x.font = '800 72px "Baloo 2",sans-serif'; const nm = c.n.length > 26 ? c.n.slice(0, 25) + '…' : c.n; x.fillText(nm, 540, 300);
    x.font = '800 220px "Baloo 2",sans-serif'; x.fillText(String(p).replace('.', ',') + '%', 540, 560);
    x.fillStyle = '#ffffff33'; x.beginPath(); x.roundRect(140, 620, 800, 44, 22); x.fill(); x.fillStyle = f === t && t ? '#ffd23f' : '#4fd1a5'; x.beginPath(); x.roundRect(140, 620, Math.max(44, 800 * f / (t || 1)), 44, 22); x.fill();
    x.fillStyle = '#fff'; x.font = '700 48px "Nunito Sans",sans-serif'; x.fillText(`${f.toLocaleString('pt-BR')} de ${t.toLocaleString('pt-BR')}`, 540, 740);
    x.font = '800 52px "Baloo 2",sans-serif'; x.fillText(`🏆 ${tr} ${tr === 1 ? 'troféu' : 'troféus'}`, 540, 850);
    x.font = '700 34px "Nunito Sans",sans-serif'; x.fillStyle = '#ffffffcc'; x.fillText('Calendário SavyGO', 540, 1010);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], 'living-dex.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
    caixa(`<h2>📤 Compartilhar</h2><p class="dmn">A imagem mostra só o nome da coleção e os números. Não vai seu código, PIN, apelido nem a lista dos seus Pokémon.</p><img src="${url}" alt="Imagem do seu progresso" style="width:100%;border-radius:12px"><div class="dmf"><a class="cp" href="${url}" download="living-dex.png">⬇️ Baixar</a>${navigator.canShare && navigator.canShare({ files: [file] }) ? '<button type="button" class="wa" data-dm="sh">📤 Enviar</button>' : ''}</div>`);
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
    caixa(`<h2>👀 Ver a coleção de um amigo</h2><p>Cole aqui o link que o amigo mandou (ele gera em "🔗 Mostrar para um amigo", dentro da coleção).</p><textarea data-dm="t" style="min-height:90px" placeholder="https://calendariosavygo.github.io/#ver=..."></textarea><div class="dmf"><button type="button" class="wa" data-dm="ok">Ver</button></div>`);
    dl.querySelector('[data-dm=ok]').onclick = () => { const s = dl.querySelector('[data-dm=t]').value.trim(), m = /ver=([A-Za-z0-9_-]+)/.exec(s); if (!m) return A.ctoast('Esse link não é de uma coleção.'); ver(A, m[1]) };
  }
  function ver(A, p, fil = 'todos') {
    let o; try { o = dec(p) } catch (e) { return A.ctoast('Link de coleção inválido.') }
    if (!o || o.v !== 1 || !o.d || typeof o.b !== 'string' || !/^[A-Za-z0-9_-]*$/.test(o.b) || !A.campo(o.d)) return A.ctoast('Link de coleção inválido.');
    const d = o.d, l = A.citens(d).filter(x => !x.nr), del = d.t === 'b' ? A.fundosSet(o.b) : A.unb(o.b);
    const ele = x => d.t === 'b' ? del.has(x.k) : !!(del[x.k >> 3] >> (x.k & 7) & 1), eu = x => A.ctem(d, x);
    const fe = l.filter(ele).length, a = l.filter(x => ele(x) && !eu(x)), b = l.filter(x => eu(x) && !ele(x));
    const vis = fil === 'a' ? a : fil === 'b' ? b : l;
    caixa(`<h2>👀 ${A.esc(String(o.n || 'Coleção').slice(0, 40))}</h2><p class="dmn">Coleção de um amigo: ele tem <b>${fe}</b> de ${l.length} (${A.pct(fe, l.length)}%).</p>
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

  return { stats, backup, falta, share, link, verCodigo, ver, fundosLeitor };
})();
