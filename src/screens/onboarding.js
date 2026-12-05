// Экран знакомства: один раз на аккаунт, сразу после первого входа через Google.
// Шаги: Привет, Имя, Машина (VIN или вручную, цвет), Пробег (+ последнее ТО), АЗС, Уведомления, Готово.
// Приглашённым в общий гараж шаги «Машина» и «Пробег» не показываем: машина уже есть.
import { store } from '../data/store.js';
import { sync, saveMe } from '../data/sync.js';
import { cleanVin, VIN_RE, decodeVin } from '../data/vin.js';
import { planFor, oilItem } from '../data/plan.js';
import { CATALOG, badge } from '../data/stations.js';
import { carSvg } from '../cars/carImage.js';
import { fmt, esc } from '../ui/format.js';

const BASE = import.meta.env.BASE_URL;
const SONATA_IMG = 'cars/sonata-grey.png';
const DEMO_VIN = 'KMHL341CBLA123456';
const SHADOW = 'drop-shadow(0 16px 16px rgba(0,0,0,.2))';
// Цвет: название, цвет кузова, как перекрасить серую картинку Sonata.
const COLORS = [
  ['Графит', '#55585e', 'graphite grey', ''],
  ['Белый', '#f1f2f4', 'white', 'brightness(1.9) saturate(0)'],
  ['Чёрный', '#121316', 'black', 'brightness(.45)'],
  ['Синий', '#1f3f8f', 'blue', 'sepia(1) hue-rotate(185deg) saturate(3) brightness(.75)'],
  ['Красный', '#a3141c', 'red', 'sepia(1) hue-rotate(-30deg) saturate(5) brightness(.7)'],
];
const STATIONS = CATALOG['Украина'].split(',').slice(0, 10);
const NOTIFY = [
  ['service', 'tool', '#0a84ff', 'ТО по регламенту', 'за 500 км до срока'],
  ['tires', 'tire', '#5e5ce6', 'Сезонная переобувка', 'по погоде'],
  ['insurance', 'shield', '#30d158', 'Страховка', 'за 30 дней'],
  ['fuel', 'fuel', '#ff9f0a', 'Напомнить записать заправку', 'если давно не было'],
];
const I = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8V20h3.2l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.8-.6-.6-2.8z"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  tire: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  fuel: '<path d="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M3 20h12M7 8h4"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  chart: '<path d="M6 19v-6M12 19V6M18 19v-9"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  users: '<circle cx="9" cy="9" r="3.5"/><path d="M3 19c.8-3 3-4.5 6-4.5s5.2 1.5 6 4.5"/><circle cx="17" cy="8" r="2.5"/><path d="M16 13.5c2.4 0 4.2 1.4 5 4"/>',
};
const ic = (k, bg) => `<span class="ob-ico" style="background:${bg}"><svg viewBox="0 0 24 24">${I[k]}</svg></span>`;
const doneKey = (email) => `garage:onboarded:${email}`;

/** Нужно ли показать знакомство этому аккаунту. */
export function needsOnboarding() {
  const a = sync.account;
  if (!a || a.onboarded) return false;
  try { return !localStorage.getItem(doneKey(a.email)); } catch { return true; }
}

/** Пригласили в чужой гараж: в гараже уже кто-то был раньше. */
const invited = () => sync.members.length > 1 && sync.members[0].email !== sync.account?.email;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

/**
 * Открыть знакомство поверх приложения.
 * @param {HTMLElement} app
 * @param {{ onDone: () => void }} opts
 */
