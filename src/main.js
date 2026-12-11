import './styles/app.css';
import { store } from './data/store.js';
import { I, TABS } from './ui/icons.js';
import { roll } from './ui/roll.js';
import { home, recentHTML, avgLabel } from './screens/home.js';
import { initExpenseSheet } from './sheets/expense.js';
import { initAddSheet } from './sheets/addExpense.js';
import { initAddCar, initMileage } from './sheets/addCar.js';
import { garage, mountGarage } from './screens/garage.js';
import { stats, mountStats } from './screens/stats.js';
import { me, mountMe } from './screens/me.js';
import { initSheets } from './ui/sheet.js';
import { sync, start as startSync, createInvite, acceptInvite, logout } from './data/sync.js';
import { syncHTML } from './screens/me.js';
import { needsOnboarding, openOnboarding } from './screens/onboarding.js';
import { fmt } from './ui/format.js';
import { CATEGORIES } from './data/categories.js';
import { uah, esc } from './ui/format.js';
import { aurum, loadAurum, linkAurum, unlinkAurum, aurumCardHTML, aurumBannerHTML, initAurumSheet } from './sheets/aurum.js';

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
  <form class="sheet xsheet tall glass strong" aria-labelledby="addttl" novalidate></form>
  <form class="sheet vsheet glass strong" aria-labelledby="vinttl" novalidate></form>
  <form class="sheet ksheet glass strong" aria-label="Пробег" novalidate></form>
  <form class="sheet esheet glass strong" aria-labelledby="expttl" novalidate></form>
  <form class="sheet asheet glass strong" aria-labelledby="aurttl" novalidate></form>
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

/**
 * Линза едет к вкладке с лёгким пружинным перелётом. Перелёт небольшой и не выходит за края дока
 * Сдвиг задаём свойством translate, а не transform: «scale» (прыжок, увеличение при перетаскивании)
 * умножал сдвиг из transform, и у крайней вкладки «Я» линза улетала вправо под кнопку «+».
 */
function lensTo(i, hop) {
  const btns = $$('.tabbar button');
  const b = btns[i];
  const to = b.offsetLeft - 4;
  const max = btns[btns.length - 1].offsetLeft - 4;
  const from = parseFloat(getComputedStyle(lens).translate) || 0;
  lens.getAnimations().filter((a) => a.id === 'lens').forEach((a) => a.cancel());
  lens.style.translate = `${to}px 0`;
  const d = to - from;
  if (Math.abs(d) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Перелёт: до 8% пути, не больше 8px и не дальше 3px за крайней вкладкой.
    const over = Math.max(-3, Math.min(max + 3, to + Math.sign(d) * Math.min(8, Math.abs(d) * 0.08)));
    const anim = lens.animate([
      { translate: `${from}px 0` },
      { translate: `${over}px 0`, offset: 0.62, easing: 'cubic-bezier(.3,0,.4,1)' },
      { translate: `${to}px 0` },
    ], { duration: 520, easing: 'cubic-bezier(.25,.8,.3,1)' });
    anim.id = 'lens';
  }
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
  if (i === 3) mountMe(s, { app, applyTheme, island, rerender: () => show(3, { hop: false }), syncNow: () => runSync(true), invite: shareInvite, join: joinGarage, dropInvite: () => { setInvite(''); show(3, { hop: false }); }, logout: doLogout });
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
    lens.style.translate = `${x}px 0`;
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
// Экран не увеличивается щипком и двойным тапом, как в Aurum (Safari на iOS игнорирует user-scalable=no).
document.addEventListener('gesturestart', (e) => e.preventDefault());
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
  const aa = e.target.closest('[data-act^="aurum-"]')?.dataset.act;
  if (aa) aurumAct(aa);
  const km = tab === 0 && e.target.closest('[data-act="km"]');
  if (km) mileage.open(km.dataset.id);
  const ex = e.target.closest('[data-exp]');
  if (ex) expSheet.open(ex.dataset.exp);
});
view.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-exp], .aurum-banner')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Enter' && e.target.id === 'aurumCode') aurumAct('aurum-link');
});
view.addEventListener('input', (e) => {
  if (e.target.id !== 'aurumCode') return;
  // XXXX-XXXX: буквы и цифры, дефис ставим сами
  const v = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 8);
  e.target.value = v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v;
});

