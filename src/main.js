import './styles/app.css';
import { store } from './data/store.js';
import { I, TABS } from './ui/icons.js';
import { roll } from './ui/roll.js';
import { home, recentHTML } from './screens/home.js';
import { initAddSheet } from './sheets/addExpense.js';
import { initAddCar, initMileage } from './sheets/addCar.js';
import { garage, mountGarage } from './screens/garage.js';
import { stats, mountStats } from './screens/stats.js';
import { me, mountMe } from './screens/me.js';
import { initSheets } from './ui/sheet.js';
import { initToken } from './sheets/token.js';
import { sync, start as startSync } from './data/sync.js';
import { syncHTML } from './screens/me.js';
import { fmt } from './ui/format.js';
import { CATEGORIES } from './data/categories.js';
import { uah, esc } from './ui/format.js';

const SCREENS = [home, garage, stats, me];
const app = document.getElementById('app');
const $ = (s) => app.querySelector(s);
const $$ = (s) => [...app.querySelectorAll(s)];
let tab = 0;

app.innerHTML = `<div class="wall" aria-hidden="true"><i class="o1"></i><i class="o2"></i><i class="o3"></i><i class="grain"></i></div>
  <div class="island" role="status" aria-live="polite"><div class="ic"></div></div>
  <div class="edge"></div><div class="cnav glass" aria-hidden="true"></div>
  <main class="view"></main>
  <div class="dock">
    <nav class="tabbar glass" aria-label="Разделы"><i class="lens"></i>${TABS.map(([t, s], i) => `<button type="button" data-t="${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>${t}</button>`).join('')}</nav>
    <button type="button" class="fab glass" aria-label="Добавить трату"><svg viewBox="0 0 24 24" aria-hidden="true">${I.plus}</svg></button>
  </div>
  <div class="scrim"></div>
  <form class="sheet xsheet glass strong" aria-labelledby="addttl" novalidate></form>
  <form class="sheet vsheet glass strong" aria-labelledby="vinttl" novalidate></form>
  <form class="sheet ksheet glass strong" aria-label="Пробег" novalidate></form>
  <form class="sheet tsheet glass strong" aria-label="Код доступа" novalidate></form>
  <div class="nc azs" role="dialog" aria-label="Каталог АЗС" aria-hidden="true"></div>`;

// Преломление стекла через SVG-фильтр работает только в Chrome; в Safari остаётся обычное размытие.
if (/Chrome\//.test(navigator.userAgent)) app.classList.add('refract');

const view = $('.view');
const lens = $('.lens');
const isl = $('.island');

/* тема: авто / светлая / тёмная */
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = store.prefs.theme;
  const dark = t === 'dark' || (t === 'auto' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
}
mq.addEventListener('change', applyTheme);

/* обои подстраиваются под цвет выбранной машины */
function applyCar() {
  const [c1, c2, c3] = store.car().palette;
  const r = document.documentElement.style;
  r.setProperty('--c1', c1);
  r.setProperty('--c2', c2);
  r.setProperty('--c3', c3);
}

/* экраны */
function mount(s) {
  s.querySelectorAll('[data-roll]').forEach((e) => roll(e, +e.dataset.roll));
  const arc = s.querySelector('.arc');
  if (arc) requestAnimationFrame(() => requestAnimationFrame(() => (arc.style.strokeDashoffset = arc.dataset.off)));
  s.addEventListener(
    'scroll',
    () => {
      const on = s.scrollTop > 36;
      $('.edge').classList.toggle('on', on);
      $('.cnav').classList.toggle('on', on);
    },
    { passive: true }
  );
  s.addEventListener('pointermove', (e) => {
    const g = e.target.closest('.glass');
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', e.clientX - r.left + 'px');
    g.style.setProperty('--my', e.clientY - r.top + 'px');
  });
}

function lensTo(i, hop) {
  const b = $$('.tabbar button')[i];
  lens.style.transform = `translateX(${b.offsetLeft - 4}px)`;
  if (hop) {
    lens.classList.remove('hop');
    void lens.offsetWidth;
    lens.classList.add('hop');
  }
}

function show(i, { hop = true } = {}) {
  const old = view.querySelector('.scr:not(.out)');
  if (old) {
    old.classList.add('out');
    setTimeout(() => old.parentNode && view.removeChild(old), 280);
  }
  const s = document.createElement('div');
  s.className = 'scr in';
  s.innerHTML = SCREENS[i]();
  view.appendChild(s);
  tab = i;
  mount(s);
  if (i === 2) mountStats(s);
  if (i === 3) mountMe(s, { app, applyTheme, island, rerender: () => show(3, { hop: false }), openToken: () => token.open(), syncNow: () => runSync(true) });
  if (i === 1) mountGarage(s, { onCarChange: applyCar, onKm: (id) => mileage.open(id) });
  $$('.tabbar button').forEach((b, j) => {
    b.classList.toggle('on', j === i);
    if (j === i) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  lensTo(i, hop);
  $('.edge').classList.remove('on');
  $('.cnav').classList.remove('on');
  $('.cnav').textContent = TABS[i][0];
  history.replaceState(null, '', i ? '#' + i : location.pathname);
}

/* «линзу» в доке можно тянуть пальцем */
{
  const bar = $('.tabbar');
  let drag = null;
  bar.addEventListener('pointerdown', (e) => {
    const r = bar.getBoundingClientRect();
    drag = { r, w: (r.width - 8) / 4 };
    bar.setPointerCapture(e.pointerId);
    lens.classList.add('drag');
  });
  bar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const x = Math.max(0, Math.min(drag.r.width - 8 - drag.w, e.clientX - drag.r.left - 4 - drag.w / 2));
    lens.style.transform = `translateX(${x}px)`;
    const idx = Math.round(x / drag.w);
    $$('.tabbar button').forEach((b, j) => b.classList.toggle('on', j === idx));
  });
  const end = (e) => {
    if (!drag) return;
    const idx = Math.max(0, Math.min(3, Math.floor((e.clientX - drag.r.left - 4) / drag.w)));
    drag = null;
    lens.classList.remove('drag');
    if (idx !== tab) show(idx);
    else {
      lensTo(idx, true);
      $$('.tabbar button').forEach((b, j) => b.classList.toggle('on', j === idx));
    }
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('keydown', (e) => {
    const b = e.target.closest('button');
    if (b && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      show(+b.dataset.t);
    }
  });
}

/* «остров»: короткое сообщение внутри приложения (это не системный Dynamic Island) */
let islT;
function island(title, text, ok = false) {
  const icon = ok
    ? `<span class="isvg ok"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="drawn" d="${'M5 12.5l4.5 4.5L19 7.5'}" pathLength="1" stroke-dasharray="1"/></svg></span>`
    : `<span class="isvg"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">${I.plus}</svg></span>`;
  isl.querySelector('.ic').innerHTML = `${icon}<div><small>${title}</small><b>${text}</b></div>`;
  isl.classList.add('big');
  clearTimeout(islT);
  islT = setTimeout(() => isl.classList.remove('big'), 3600);
}
isl.addEventListener('click', () => isl.classList.remove('big'));

