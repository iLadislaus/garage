import { fmt } from './format.js';

/** Цифры «прокручиваются» как на одометре. */
export function roll(el, n) {
  const want = [...fmt(n)].filter((c) => /\d/.test(c));
  const have = el.querySelectorAll('.dg > span');
  el.setAttribute('aria-label', fmt(n));
  if (el.classList.contains('roll') && have.length === want.length) {
    have.forEach((s, i) => s.style.setProperty('--v', want[i]));
    return;
  }
  el.classList.remove('roll');
  let k = 0;
  el.innerHTML = [...fmt(n)]
    .map((ch) =>
      /\d/.test(ch)
        ? `<span class="dg"><span style="--v:${ch};--k:${k++}">${[...'0123456789'].map((d) => `<i>${d}</i>`).join('')}</span></span>`
        : '<span class="sp"></span>'
    )
    .join('');
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('roll')));
}

/** Плавная кривая через точки (Catmull-Rom → Безье). */
export function smooth(p) {
  let d = `M${p[0]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    // Кривая не выходит за значения соседних точек: без «провалов» ниже нуля и ложных пиков.
    const lo = Math.min(b[1], c[1]), hi = Math.max(b[1], c[1]);
    const cl = (y) => Math.min(hi, Math.max(lo, y));
    d += ` C${[b[0] + (c[0] - a[0]) / 6, cl(b[1] + (c[1] - a[1]) / 6)]} ${[c[0] - (e[0] - b[0]) / 6, cl(c[1] - (e[1] - b[1]) / 6)]} ${c}`;
  }
  return d;
}

export function spark(v, W, H) {
  const mx = Math.max(...v), mn = Math.min(...v), span = mx - mn || 1;
  return smooth(v.map((x, i) => [(i * W) / Math.max(1, v.length - 1), H - ((x - mn) / span) * (H - 4) - 2]));
}