/* Aurum: подключение кодом и заправки этого месяца */
const aurumSheet = initAurumSheet(app, { onChange: () => { renderAurum(); refreshHome(); }, island });
function renderAurum() {
  const s = view.querySelector('.scr:not(.out)');
  const card = s?.querySelector('.aurum-card');
  if (card) card.innerHTML = aurumCardHTML();
  const slot = s?.querySelector('.aurum-slot');
  if (slot) slot.innerHTML = aurumBannerHTML();
}
async function refreshAurum() {
  await loadAurum();
  renderAurum();
  // сервер сам записал траты из Aurum (не заправки): забираем их и показываем
  const n = aurum.state?.imported || 0;
  if (n) {
    aurum.state.imported = 0;
    if (await startSync(store)) show(tab, { hop: false });
    island('Aurum', `${n === 1 ? 'Добавлена трата' : `Добавлено трат: ${n}`} из «${esc(aurum.state.category || 'Транспорт')}»`, true);
  }
}
async function aurumAct(act) {
  if (act === 'aurum-open') return aurumSheet.open();
  if (act === 'aurum-link') {
    const v = view.querySelector('#aurumCode')?.value || '';
    if (v.replace(/-/g, '').length !== 8) { aurum.err = 'Введите 8 символов кода из Aurum'; return renderAurum(); }
    aurum.busy = true; renderAurum();
    const ok = await linkAurum(v);
    renderAurum();
    if (ok) island('Aurum', 'Подключён, заправки появятся на «Общем»', true);
  }
  if (act === 'aurum-unlink') {
    try { await unlinkAurum(); island('Aurum', 'Отключён', true); } catch { island('Aurum', 'Не получилось, проверьте интернет'); }
    renderAurum();
  }
}
/* записанную трату можно открыть и удалить */
const expSheet = initExpenseSheet(app, (item, notCar) => {
  island(esc(CATEGORIES[item.cat].name), notCar ? `−${uah(item.amount)} убрано: не для машины` : `Трата −${uah(item.amount)} удалена`, true);
  if (item.cat === 'service') return show(tab, { hop: false });
  refreshHome();
}, (exp) => addSheet.open(exp));
/** Обновить суммы и список трат на «Общем», не перерисовывая экран. */
function refreshHome() {
  const s = view.querySelector('.scr:not(.out)');
  if (tab !== 0 || !s) return;
  // Трата принесла новый пробег: одометр и следующее ТО на «Общем» перерисовываем целиком.
  const odo = s.querySelector('.odo [data-roll]');
  if ((odo ? +odo.dataset.roll : 0) !== (store.car().km || 0)) return show(0, { hop: false });
  const total = s.querySelector('.month-total');
  if (total) roll(total, store.monthly(1)[0].sum);
  const avg = s.querySelector('.month-avg');
  if (avg) avg.textContent = avgLabel();
  const recent = s.querySelector('.recent');
  if (recent) recent.innerHTML = recentHTML();
}

/* аккаунт Google, общий гараж и синхронизация */
async function runSync(announce) {
  const changed = await startSync(store);
  store.cloud = Boolean(sync.account);
  if (sync.account) refreshAurum();
  if (changed) {
    applyCar();
    applyTheme();
    show(tab, { hop: false });
  }
  if (announce) {
    if (sync.status === 'ok') island('Облако', 'Данные синхронизированы', true);
    else if (sync.status === 'unauthorized') island('Облако', 'Вход истёк, войдите снова');
    else if (sync.status !== 'off') island('Облако', 'Пока не получилось, данные на телефоне');
  }
}

function setInvite(code) {
  try { code ? localStorage.setItem('garage:invite', code) : localStorage.removeItem('garage:invite'); } catch {}
}

