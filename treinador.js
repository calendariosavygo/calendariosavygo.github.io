// Avatar do treinador: sprites oficiais dos jogos (Gen 3/4), img/tr/NN.png 80x80. Código "tNNxLL": NN = sprite, x = time (v/m/i/-), LL = nível no GO (01-80, opcional). Nunca mude a ordem; novos no fim (e em F se for mulher).
(function (W) {
  const TIME = { v: ['Valor', '#e53935', 'img/time/valor.webp'], m: ['Mystic', '#1e6fd9', 'img/time/mystic.webp'], i: ['Instinct', '#f5c518', 'img/time/instinct.webp'] };
  const N = 70, F = new Set([1, 3, 5, 7, 9, 11, 13, 15, 18, 19, 20, 21, 22, 26, 28, 29, 35, 37, 40, 41, 42, 43, 49, 51, 53, 54, 55, 56, 58, 59, 60, 61, 63, 66, 67, 68, 69]);
  const ler = c => { const m = /^t(\d\d)([vmi-])(\d\d)?$/.exec(c || ''); return m && +m[1] < N ? { s: +m[1], t: m[2], l: m[3] && +m[3] <= 80 ? +m[3] : 0 } : { s: -1, t: '-', l: 0 } };
  const cod = o => o.s >= 0 && o.s < N ? 't' + String(o.s).padStart(2, '0') + (TIME[o.t] ? o.t : '-') + (o.l >= 1 && o.l <= 80 ? String(o.l).padStart(2, '0') : '') : '';
  const tit = o => F.has(o.s) ? 'Treinadora' : 'Treinador';
  const src = i => 'img/tr/' + String(i).padStart(2, '0') + '.png';
  // px = escala (1 ≈ 20 px); busto mostra só da cintura para cima
  function svg(code, px, busto) {
    const o = ler(code), w = Math.round(px * 20);
    if (o.s < 0) return `<span class="av avv" style="--w:${w}px"></span>`;
    return busto ? `<span class="av avb" style="--w:${w}px"><img src="${src(o.s)}" alt="" loading="lazy"></span>` : `<img class="av" src="${src(o.s)}" alt="" loading="lazy" style="width:${w}px;height:${w}px">`;
  }
  W.TREINADOR = { svg, ler, cod, tit, TIME, N, src };
})(window);
