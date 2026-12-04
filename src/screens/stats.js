import { store } from '../data/store.js';
import { CATEGORIES } from '../data/categories.js';
import { ic } from '../ui/icons.js';
import { fmt, uah, esc } from '../ui/format.js';
import { smooth, roll } from '../ui/roll.js';

const st = (i) => `style="--i:${i}"`;
const MON = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const MON_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

let per = 'm';

function series() {
  if (per === 'm') {
    const b = store.monthly(6);
    return { b, lab: b.map((x) => MON[x.m]), tip: (x) => `${MON[x.m]} ${x.y}`, cap: `за ${MON_FULL[b.at(-1).m]}`, days: 30.4 };
  }
  const b = store.yearly(6);
  return { b, lab: b.map((x) => String(x.y)), tip: (x) => String(x.y), cap: `за ${b.at(-1).y} год`, days: 365 };
}

/** Средняя цена километра за показанный период: траты / (км в день × прошедшие дни). */
function avgPerKm(c, s) {
  const first = per === 'm' ? new Date(s.b[0].y, s.b[0].m, 1) : new Date(s.b[0].y, 0, 1);
  const own = store.expenses().filter((e) => e.carId === c.id).map((e) => +new Date(e.at));
  const start = Math.max(+first, own.length ? Math.min(...own) : +first);
  const days = (Date.now() - start) / 864e5;
  // Пока трат меньше двух недель, цена километра получается случайной: не показываем.
  if (days < 14) return null;
  const total = s.b.reduce((a, x) => a + x.sum, 0);
  return total / ((c.kmPerDay || 40) * days);
}

function shares(b) {
  const tot = {};
  for (const x of b) for (const [k, v] of Object.entries(x.byCat)) tot[k] = (tot[k] || 0) + v;
  const sum = Object.values(tot).reduce((a, v) => a + v, 0) || 1;
  return Object.keys(CATEGORIES)
    .filter((k) => tot[k])
    .map((k) => ({ k, v: tot[k], p: (tot[k] / sum) * 100 }))
    .sort((a, b) => b.v - a.v);
}

function insight(s) {
  const peak = s.b.reduce((a, x) => (x.sum > a.sum ? x : a), s.b[0]);
  if (!peak.sum) return '';
  const top = Object.entries(peak.byCat).sort((a, b) => b[1] - a[1]);
  const [k, v] = top[0];
  const cat = CATEGORIES[k];
  const name = per === 'm' ? `${MON_FULL[peak.m][0].toUpperCase()}${MON_FULL[peak.m].slice(1)}` : `${peak.y} год`;
  const more = top[1] ? ` Следом ${CATEGORIES[top[1][0]].name.toLowerCase()}: ${uah(top[1][1])}.` : '';
  return `<div class="card glass st" ${st(4)}><div class="row"><div><div class="lbl">Дороже всего</div><b>${name} · ${uah(peak.sum)}</b></div>${ic(cat.icon, cat.color)}</div>
    <div class="lbl" style="margin-top:8px">Больше всего ушло на ${cat.name.toLowerCase()}: ${uah(v)}, это ${Math.round((v / peak.sum) * 100)}% ${per === 'm' ? 'месяца' : 'года'}.${more}</div></div>`;
}

export function stats() {
  const c = store.car();
  const s = series();
  const cur = s.b.at(-1).sum;
  const perKm = avgPerKm(c, s);
  const sh = shares(s.b);
  return `<div class="ttl st" ${st(0)}><h1>Аналитика</h1></div>
  <div class="seg glass st" ${st(1)} role="tablist"><i class="lz" style="transform:translateX(${per === 'm' ? 0 : 100}%)"></i><button type="button" role="tab" aria-selected="${per === 'm'}" data-p="m">Месяц</button><button type="button" role="tab" aria-selected="${per === 'y'}" data-p="y">Год</button></div>
  <div class="card glass st total" ${st(2)}>${totalHTML(s, cur, perKm)}</div>
  <div class="card glass st" ${st(3)}><div class="lbl" style="margin-bottom:10px">По категориям ${per === 'm' ? 'за 6 месяцев' : 'за всё время'} · ${esc(`${c.make} ${c.model}`)}</div>
    ${sh.length ? `<div class="donut"><svg viewBox="0 0 132 132" id="donut" data-km="${perKm == null ? '' : perKm.toFixed(1)}" data-total="${sh.reduce((a, x) => a + x.v, 0)}"></svg><div class="lg">${sh.map((x) => `<div><i style="background:${CATEGORIES[x.k].color}"></i><span>${CATEGORIES[x.k].name}</span><b>${Math.round(x.p)}%</b></div>`).join('')}</div></div>` : '<div class="empty"><b>Пока пусто</b><span class="lbl">Запишите первую трату через «+»</span></div>'}
  </div>
  ${insight(s)}`;
}

