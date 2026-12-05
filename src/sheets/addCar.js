// Лист «Добавить машину»: VIN вручную → расшифровка → данные → в гараж.
import { store } from '../data/store.js';
import { cleanVin, VIN_RE, decodeVin, checkDigitOk } from '../data/vin.js';
import { planFor } from '../data/plan.js';
import { esc } from '../ui/format.js';
import { openSheet, closeSheet } from '../ui/sheet.js';

const HINT = 'Буквы I, O и Q в VIN не используются';
const COLORS = [
  ['Белый', '#e9ebee', 'white'], ['Серый', '#5b6068', 'grey'], ['Чёрный', '#1c1d21', 'black'], ['Серебристый', '#a9adb3', 'silver'],
  ['Синий', '#1f4fa3', 'blue'], ['Красный', '#b3222b', 'red'], ['Зелёный', '#2f5d3a', 'green'], ['Бежевый', '#b9a688', 'beige'],
];
const PALETTES = [
  ['#18c6c9', '#4b6cff', '#6ff0a6'], ['#ff5a4f', '#ff9f43', '#ff3d8b'], ['#8e7dff', '#36c1ff', '#ff8ad8'], ['#34c759', '#2fd2c4', '#ffd60a'],
];

export function initAddCar(app, onAdded) {
  const el = app.querySelector('.vsheet');
  let timers = [];
  let found = null;
  let color = 1;

  const field = (key, label, val, attrs = '') =>
    `<label class="${key === 'model' ? 'wide' : ''}"><span class="lbl">${label}</span><input data-f="${key}" value="${esc(val ?? '')}" ${attrs}></label>`;

  function open() {
    timers.forEach(clearTimeout);
    timers = [];
    found = null;
    el.innerHTML = `<div class="grab"></div>
      <div class="shd"><b id="vinttl">Добавить машину</b></div>
      <div class="lbl" style="margin-top:6px">VIN из 17 символов есть в техпаспорте, под лобовым стеклом и на стойке водительской двери.</div>
      <label class="vinbox"><input id="vinIn" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KMHL341CBLA123456" aria-label="VIN-код" inputmode="latin"><span class="lbl vc">0/17</span></label>
      <div class="ticks">${'<i></i>'.repeat(17)}</div>
      <div class="row"><span class="lbl vhint">${HINT}</span></div>
      <div class="vres"></div>
      <button class="save vgo" type="submit" disabled>Найти машину</button>`;
    openSheet(el);
    setTimeout(() => el.querySelector('#vinIn')?.focus({ preventScroll: true }), 450);
  }

  function onVin(inp) {
    const raw = inp.value.toUpperCase();
    const clean = cleanVin(raw);
    if (clean !== raw.replace(/\s/g, '').slice(0, 17)) {
      const b = el.querySelector('.vinbox');
      b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
      const h = el.querySelector('.vhint');
      h.classList.add('err');
      h.textContent = /[IOQ]/.test(raw) ? 'I, O и Q не бывают в VIN, проверьте 1, 0 и 9' : 'Только латинские буквы и цифры';
      clearTimeout(h._t);
      h._t = setTimeout(() => { h.classList.remove('err'); h.textContent = HINT; }, 2200);
    }
    inp.value = clean;
    el.querySelector('.vc').textContent = `${clean.length}/17`;
    el.querySelectorAll('.ticks i').forEach((t, i) => t.classList.toggle('on', i < clean.length));
    el.querySelector('.ticks').classList.toggle('full', clean.length === 17);
    if (found) { found = null; el.querySelector('.vres').innerHTML = ''; resetGo('Найти машину'); }
    el.querySelector('.vgo').disabled = clean.length !== 17;
  }

  function resetGo(text) {
    const old = el.querySelector('.vgo, [data-act="add-car"]');
    old.outerHTML = `<button class="save vgo" type="submit">${text}</button>`;
  }

  async function lookup(vin) {
    const go = el.querySelector('.vgo');
    go.disabled = true;
    go.textContent = 'Расшифровываем…';
    const box = el.querySelector('.vres');
    box.innerHTML = '<div class="steps"><div><span class="ck">✓</span><span>Производитель<small>…</small></span></div><div><span class="ck">✓</span><span>Год выпуска<small>…</small></span></div><div><span class="ck">✓</span><span>Модель и двигатель<small>…</small></span></div><div><span class="ck">✓</span><span>Регламент ТО<small>…</small></span></div></div>';
    const d = await decodeVin(vin);
    const plan = planFor({ ...d, km: 0 });
    const rows = [
      [d.make || 'Не определили, впишите ниже', !!d.make],
      [d.year ? `${d.year} (10-й символ «${vin[9]}»)` : 'Не определили', !!d.year],
      [[d.model, d.engine].filter(Boolean).join(' · ') || 'Нет в открытой базе, впишите ниже', !!d.model],
      [`${plan.items.length} работ · ${/черновик/.test(plan.src) ? 'шаблон модели' : 'общий шаблон'}`, true],
    ];
    box.querySelectorAll('.steps > div').forEach((div, i) => {
      div.querySelector('small').textContent = rows[i][0];
      timers.push(setTimeout(() => div.classList.add(rows[i][1] ? 'ok' : 'warn', 'ok'), 250 + i * 380));
    });
    found = { ...d, vin };
    timers.push(setTimeout(() => {
      const yr = d.year || '';
      box.insertAdjacentHTML('beforeend', `<div class="det">
        <div class="fields">
          ${field('make', 'Марка', d.make, 'autocomplete="off"')}
          ${field('year', 'Год', yr, 'inputmode="numeric" maxlength="4"')}
          ${field('model', 'Модель', d.model, 'autocomplete="off"')}
          ${field('trim', 'Двигатель, коробка', '', 'placeholder="Например, 2.0 AT"')}
          ${field('plate', 'Номер', '', 'placeholder="АА 0000 АА" autocapitalize="characters"')}
          <label class="wide"><span class="lbl">Пробег сейчас, км</span><input data-f="km" inputmode="numeric" placeholder="Например, 41 200" required></label>
        </div>
        <span class="lbl">Цвет</span>
        <div class="chips">${COLORS.map(([n, hex], i) => `<button type="button" data-color="${i}" class="${i === color ? 'on' : ''}"><span class="stb" style="background:${hex}"></span>${n}</button>`).join('')}</div>
        ${checkDigitOk(vin) ? '' : '<div class="lbl" style="margin-top:6px">Контрольный символ VIN не сошёлся. Для европейских машин это нормально, но проверьте опечатки.</div>'}
      </div>`);
      resetGo('Добавить в гараж');
      el.querySelector('.vgo').disabled = true;
      el.querySelector('[data-f="km"]').focus({ preventScroll: true });
    }, 250 + 4 * 380 + 120));
  }

  const val = (k) => (el.querySelector(`[data-f="${k}"]`)?.value || '').trim();
  const kmVal = () => +val('km').replace(/\D/g, '');
  const ready = () => found && val('make') && val('model') && kmVal() > 0;

  el.addEventListener('input', (e) => {
    if (e.target.id === 'vinIn') return onVin(e.target);
    if (e.target.dataset.f === 'km') {
      const n = kmVal();
      e.target.value = n ? n.toLocaleString('ru-RU') : '';
    }
    if (found) el.querySelector('.vgo').disabled = !ready();
  });

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    color = +b.dataset.color;
    el.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('on', x === b));
  });

  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const vin = el.querySelector('#vinIn').value;
    if (!found) {
      if (VIN_RE.test(vin)) lookup(vin);
      return;
    }
    if (!ready()) return;
    const car = {
      make: val('make'), model: val('model'), year: +val('year') || null, trim: val('trim'),
      plate: val('plate').toUpperCase(), vin, km: kmVal(), kmAt: new Date().toISOString(), kmPerDay: 40, serviceEvery: 15000,
      color: COLORS[color][1], paint: COLORS[color][2],
      palette: PALETTES[store.cars.length % PALETTES.length],
    };
    const p = planFor(car);
    const added = store.addCar({ ...car, plan: p.items, planSrc: p.src });
    closeSheet(el);
    setTimeout(() => onAdded(added), 300);
  });

  return { open };
}