export function openOnboarding(app, { onDone }) {
  const cur = store.car();
  const hasDemoCar = cur && cur.vin === DEMO_VIN;
  const S = {
    i: 0,
    name: (sync.account?.name || store.prefs.name || '').split(' ')[0],
    mode: 0, vin: '', found: null, decoding: false, color: 0,
    manual: { make: '', model: '', year: '' },
    km: hasDemoCar ? '' : String(cur?.km || ''), lastTo: '',
    carSkipped: false,
    my: new Set(store.prefs.myStations.filter((n) => STATIONS.includes(n))),
    notify: { service: true, tires: true, insurance: true, fuel: true, ...store.prefs.notify },
    asked: false, granted: false,
  };
  const order = invited() ? [0, 1, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const pos = () => order.indexOf(S.i);

  const el = document.createElement('div');
  el.className = 'onb';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Знакомство с Garage');
  el.innerHTML = `<div class="wall" aria-hidden="true"><i class="o1"></i><i class="o2"></i><i class="o3"></i><i class="grain"></i></div>
    <div class="ob-top hide"><button type="button" class="ob-circ glass" data-act="back" aria-label="Назад"><svg viewBox="0 0 24 24">${I.back}</svg></button><div class="ob-prog"><i></i></div><button type="button" class="ob-skip" data-act="skip">Пропустить</button></div>
    <div class="ob-view"></div>
    <div class="ob-bottom"><button type="button" class="ob-cta" data-act="next">Начать</button></div>`;
  app.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const $ = (q) => el.querySelector(q);
  const view = $('.ob-view'), cta = $('.ob-cta'), top = $('.ob-top');

  /* ---------- данные машины ---------- */
  const isSonata = () => {
    const c = carData();
    return /hyundai/i.test(c.make) && /sonata/i.test(c.model);
  };
  function carData() {
    if (S.mode === 0 && S.found) return { make: S.found.make || '', model: S.found.model || '', year: S.found.year || null, trim: S.found.engine || '', vin: S.vin };
    return { make: S.manual.make.trim(), model: S.manual.model.trim(), year: +S.manual.year || null, trim: '', vin: '' };
  }
  const carName = () => { const c = carData(); return [c.make, c.model, c.year].filter(Boolean).join(' ') || 'Ваша машина'; };
  const carReady = () => { const c = carData(); return Boolean(c.make && c.model); };
  const filterFor = (i) => [COLORS[i][3], SHADOW].filter(Boolean).join(' ');
  const preview = (cls = '') => isSonata()
    ? `<img class="${cls}" src="${BASE}${SONATA_IMG}" alt="" style="filter:${filterFor(S.color)}">`
    : carSvg(COLORS[S.color][1], cls);

  function toHint(short) {
    const k = +S.km || 0, l = +S.lastTo || 0;
    // Интервал ТО берём из регламента машины (пункт «масло»), как и на главном экране.
    const plan = !invited() && !S.carSkipped && carReady() ? planFor({ ...carData(), km: k }).items : store.car()?.plan;
    const every = oilItem(plan)?.every || 15000;
    if (!k) return 'Введите пробег';
    if (l > k) return 'Последнее ТО не может быть больше текущего пробега';
    const next = (l ? l : Math.floor(k / every) * every) + every, left = next - k;
    return left <= 0 ? `ТО просрочено на ${fmt(-left)} км` : `${short ? '' : `Следующее ТО на ${fmt(next)} км · `}через ${fmt(left)} км`;
  }

  /* ---------- экраны ---------- */
  const vinHTML = () => `<label class="ob-field" style="margin-top:12px"><input id="ob-vin" value="${esc(S.vin)}" maxlength="20" placeholder="KMHL341CBLA123456" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="VIN" class="mono"><span class="unit vc">${S.vin.length}/17</span></label>
    <div class="ticks${S.vin.length === 17 ? ' full' : ''}">${Array.from({ length: 17 }, (_, i) => `<i class="${i < S.vin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="ob-hint" id="ob-vh">VIN есть в техпаспорте и под лобовым стеклом</div>
    <div id="ob-decw">${S.found ? decHTML(true) + colorHTML() : ''}</div>`;
  const manHTML = () => `<div class="ob-row2" style="margin-top:12px"><label class="ob-field"><input data-man="make" value="${esc(S.manual.make)}" placeholder="Марка" aria-label="Марка" autocomplete="off"></label><label class="ob-field"><input data-man="model" value="${esc(S.manual.model)}" placeholder="Модель" aria-label="Модель" autocomplete="off"></label></div>
    <span class="ob-lbl">Год выпуска</span><label class="ob-field"><input data-man="year" inputmode="numeric" value="${esc(S.manual.year)}" maxlength="4" aria-label="Год выпуска"></label>
    <p class="ob-hint" style="margin-top:10px">Без VIN регламент будет общим для модели. VIN можно добавить позже.</p>${colorHTML()}`;
  function decHTML(done) {
    const f = S.found || {};
    const rows = [
      ['Производитель', f.make || 'Не определили, можно вписать вручную'],
      ['Год выпуска', f.year ? String(f.year) : 'Не определили'],
      ['Модель и двигатель', [f.model, f.engine].filter(Boolean).join(' · ') || 'Нет в открытой базе'],
      ['Регламент ТО', `${planFor({ ...carData(), km: 0 }).items.length} работ`],
    ];
    return `<div class="glass ob-dec">${rows.map(([a, b]) => `<div class="${done ? 'ok' : ''}"><span class="ck">✓</span><span>${a}<small>${esc(b)}</small></span></div>`).join('')}</div>`;
  }
  const colorHTML = () => `<div class="ob-carpv">${preview()}</div><div class="ob-colors">${COLORS.map(([n, h], i) => `<button type="button" data-col="${i}" class="${i === S.color ? 'on' : ''}" style="background:${h}" aria-label="${n}" aria-pressed="${i === S.color}"></button>`).join('')}</div><p class="ob-hint" style="text-align:center">Цвет: ${COLORS[S.color][0]}</p>`;
  function confetti() {
    const cs = ['#0a84ff', '#30d158', '#ff9f0a', '#ff375f', '#5e5ce6', '#2fd2c4'];
    let h = '';
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 160;
      h += `<i style="background:${cs[i % 6]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 80}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${0.3 + Math.random() * 0.2}s"></i>`;
    }
    return h;
  }
  const a2hs = () => isIOS() && !isStandalone();

  const screens = {
    0: () => `<div class="ob-st ob-wel"><div class="ob-appicon a" style="--i:0;background-image:url(${BASE}icons/icon-512.png)"></div><h2 class="a" style="--i:1">Garage</h2><p class="ob-sub a" style="--i:2;margin:0">Траты на машину и плановое ТО<br>по VIN и пробегу.</p>
      <div class="ob-feat a" style="--i:3">${[['tool', '#0a84ff', 'Полный регламент ТО по VIN'], ['bell', '#ff3b30', 'Напоминания до того, как станет поздно'], ['chart', '#ff9f0a', 'Сколько стоит каждый километр']].map(([k, c, t]) => `<div>${ic(k, c)}<span>${t}</span></div>`).join('')}</div>
      <div class="a" style="--i:4"><span class="ob-acct glass"><span class="g">G</span>Вход через Google выполнен</span></div></div>`,
    1: () => `<div class="ob-st"><h2 class="a">Как к вам обращаться?</h2><p class="ob-sub a" style="--i:1">Имя взяли из Google, можно поменять. Оно видно участникам общего гаража.</p>
      <label class="ob-field a" style="--i:2"><input id="ob-nm" value="${esc(S.name)}" maxlength="30" autocomplete="given-name" aria-label="Имя"></label>
      <div class="a" style="--i:3;margin-top:22px;display:flex;align-items:center;gap:14px"><div class="ob-ava">${esc((S.name.trim()[0] || '?').toUpperCase())}</div><span class="ob-sub" style="margin:0">Так вас будут видеть<br>в гараже и уведомлениях</span></div></div>`,
    2: () => `<div class="ob-st"><h2 class="a">${hasDemoCar ? 'Какая у вас машина?' : 'Добавим вашу машину'}</h2><p class="ob-sub a" style="--i:1">По VIN найдём марку, модель, год и регламент ТО.</p>
      <div class="ob-seg glass a" style="--i:2"><i class="lz" style="transform:translateX(${S.mode * 100}%)"></i><button type="button" data-mode="0">По VIN</button><button type="button" data-mode="1">Вручную</button></div>
      <div class="ob-carbody a" style="--i:3">${S.mode === 0 ? vinHTML() : manHTML()}</div></div>`,
    3: () => `<div class="ob-st"><h2 class="a">Какой сейчас пробег?</h2><p class="ob-sub a" style="--i:1">Посмотрите на одометр. От этого числа считаем, когда следующее ТО.</p>
      <div class="ob-odo a" style="--i:2"><span id="ob-odov">${fmt(+S.km || 0)}</span><small>км</small></div>
      <label class="ob-field a" style="--i:3"><input id="ob-km" inputmode="numeric" value="${esc(S.km)}" maxlength="7" placeholder="Например, 87340" aria-label="Пробег"><span class="unit">км</span></label>
      <span class="ob-lbl a" style="--i:4">Пробег на последнем ТО</span>
      <label class="ob-field a" style="--i:4"><input id="ob-lto" inputmode="numeric" value="${esc(S.lastTo)}" maxlength="7" placeholder="Если помните" aria-label="Пробег на последнем ТО"><span class="unit">км</span></label>
      <div class="ob-hint a" style="--i:5" id="ob-tohint">${toHint()}</div></div>`,
    4: () => `<div class="ob-st"><h2 class="a">Где вы заправляетесь?</h2><p class="ob-sub a" style="--i:1">Эти АЗС будут первыми при записи заправки. Сети других стран можно добавить во вкладке «Я».</p>
      <div class="ob-chips a" style="--i:2">${STATIONS.map((n) => { const b = badge(n); return `<button type="button" class="ob-chip${S.my.has(n) ? ' on' : ''}" data-st="${esc(n)}" aria-pressed="${S.my.has(n)}"><span class="stb" style="background:${b.bg};color:${b.fg}">${esc(b.abbr)}</span>${esc(n)}</button>`; }).join('')}</div>
      <p class="ob-hint a" style="--i:3;margin-top:14px" id="ob-stc">Выбрано: ${S.my.size}</p></div>`,
    5: () => `<div class="ob-st"><h2 class="a">Напоминать вовремя</h2><p class="ob-sub a" style="--i:1">Пришлём push на iPhone, даже если приложение закрыто.</p>
      <div class="glass ob-list a" style="--i:2">${NOTIFY.map(([k, icon, c, t, s]) => `<div class="li">${ic(icon, c)}<div class="tx">${t}<small>${s}</small></div><button type="button" class="tg${S.notify[k] ? ' on' : ''}" data-tg="${k}" role="switch" aria-checked="${!!S.notify[k]}" aria-label="${t}"></button></div>`).join('')}</div>
      ${a2hs() ? `<div class="glass ob-a2hs a" style="--i:3"><b>Сначала установите на экран «Домой»</b><div><b class="n">1</b><span>В Safari нажмите <span class="shr"><svg viewBox="0 0 24 24">${I.share}</svg></span> «Поделиться»</span></div><div><b class="n">2</b><span>Выберите «На экран Домой»</span></div><div><b class="n">3</b><span>Откройте Garage с иконки и разрешите уведомления</span></div></div>` : ''}
      ${S.asked ? `<p class="ob-hint a" style="--i:4;color:${S.granted ? 'var(--ok)' : 'var(--mut)'}">${S.granted ? '✓ Уведомления разрешены' : 'Можно включить позже во вкладке «Я»'}</p>` : ''}</div>`,
    6: () => {
      const withCar = !invited() && !S.carSkipped && carReady();
      const car = withCar ? carName() : `${store.car().make} ${store.car().model}`;
      const km = +S.km || store.car().km || 0;
      return `<div class="ob-st ob-done"><div class="ob-burst">${confetti()}</div><div class="ob-drive">${withCar ? preview() : '<span class="ob-appicon" style="background-image:url(' + BASE + 'icons/icon-512.png)"></span>'}</div>
      <h2 class="a" style="--i:2">Всё готово${S.name.trim() ? `, ${esc(S.name.trim())}` : ''}!</h2><p class="ob-sub a" style="--i:3">${invited() ? 'Вы в общем гараже: машины и траты общие.' : 'Гараж собран. Регламент посчитан от вашего пробега.'}</p>
      <div class="glass ob-list a" style="--i:4"><div class="li">${ic('gauge', '#0a84ff')}<div class="tx">${esc(car)}<small>${withCar ? `${COLORS[S.color][0]} · ` : ''}${fmt(km)} км</small></div></div>
      ${invited() ? '' : `<div class="li">${ic('tool', '#ff9f0a')}<div class="tx">Следующее ТО<small>${+S.km ? toHint(true) : 'Укажите пробег во вкладке «Гараж»'}</small></div></div>`}
      <div class="li">${ic('users', '#30d158')}<div class="tx">Общий гараж<small>${invited() ? `Вместе с ${esc(sync.members[0].name || sync.members[0].email)}` : 'Пригласить семью можно во вкладке «Я»'}</small></div></div></div></div>`;
    },
  };

  /* ---------- навигация ---------- */
  function valid() {
    if (S.i === 1) return S.name.trim().length > 0;
    if (S.i === 2) return S.mode === 0 ? Boolean(S.found) && carReady() : carReady();
    if (S.i === 3) return +S.km > 0 && (+S.lastTo || 0) <= +S.km;
    if (S.i === 4) return S.my.size > 0;
    return true;
  }
  function ctaText() {
    if (S.i === 0) return 'Начать';
    if (S.i === 2 && S.mode === 0 && !S.found) return S.decoding ? 'Ищем по VIN…' : VIN_RE.test(S.vin) ? 'Найти машину' : 'Введите VIN';
    if (S.i === 5 && !S.asked) return 'Разрешить уведомления';
    if (S.i === 6) return 'Открыть гараж';
    return 'Дальше';
  }
  function refresh() {
    cta.textContent = ctaText();
    const canFind = S.i === 2 && S.mode === 0 && !S.found && !S.decoding && VIN_RE.test(S.vin);
    cta.disabled = !(valid() || canFind);
    const p = pos();
    top.classList.toggle('hide', S.i === 0 || S.i === 6);
    $('.ob-prog i').style.transform = `scaleX(${p / (order.length - 1)})`;
    $('.ob-skip').style.visibility = S.i === 1 ? 'hidden' : 'visible';
  }
  function go(i) {
    const d = order.indexOf(i) >= pos() ? 1 : -1;
    const old = view.querySelector('.ob-st:not(.out)');
    if (old) {
      old.style.setProperty('--d', d);
      old.classList.add('out');
      setTimeout(() => old.remove(), 360);
    }
    const w = document.createElement('div');
    w.innerHTML = screens[i]();
    const s = w.firstElementChild;
    s.classList.add('in');
    s.style.setProperty('--d', d);
    view.appendChild(s);
    S.i = i;
    refresh();
  }
  const next = () => go(order[Math.min(order.length - 1, pos() + 1)]);
  const prev = () => pos() > 0 && go(order[pos() - 1]);
  const curSt = () => view.querySelector('.ob-st:not(.out)');

  async function decode() {
    S.decoding = true;
    refresh();
    const w = curSt().querySelector('#ob-decw');
    S.found = null;
    w.innerHTML = decHTML(false);
    const d = await decodeVin(S.vin);
    if (S.i !== 2 || S.mode !== 0) { S.decoding = false; return; }
    S.found = { ...d };
    w.innerHTML = decHTML(false);
    w.querySelectorAll('.ob-dec > div').forEach((x, i) => setTimeout(() => x.classList.add('ok'), 250 + i * 380));
    setTimeout(() => {
      S.decoding = false;
      if (!S.found.make || !S.found.model) {
        // Открытая база не знает модель: переключаем на ручной ввод с тем, что нашли.
        S.manual = { make: S.found.make || '', model: S.found.model || '', year: S.found.year ? String(S.found.year) : '' };
        S.mode = 1;
        const body = curSt().querySelector('.ob-carbody');
        curSt().querySelector('.ob-seg .lz').style.transform = 'translateX(100%)';
        body.innerHTML = `<p class="ob-hint err" style="margin-top:12px">Модели нет в открытой базе. Впишите марку и модель, VIN сохраним.</p>${manHTML()}`;
        S.manual.vin = S.vin;
      } else {
        w.insertAdjacentHTML('beforeend', colorHTML());
        const st = curSt();
        st.scrollTo({ top: st.scrollHeight, behavior: 'smooth' });
      }
      refresh();
    }, 250 + 4 * 380);
  }

  async function askNotify() {
    S.asked = true;
    if ('Notification' in window && (!isIOS() || isStandalone())) {
      try { S.granted = (await Notification.requestPermission()) === 'granted'; } catch { S.granted = false; }
    }
    go(5);
    if (S.granted) setTimeout(next, 900);
  }

  /* ---------- сохранение ---------- */
  function applyCar() {
    if (invited()) return;
    const cur0 = store.car();
    const km = +S.km || 0, lastTo = +S.lastTo || 0;
    // Масло меняли ровно на последнем ТО; остальное считаем кратно интервалу.
    const oil = (items) => oilItem(items);
    const withLast = (plan) => (lastTo ? plan.items.map((p) => (p === oil(plan.items) ? { ...p, last: lastTo } : p.unit === 'км' ? { ...p, last: Math.floor(lastTo / p.every) * p.every } : p)) : plan.items);
    if (!S.carSkipped && carReady()) {
      const c = carData();
      const col = COLORS[S.color];
      const car = {
        ...c, vin: c.vin || S.manual.vin || '', km: km || (hasDemoCar ? 0 : cur0?.km || 0), ...(km ? { kmAt: new Date().toISOString() } : {}),
        color: col[1], paint: col[2], serviceEvery: 15000, kmPerDay: 40,
        ...(isSonata() ? { image: SONATA_IMG, imgFilter: col[3] ? `${col[3]} ${SHADOW}` : '' } : { image: '', imgFilter: '' }),
      };
      const plan = planFor(car);
      if (hasDemoCar) store.updateCar(cur0.id, { ...car, plate: '', plan: withLast(plan), planSrc: plan.src });
      else store.addCar({ ...car, plan: withLast(plan), planSrc: plan.src, palette: ['#4f7cff', '#2fd2c4', '#b48cff'] });
    } else if (hasDemoCar) {
      // Шаг «Машина» пропущен: демо-машина остаётся, но её примерные VIN, номер, пробег и отметки ТО убираем.
      const plan = planFor({ ...cur0, km });
      store.updateCar(cur0.id, { vin: '', plate: '', km, ...(km ? { kmAt: new Date().toISOString() } : {}), kmPerDay: 40, plan: withLast(plan), planSrc: plan.src });
    } else if (km && cur0) {
      const plan = { items: (cur0.plan || planFor({ ...cur0, km }).items) };
      store.updateCar(cur0.id, { km, kmAt: new Date().toISOString(), plan: lastTo ? withLast(plan) : plan.items });
    }
  }
  async function finish() {
    cta.disabled = true;
    cta.textContent = 'Открываем…';
    const name = S.name.trim();
    store.savePrefs({ name, myStations: [...S.my, ...store.prefs.myStations.filter((n) => !STATIONS.includes(n))], notify: { ...store.prefs.notify, ...S.notify } });
    applyCar();
    try { localStorage.setItem(doneKey(sync.account.email), '1'); } catch {}
    sync.account = { ...sync.account, name, onboarded: true };
    saveMe({ name, onboarded: true }).catch(() => {});
    el.classList.remove('on');
    setTimeout(() => { el.remove(); onDone(); }, 450);
  }

  /* ---------- события ---------- */
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-mode],[data-col],[data-st],[data-tg]');
    if (!t) return;
    const a = t.dataset.act;
    if (a === 'next') {
      if (S.i === 2 && S.mode === 0 && !S.found) return VIN_RE.test(S.vin) && !S.decoding && decode();
      if (S.i === 2) S.carSkipped = false;
      if (S.i === 5 && !S.asked) return askNotify();
      if (S.i === 6) return finish();
      return next();
    }
    if (a === 'back') return prev();
    if (a === 'skip') {
      if (S.i === 2) S.carSkipped = true;
      if (S.i === 3) { S.km = ''; S.lastTo = ''; }
      return next();
    }
    if (t.dataset.mode) {
      S.mode = +t.dataset.mode;
      t.parentNode.querySelector('.lz').style.transform = `translateX(${S.mode * 100}%)`;
      curSt().querySelector('.ob-carbody').innerHTML = S.mode === 0 ? vinHTML() : manHTML();
      return refresh();
    }
    if (t.dataset.col) {
      S.color = +t.dataset.col;
      const st = curSt();
      st.querySelector('.ob-carpv').innerHTML = preview();
      st.querySelectorAll('.ob-colors button').forEach((b, i) => { b.classList.toggle('on', i === S.color); b.setAttribute('aria-pressed', String(i === S.color)); });
      st.querySelector('.ob-colors + .ob-hint').textContent = `Цвет: ${COLORS[S.color][0]}`;
      return;
    }
    if (t.dataset.st) {
      const n = t.dataset.st;
      S.my.has(n) ? S.my.delete(n) : S.my.add(n);
      t.classList.toggle('on', S.my.has(n));
      t.setAttribute('aria-pressed', String(S.my.has(n)));
      $('#ob-stc').textContent = `Выбрано: ${S.my.size}`;
      return refresh();
    }
    if (t.dataset.tg) {
      const k = t.dataset.tg;
      S.notify[k] = !S.notify[k];
      t.classList.toggle('on', S.notify[k]);
      t.setAttribute('aria-checked', String(S.notify[k]));
    }
  });

  el.addEventListener('input', (e) => {
    const t = e.target, st = t.closest('.ob-st');
    if (!st || st.classList.contains('out')) return;
    if (t.id === 'ob-nm') {
      S.name = t.value;
      st.querySelector('.ob-ava').textContent = (S.name.trim()[0] || '?').toUpperCase();
    } else if (t.id === 'ob-vin') {
      const raw = t.value.toUpperCase(), cl = cleanVin(raw);
      if (cl !== raw.replace(/\s/g, '').slice(0, 17)) {
        const h = st.querySelector('#ob-vh');
        h.classList.add('err');
        h.textContent = /[IOQ]/.test(raw) ? 'Букв I, O и Q в VIN не бывает. Проверьте 1, 0 и 9' : 'Только латинские буквы и цифры';
        clearTimeout(h._t);
        h._t = setTimeout(() => { h.classList.remove('err'); h.textContent = 'VIN есть в техпаспорте и под лобовым стеклом'; }, 2200);
      }
      t.value = cl;
      S.vin = cl;
      S.found = null;
      st.querySelector('#ob-decw').innerHTML = '';
      st.querySelector('.vc').textContent = `${cl.length}/17`;
      st.querySelectorAll('.ticks i').forEach((x, i) => x.classList.toggle('on', i < cl.length));
      st.querySelector('.ticks').classList.toggle('full', cl.length === 17);
    } else if (t.dataset.man) {
      S.manual[t.dataset.man] = t.dataset.man === 'year' ? t.value.replace(/\D/g, '') : t.value;
      if (t.dataset.man === 'year') t.value = S.manual.year;
      const pv = st.querySelector('.ob-carpv');
      if (pv) pv.innerHTML = preview();
    } else if (t.id === 'ob-km' || t.id === 'ob-lto') {
      t.value = t.value.replace(/\D/g, '');
      S.km = st.querySelector('#ob-km').value;
      S.lastTo = st.querySelector('#ob-lto').value;
      st.querySelector('#ob-odov').textContent = fmt(+S.km || 0);
      const h = st.querySelector('#ob-tohint');
      h.textContent = toHint();
      h.classList.toggle('err', (+S.lastTo || 0) > (+S.km || 0) && +S.km > 0);
    }
    refresh();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input') && !cta.disabled) { e.preventDefault(); cta.click(); }
  });

  go(0);
}