async function shareInvite() {
  try {
    const { url } = await createInvite();
    const text = 'Присоединяйся к нашему гаражу: машины и траты будут общими.';
    if (navigator.share) {
      await navigator.share({ title: 'Гараж', text, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      island('Приглашение', 'Ссылка скопирована, действует 7 дней', true);
    }
  } catch {
    island('Приглашение', 'Не получилось, проверьте интернет');
  }
}

async function joinGarage() {
  try {
    await acceptInvite(localStorage.getItem('garage:invite'));
    setInvite('');
    await runSync(false);
    island('Общий гараж', 'Теперь у вас общие машины и траты', true);
  } catch (e) {
    if (e.error === 'invite_invalid') setInvite('');
    island('Приглашение', e.error === 'invite_invalid' ? 'Ссылка устарела, попросите новую' : 'Не получилось, проверьте интернет');
  }
  show(3, { hop: false });
}

async function doLogout() {
  await logout();
  store.cloud = false;
  show(3, { hop: false });
  island('Google', 'Вы вышли, данные остались на телефоне', true);
}

/* ссылка-приглашение ?invite=… и результат входа #3?login=… */
const params = new URLSearchParams(location.search);
if (/^[0-9a-f]{24}$/.test(params.get('invite') || '')) setInvite(params.get('invite'));
if (params.has('invite')) history.replaceState(null, '', location.pathname + location.hash);
const [hashTab, hashQuery] = location.hash.slice(1).split('?');
const hashParams = new URLSearchParams(hashQuery || '');
const login = hashParams.get('login');
// Токен сессии приходит во фрагменте после входа: сохраняем и сразу убираем из адреса.
if (/^[0-9a-f]{64}$/.test(hashParams.get('s') || '')) sync.session = hashParams.get('s');
if (hashQuery) history.replaceState(null, '', location.pathname + location.search + '#' + hashTab);
if (login === 'ok') setInvite(''); // приглашение принято на сервере при входе
const LOGIN_ERR = { not_configured: 'Вход через Google ещё не настроен', state: 'Вход прервался, попробуйте ещё раз' };
sync.onChange(() => {
  const c = view.querySelector('.scr:not(.out) .sync-card');
  if (c) c.innerHTML = syncHTML();
});

/* после сохранения траты: «остров» и обновление «Общего» на месте */
const addSheet = initAddSheet(app, (item, edited) => {
  const k = CATEGORIES[item.cat];
  island(esc(item.note ? `${k.name} · ${item.note}` : k.name), edited ? 'Изменения сохранены' : `−${uah(item.amount)} записано`, true);
  // ТО меняет регламент: «Общее» и «Гараж» перерисовываем целиком.
  if (item.cat === 'service') return tab === 1 ? show(1, { hop: false }) : show(0, { hop: tab !== 0 });
  if (tab !== 0) return show(0);
  refreshHome();
});

applyTheme();
applyCar();
show(params.get('invite') ? 3 : Math.min(3, Math.max(0, +hashTab || 0)), { hop: false });
addEventListener('resize', () => lensTo(tab, false));
runSync(false).then(() => {
  // Экран знакомства: один раз на аккаунт, сразу после первого входа.
  if (needsOnboarding()) {
    return openOnboarding(app, { onDone: () => { applyCar(); applyTheme(); show(0, { hop: false }); } });
  }
  if (login === 'ok' && sync.account) island(esc(sync.account.name || 'Google'), 'Вы вошли, данные синхронизированы', true);
  else if (login && login !== 'ok') island('Google', LOGIN_ERR[login] || 'Не получилось войти');
});

/* второй телефон в общем гараже: подтягиваем его траты, когда приложение снова на экране и раз в минуту */
let lastPull = Date.now();
function pull() {
  if (!sync.account || document.hidden || document.querySelector('.onb') || app.classList.contains('modal')) return;
  if (Date.now() - lastPull < 20000) return;
  lastPull = Date.now();
  runSync(false);
}
document.addEventListener('visibilitychange', pull);
setInterval(pull, 60000);

/* новая версия на сайте: перезагружаемся сами, когда на экране ничего не открыто
   (приложение с экрана «Домой» на iPhone может жить в памяти часами и показывать старую версию) */
let freshAt = 0;
async function checkVersion() {
  if (!import.meta.env.PROD || document.hidden || Date.now() - freshAt < 30000) return;
  freshAt = Date.now();
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { build } = await r.json();
    if (!build || build === __BUILD__) return;
    if (document.querySelector('.onb') || app.classList.contains('modal') || app.classList.contains('addopen') || document.querySelector('.sheet.open, .sheet[aria-hidden="false"]')) {
      freshAt = 0; // лист открыт: проверим ещё раз позже
      return;
    }
    location.reload();
  } catch {}
}
document.addEventListener('visibilitychange', checkVersion);
setInterval(checkVersion, 60000);
checkVersion();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}