/* машины: добавление по VIN и пробег */
initSheets(app);
const addCar = initAddCar(app, (c) => {
  applyCar();
  show(1);
  island(esc(`${c.make} ${c.model}`), 'Добавлена в гараж', true);
});
const mileage = initMileage(app, (c) => {
  show(tab, { hop: false });
  island(esc(`${c.make} ${c.model}`), `Пробег ${fmt(c.km)} км`, true);
});
view.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="vin"]')) addCar.open();
});

/* облако: код доступа и синхронизация */
async function runSync(announce) {
  const changed = await startSync(store);
  if (changed) {
    applyCar();
    applyTheme();
    show(tab, { hop: false });
  }
  if (announce) {
    if (sync.status === 'ok') island('Облако', 'Данные синхронизированы', true);
    else if (sync.status === 'unauthorized') island('Облако', 'Неверный код доступа');
    else if (sync.status !== 'off') island('Облако', 'Пока не получилось, данные на телефоне');
  }
}
const token = initToken(app, (on) => {
  store.cloud = on;
  if (on) runSync(true);
  else show(tab, { hop: false });
});
sync.onChange(() => {
  const c = view.querySelector('.scr:not(.out) .sync-card');
  if (c) c.innerHTML = syncHTML();
});

/* после сохранения траты: «остров» и обновление «Общего» на месте */
initAddSheet(app, (item) => {
  const k = CATEGORIES[item.cat];
  island(esc(`${k.name} · ${item.note}`), `−${uah(item.amount)} записано`, true);
  if (tab !== 0) return show(0);
  const s = view.querySelector('.scr:not(.out)');
  const total = s.querySelector('.month-total');
  if (total) roll(total, store.monthly(1)[0].sum);
  const recent = s.querySelector('.recent');
  if (recent) recent.innerHTML = recentHTML();
});

applyTheme();
applyCar();
show(Math.min(3, Math.max(0, +location.hash.slice(1) || 0)), { hop: false });
addEventListener('resize', () => lensTo(tab, false));
runSync(false);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