function totalHTML(s, cur, perKm) {
  return `<div class="row"><span class="lbl">Всего ${s.cap}</span>${perKm == null ? '' : `<span class="lbl">≈ ${perKm.toFixed(2).replace('.', ',')} ₴ за км в среднем</span>`}</div>
    <div class="big" style="font-size:38px;margin-top:4px"><span data-roll="${Math.round(cur)}"></span> ₴</div>
    <div class="chart" id="chart"><svg aria-hidden="true"></svg><div class="tip glass strong"></div></div>
    <div class="xl">${s.lab.map((l) => `<span>${l}</span>`).join('')}</div>`;
}

export function mountStats(s) {
  draw(s);
  s.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b || b.dataset.p === per) return;
    per = b.dataset.p;
    s.querySelector('.seg .lz').style.transform = `translateX(${per === 'm' ? 0 : 100}%)`;
    s.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    setTimeout(() => {
      const n = document.createElement('div');
      n.innerHTML = stats();
      s.querySelectorAll('.card').forEach((c) => c.parentNode.removeChild(c));
      n.querySelectorAll('.card').forEach((c) => { c.classList.remove('st'); s.appendChild(c); });
      s.querySelectorAll('[data-roll]').forEach((e) => roll(e, +e.dataset.roll));
      draw(s);
    }, 120);
  });
}

function draw(s) {
  const ch = s.querySelector('#chart');
  if (ch) chart(ch);
  const dn = s.querySelector('#donut');
  if (dn) donut(dn);
}

function chart(el) {
  const ser = series();
  const v = ser.b.map((x) => x.sum);
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip');
  const W = el.clientWidth, H = el.clientHeight, top = 34, bot = 6;
  const mx = Math.max(...v, 1) * 1.08;
  const pts = v.map((x, i) => [6 + (i * (W - 12)) / Math.max(1, v.length - 1), top + (H - top - bot) * (1 - x / mx)]);
  const line = smooth(pts);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<defs><linearGradient id="af" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".38"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient></defs>
    ${[0, 1, 2].map((k) => `<line x1="0" x2="${W}" y1="${top + ((H - top - bot) * k) / 2}" y2="${top + ((H - top - bot) * k) / 2}" stroke="var(--sep)" stroke-dasharray="3 4"/>`).join('')}
    <path d="${line} L${pts.at(-1)[0]},${H} L${pts[0][0]},${H}Z" fill="url(#af)" style="animation:stIn .9s .3s both"/>
    <path class="drawn" d="${line}" fill="none" stroke="var(--ac)" stroke-width="3" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>
    <line class="cur" y1="${top - 6}" y2="${H}" stroke="var(--ink)" stroke-opacity=".25" stroke-width="1.5"/>
    <circle class="dot" r="7" fill="var(--bgb)" stroke="var(--ac)" stroke-width="3.5"/>`;
  const cur = svg.querySelector('.cur'), dot = svg.querySelector('.dot');
  const at = (i) => {
    const [x, y] = pts[i];
    cur.setAttribute('x1', x); cur.setAttribute('x2', x);
    dot.setAttribute('cx', x); dot.setAttribute('cy', y);
    tip.textContent = `${ser.tip(ser.b[i])} · ${fmt(v[i])} ₴`;
    tip.style.left = Math.min(W - 70, Math.max(70, x)) + 'px';
  };
  at(v.length - 1);
  el.onpointermove = (e) => {
    const r = el.getBoundingClientRect();
    at(Math.max(0, Math.min(v.length - 1, Math.round((e.clientX - r.left - 6) / ((W - 12) / Math.max(1, v.length - 1))))));
  };
  el.onpointerleave = () => at(v.length - 1);
}

function donut(svg) {
  const sh = shares(series().b);
  const r = 50, C = 2 * Math.PI * r;
  let acc = 0;
  svg.innerHTML =
    `<circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--fill)" stroke-width="16"/>` +
    sh.map((x, i) => {
      const len = Math.max(0, (C * x.p) / 100 - 3), off = -acc;
      acc += (C * x.p) / 100;
      return `<circle class="seg-arc" cx="66" cy="66" r="${r}" fill="none" stroke="${CATEGORIES[x.k].color}" stroke-width="16" transform="rotate(-90 66 66)" stroke-dasharray="0 ${C}" data-d="${len} ${C}" data-o="${off}" style="transition-delay:${i * 90}ms"/>`;
    }).join('') +
    (svg.dataset.km
      ? `<text x="66" y="62" text-anchor="middle" font-size="12" fill="var(--mut)" font-weight="500">на 1 км</text><text x="66" y="82" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)" letter-spacing="-.5">${(+svg.dataset.km).toFixed(1).replace('.', ',')} ₴</text>`
      : `<text x="66" y="62" text-anchor="middle" font-size="12" fill="var(--mut)" font-weight="500">всего</text><text x="66" y="82" text-anchor="middle" font-size="${+svg.dataset.total >= 100000 ? 17 : 20}" font-weight="800" fill="var(--ink)" letter-spacing="-.5">${fmt(+svg.dataset.total)} ₴</text>`);
  requestAnimationFrame(() => requestAnimationFrame(() => svg.querySelectorAll('.seg-arc').forEach((a) => {
    a.style.strokeDasharray = a.dataset.d;
    a.style.strokeDashoffset = a.dataset.o;
  })));
}
