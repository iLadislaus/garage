// Лист «Новая трата»: категория, сумма с клавиатуры, детали по категории.
import { store } from '../data/store.js';
import { CATEGORIES } from '../data/categories.js';
import { badge, FUELS, WASH, TIRE_TYPES } from '../data/stations.js';
import { ic } from '../ui/icons.js';
import { fmt, esc } from '../ui/format.js';
import { openSheet, closeSheet, isOpen as sheetOpen } from '../ui/sheet.js';
import { kmFieldHTML, onKmInput } from '../ui/kmfield.js';
import { canCheck } from '../data/plan.js';

const CAT_KEYS = Object.keys(CATEGORIES);
const SEASONS = ['Лето → зима', 'Зима → лето'];
const STORAGE = ['Не нужно', 'На сезон'];
const QTY = ['2 шины', '4 шины'];
const WHERE = ['Дилер', 'Независимый сервис', 'Сам'];
const INSURANCE = ['ОСАГО', 'КАСКО', 'Зелёная карта'];
const OTHER = 'Другая';

const fresh = () => ({
  cat: 'fuel', amt: '',
  station: store.prefs.myStations[0] || OTHER, stationOther: '', fuel: 1, liters: 40,
  works: new Set(), checks: new Set(), service: '',
  repairWhat: '', repairWhere: 1,
  tireType: 1, season: 0, storage: 0, qty: 1, tireSize: '',
  wash: new Set([1]), washWhere: '',
  insType: 0,
  comment: '',
  date: '', // '' = сегодня, иначе YYYY-MM-DD
  km: 0, // пробег на момент траты; при открытии подставляется последний
  kmTouched: false, // пробег введён руками (иначе для прошлой даты подсказку стираем)
  editId: null, // правим уже записанную трату
  at: '', // время записанной траты (при правке, если день не меняли)
});
let S = fresh();

const chips = (grp, arr, cur) =>
  `<div class="chips">${arr.map((x, i) => `<button type="button" data-grp="${grp}" data-v="${i}" class="${i === cur ? 'on' : ''}" aria-pressed="${i === cur}">${esc(x)}</button>`).join('')}</div>`;
const multi = (grp, arr, set) =>
  `<div class="chips">${arr.map((x, i) => `<button type="button" data-multi="${grp}" data-v="${i}" class="${set.has(i) ? 'on' : ''}" aria-pressed="${set.has(i)}">${esc(x)}</button>`).join('')}</div>`;
const input = (key, ph, val) => `<input data-in="${key}" value="${esc(val)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off">`;