/** Лист «Пробег»: быстрое обновление одометра. */
export function initMileage(app, onSaved) {
  const el = app.querySelector('.ksheet');
  let id = null;

  function open(carId) {
    id = carId;
    const c = store.cars.find((x) => x.id === carId);
    el.innerHTML = `<div class="grab"></div>
      <div class="shd"><b>Пробег</b><span class="lbl">${esc(`${c.make} ${c.model}`)}</span></div>
      <input class="big-in" inputmode="numeric" value="${c.km.toLocaleString('ru-RU')}" aria-label="Пробег, км">
      <div class="lbl kmnote" style="text-align:center">Было ${c.km.toLocaleString('ru-RU')} км</div>
      <button class="save" type="submit">Сохранить</button>`;
    openSheet(el);
    const inp = el.querySelector('.big-in');
    setTimeout(() => { inp.focus({ preventScroll: true }); inp.select(); }, 400);
  }

  el.addEventListener('input', (e) => {
    const n = +e.target.value.replace(/\D/g, '');
    e.target.value = n ? n.toLocaleString('ru-RU') : '';
    const c = store.cars.find((x) => x.id === id);
    el.querySelector('.save').disabled = !(n > 0);
    // Меньше прежнего можно: значит, прежний пробег был неверным, сохраним ваш.
    el.querySelector('.kmnote').textContent = n && n < c.km ? `Меньше прежнего (${c.km.toLocaleString('ru-RU')} км): сохраним ваш пробег` : `Было ${c.km.toLocaleString('ru-RU')} км`;
  });

  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const c = store.cars.find((x) => x.id === id);
    const n = +el.querySelector('.big-in').value.replace(/\D/g, '');
    if (!(n > 0)) return;
    store.setKm(id, n);
    closeSheet(el);
    onSaved(c);
  });

  return { open };
}