const washList = () => [...WASH, ...store.prefs.washCustom];
const editCar = () => (S.editId && store.cars.find((c) => c.id === S.carId)) || store.car();
const planWorks = () => (editCar().plan || []).map((p) => p.name);
/** Что можно отметить «проверено, в норме» (колодки, ремни…): не замена, а осмотр. */
const checkWorks = () => (editCar().plan || []).filter(canCheck).map((p) => p.name);
const stationName = () => (S.station === OTHER ? S.stationOther.trim() || OTHER : S.station);
const amount = () => +S.amt || 0;
const canSave = () => amount() > 0 && S.km > 0;

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function nowLabel() {
  const d = new Date();
  if (!S.date || S.date === ymd(d)) return `сегодня, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  const y = new Date(d); y.setDate(d.getDate() - 1);
  if (S.date === ymd(y)) return 'вчера';
  const [yy, mm, dd] = S.date.split('-').map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(yy !== d.getFullYear() ? { year: 'numeric' } : {}) });
}
const isPast = () => Boolean(S.date) && S.date < ymd(new Date());
/** Когда была трата: выбранный день с текущим временем (чтобы порядок за день сохранялся). */
function atISO() {
  // Правка без смены дня: время траты не трогаем.
  if (S.at && ymd(new Date(S.at)) === (S.date || ymd(new Date()))) return S.at;
  const now = new Date();
  if (!S.date) return now.toISOString();
  const [y, m, d] = S.date.split('-').map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).toISOString();
}
function subLabel() {
  if (S.cat === 'fuel' && amount() && S.liters) return `${(amount() / S.liters).toFixed(2).replace('.', ',')} ₴ за литр · ${nowLabel()}`;
  return nowLabel();
}

function detHTML() {
  switch (S.cat) {
    case 'fuel': {
      const my = store.prefs.myStations.map(badge);
      return `<div class="det"><span class="lbl">АЗС</span><div class="chips">${my
        .map((b) => `<button type="button" data-station="${esc(b.name)}" class="${S.station === b.name ? 'on' : ''}"><span class="stb" style="background:${b.bg};color:${b.fg}">${esc(b.abbr)}</span>${esc(b.name)}</button>`)
        .join('')}<button type="button" data-station="${OTHER}" class="ghost${S.station === OTHER ? ' on' : ''}">＋ Другая</button></div>
        ${S.station === OTHER ? input('stationOther', 'Название АЗС', S.stationOther) : ''}
        <span class="lbl">Топливо</span>${chips('fuel', FUELS, S.fuel)}
        <div class="rowl"><span class="lbl">Литров</span><div class="stp"><button type="button" data-lt="-1" aria-label="Меньше">−</button><b class="lit">${S.liters} л</b><button type="button" data-lt="1" aria-label="Больше">+</button></div></div></div>`;
    }
    case 'service':
      return `<div class="det"><span class="lbl">Заменили по регламенту</span>${multi('works', planWorks(), S.works)}<span class="lbl">Проверили, в норме</span><div class="cks">${multi('checks', checkWorks().map((n) => `✓ ${n}`), S.checks)}</div><span class="lbl">Сервис</span>${input('service', 'Например, официальный дилер', S.service)}</div>`;
    case 'repair':
      return `<div class="det"><span class="lbl">Что чинили</span>${input('repairWhat', 'Например, стойка стабилизатора', S.repairWhat)}<span class="lbl">Где</span>${chips('repairWhere', WHERE, S.repairWhere)}</div>`;
    case 'tires':
      return `<div class="det"><span class="lbl">Тип работ</span>${chips('tireType', TIRE_TYPES, S.tireType)}${
        S.tireType === 1
          ? `<span class="lbl">Сезон</span>${chips('season', SEASONS, S.season)}<span class="lbl">Хранение шин</span>${chips('storage', STORAGE, S.storage)}`
          : `<span class="lbl">Количество и размер</span>${chips('qty', QTY, S.qty)}${input('tireSize', 'Например, 235/45 R18 Nokian', S.tireSize)}`
      }</div>`;
    case 'wash':
      return `<div class="det"><span class="lbl">Услуги, можно несколько</span>${multi('wash', washList(), S.wash)}
        <div class="azadd"><input id="wnew" placeholder="Своя услуга" aria-label="Своя услуга" autocomplete="off"><button type="button" class="btn prs" data-act="wash-add">Добавить</button></div>
        <span class="lbl">Где</span>${input('washWhere', 'Например, детейлинг-центр', S.washWhere)}</div>`;
    case 'insurance':
      return `<div class="det"><span class="lbl">Полис</span>${chips('insType', INSURANCE, S.insType)}<span class="lbl">Комментарий</span>${input('comment', 'Необязательно', S.comment)}</div>`;
    default:
      return `<div class="det"><span class="lbl">Комментарий</span>${input('comment', 'Необязательно', S.comment)}</div>`;
  }
}

const kmHTML = () => kmFieldHTML(S.km, editCar().km || 0, '1', isPast());

function sheetHTML() {
  const c = editCar();
  return `<div class="grab"></div>
  <div class="shd"><b id="addttl">${S.editId ? 'Правка' : 'Новая трата'}</b><span class="lbl">${esc(`${c.make} ${c.model}`)}${c.km ? ` · ${fmt(c.km)} км` : ''}</span></div>
  <div class="cats" role="radiogroup" aria-label="Категория">${CAT_KEYS.map((k) => {
    const x = CATEGORIES[k];
    return `<button type="button" role="radio" aria-checked="${k === S.cat}" class="cat${k === S.cat ? ' on' : ''}" data-cat="${k}">${ic(x.icon, x.color)}${x.name}</button>`;
  }).join('')}</div>
  <div class="amtv" aria-live="polite"><span class="av">${fmt(amount())}</span><span class="cur">₴</span></div>
  <label class="when prs"><span class="lbl sub">${subLabel()}</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg><input type="date" data-date value="${S.date || ymd(new Date())}" max="${ymd(new Date())}" aria-label="Дата траты"></label>
  <div class="kmw">${kmHTML()}</div>
  <div class="detw">${detHTML()}</div>
  <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map((k) => `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Стереть' : k}">${k}</button>`).join('')}</div>
  <button class="save" type="submit"${canSave() ? '' : ' disabled'}>${S.editId ? 'Сохранить изменения' : 'Сохранить'}</button>`;
}

function noteFor() {
  switch (S.cat) {
    case 'fuel': return `${stationName()} · ${S.liters} л ${FUELS[S.fuel]}`;
    case 'service': {
      const w = [...S.works].map((i) => planWorks()[i]);
      const ck = [...S.checks].map((i) => checkWorks()[i]);
      return [w.join(', '), ck.length ? `проверено: ${ck.join(', ').toLowerCase()}` : '', S.service.trim()].filter(Boolean).join(' · ') || 'ТО';
    }
    case 'repair': return [S.repairWhat.trim() || 'Ремонт', WHERE[S.repairWhere]].join(' · ');
    case 'tires':
      return S.tireType === 1
        ? `Переобувка, ${SEASONS[S.season].toLowerCase()}${S.storage ? ', хранение' : ''}`
        : `Покупка шин, ${QTY[S.qty]}${S.tireSize.trim() ? ' · ' + S.tireSize.trim() : ''}`;
    case 'wash': return [...S.wash].map((i) => washList()[i]).join(', ') || 'Мойка';
    case 'insurance': return [INSURANCE[S.insType], S.comment.trim()].filter(Boolean).join(' · ');
    default: return S.comment.trim();
  }
}

function detailsFor() {
  switch (S.cat) {
    case 'fuel': return { station: stationName(), fuel: FUELS[S.fuel], liters: S.liters };
    case 'service': return { works: [...S.works].map((i) => planWorks()[i]), checked: [...S.checks].map((i) => checkWorks()[i]), service: S.service.trim() };
    case 'repair': return { what: S.repairWhat.trim(), where: WHERE[S.repairWhere] };
    case 'tires': return S.tireType === 1
      ? { type: 'swap', season: SEASONS[S.season], storage: !!S.storage }
      : { type: 'buy', qty: S.qty ? 4 : 2, size: S.tireSize.trim() };
    case 'wash': return { services: [...S.wash].map((i) => washList()[i]), where: S.washWhere.trim() };
    case 'insurance': return { policy: INSURANCE[S.insType] };
    default: return {};
  }
}

/** Состояние листа из записанной траты (для правки). */
function fromExpense(e) {
  const d = e.details || {};
  const st = { ...fresh(), cat: e.cat, amt: String(e.amount || ''), km: +d.km || 0, kmTouched: true, editId: e.id, carId: e.carId, at: e.at };
  const day = ymd(new Date(e.at));
  st.date = day === ymd(new Date()) ? '' : day;
  const prev = S;
  S = st; // planWorks/washList смотрят на машину траты
  switch (e.cat) {
    case 'fuel':
      if (store.prefs.myStations.includes(d.station)) st.station = d.station;
      else { st.station = OTHER; st.stationOther = d.station && d.station !== OTHER ? d.station : ''; }
      st.fuel = FUELS.includes(d.fuel) ? FUELS.indexOf(d.fuel) : 1;
      st.liters = +d.liters || 40;
      break;
    case 'service': {
      const names = planWorks();
      const old = { 'Ремень навесного оборудования': /^Ремень/ };
      for (const w of d.works || []) {
        const i = names.indexOf(w);
        if (i >= 0) st.works.add(i);
        else if (old[w]) names.forEach((n, j) => old[w].test(n) && st.works.add(j));
      }
      const cw = checkWorks();
      for (const w of d.checked || []) if (cw.includes(w)) st.checks.add(cw.indexOf(w));
      st.service = d.service || '';
      break;
    }
    case 'repair': st.repairWhat = d.what || ''; st.repairWhere = WHERE.includes(d.where) ? WHERE.indexOf(d.where) : 1; break;
    case 'tires':
      if (d.type === 'buy') { st.tireType = 0; st.qty = d.qty === 2 ? 0 : 1; st.tireSize = d.size || ''; }
      else { st.tireType = 1; st.season = Math.max(0, SEASONS.indexOf(d.season)); st.storage = d.storage ? 1 : 0; }
      break;
    case 'wash': {
      const list = washList();
      st.wash = new Set((d.services || []).map((x) => list.indexOf(x)).filter((i) => i >= 0));
      st.washWhere = d.where || '';
      break;
    }
    case 'insurance':
      st.insType = INSURANCE.includes(d.policy) ? INSURANCE.indexOf(d.policy) : 0;
      st.comment = (e.note || '').split(' · ').slice(1).join(' · ');
      break;
    default: st.comment = e.note || '';
  }
  S = prev;
  return st;
}

/**
 * Подключает лист к оболочке.
 * @param {HTMLElement} app
 * @param {(e: object) => void} onSaved
 */
export function initAddSheet(app, onSaved) {
  const sheet = app.querySelector('.xsheet');
  const fab = app.querySelector('.fab');
  const isOpen = () => sheetOpen(sheet);

  const renderAmount = () => {
    const av = sheet.querySelector('.av');
    av.innerHTML = `<span class="pop">${fmt(amount())}</span>`;
    sheet.querySelector('.sub').textContent = subLabel();
    sheet.querySelector('.save').disabled = !canSave();
  };
  const renderDet = () => {
    sheet.querySelector('.detw').innerHTML = detHTML();
    sheet.querySelector('.sub').textContent = subLabel();
  };

  function open(exp) {
    if (exp) S = fromExpense(exp);
    else {
      if (S.editId) S = fresh();
      S.km = store.car().km || 0;
      S.kmTouched = false;
      if (isPast()) S.km = 0;
    }
    sheet.innerHTML = sheetHTML();
    app.classList.add('addopen');
    fab.setAttribute('aria-label', 'Закрыть');
    openSheet(sheet);
  }
  function close() {
    closeSheet(sheet);
  }
  sheet.addEventListener('sheetclose', () => {
    // Правку не продолжаем при следующем «+».
    if (S.editId) { const cat = S.cat; S = { ...fresh(), cat }; }
    app.classList.remove('addopen');
    fab.setAttribute('aria-label', 'Добавить трату');
  });

  fab.addEventListener('click', () => (isOpen() ? close() : open()));

  const key = (k) => {
    if (k === '⌫') S.amt = S.amt.slice(0, -1);
    else if (S.amt.length < 7) S.amt = (S.amt + k).replace(/^0+/, '');
    renderAmount();
  };

  sheet.addEventListener('click', (e) => {
    const di = e.target.closest('[data-date]');
    if (di) { try { di.showPicker(); } catch {} return; }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.k) return key(d.k);
    if (d.cat) {
      S.cat = d.cat;
      sheet.querySelectorAll('.cat').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-checked', x === b);
      });
      return renderDet();
    }
    if (d.station) { S.station = d.station; return renderDet(); }
    if (d.grp) { S[d.grp] = +d.v; return renderDet(); }
    if (d.multi) {
      const set = S[d.multi], v = +d.v;
      set.has(v) ? set.delete(v) : set.add(v);
      b.classList.toggle('on', set.has(v));
      b.setAttribute('aria-pressed', set.has(v));
      return;
    }
    if (d.lt) {
      S.liters = Math.max(1, Math.min(200, S.liters + +d.lt));
      sheet.querySelector('.lit').textContent = `${S.liters} л`;
      sheet.querySelector('.sub').textContent = subLabel();
      return;
    }
    if (d.act === 'wash-add') {
      const inp = sheet.querySelector('#wnew');
      const v = inp.value.trim();
      if (!v) return inp.focus();
      const list = washList();
      let i = list.findIndex((x) => x.toLowerCase() === v.toLowerCase());
      if (i < 0) {
        store.savePrefs({ washCustom: [...store.prefs.washCustom, v] });
        i = washList().length - 1;
      }
      S.wash.add(i);
      renderDet();
    }
  });

  sheet.addEventListener('change', (e) => {
    if (!e.target.matches('[data-date]')) return;
    const v = e.target.value, today = ymd(new Date());
    S.date = !v || v >= today ? '' : v;
    if (!v) e.target.value = today;
    // Пробег по умолчанию нынешний; для прошлого дня он неверен, просим ввести тот, что был.
    if (!S.kmTouched) S.km = isPast() ? 0 : editCar().km || 0;
    sheet.querySelector('.kmw').innerHTML = kmHTML();
    sheet.querySelector('.save').disabled = !canSave();
    sheet.querySelector('.sub').textContent = subLabel();
  });
  sheet.addEventListener('input', (e) => {
    if (e.target.dataset.km) {
      S.km = onKmInput(e.target, sheet, editCar().km || 0, isPast());
      S.kmTouched = true;
      sheet.querySelector('.save').disabled = !canSave();
      return;
    }
    const k = e.target.dataset.in;
    if (k) S[k] = e.target.value;
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.km) { e.preventDefault(); e.target.blur(); return; }
    if (e.key === 'Enter' && e.target.id === 'wnew') {
      e.preventDefault();
      sheet.querySelector('[data-act="wash-add"]').click();
    }
  });

  // Клавиатура компьютера: цифры и Backspace (Esc закрывает любой лист).
  addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.target.matches?.('input')) return;
    if (/^\d$/.test(e.key)) key(e.key);
    else if (e.key === 'Backspace') key('⌫');
  });

  sheet.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = amount();
    if (!canSave()) return;
    const data = { cat: S.cat, amount: v, note: noteFor(), details: { ...detailsFor(), km: S.km }, at: atISO() };
    const edited = Boolean(S.editId);
    const item = edited ? store.updateExpense(S.editId, data) : store.addExpense(data);
    if (!item) return close();
    store.noteKm(item.carId, S.km);
    close();
    const cat = S.cat;
    S = edited ? { ...fresh(), cat } : { ...fresh(), cat, station: S.station, fuel: S.fuel };
    setTimeout(() => onSaved(item, edited), 420);
  });

  sheet.setAttribute('aria-hidden', 'true');
  return { open, close };
}
