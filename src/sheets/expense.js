// Лист «Трата»: подробности записанной траты и удаление.
import { store } from '../data/store.js';
import { CATEGORIES } from '../data/categories.js';
import { ic } from '../ui/icons.js';
import { fmt, uah, esc } from '../ui/format.js';
import { openSheet, closeSheet } from '../ui/sheet.js';

const when = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * @param {HTMLElement} app
 * @param {(e: object) => void} onDeleted
 */
export function initExpenseSheet(app, onDeleted) {
  const el = app.querySelector('.esheet');
  let id = null;

  function open(expId) {
    const e = store.expenses().find((x) => x.id === expId);
    if (!e || !store.isOwn(expId)) return;
    id = expId;
    const k = CATEGORIES[e.cat];
    const car = store.cars.find((c) => c.id === e.carId);
    el.innerHTML = `<div class="grab"></div>
      <div class="ehd">${ic(k.icon, k.color)}<div><b id="expttl">${k.name}</b><span class="lbl">${esc(when(e.at))}${car ? ` · ${esc(`${car.make} ${car.model}`)}` : ''}${e.details?.km ? ` · ${fmt(e.details.km)} км` : ''}</span></div></div>
      <div class="amtv">−${fmt(e.amount)}<span class="cur">₴</span></div>
      ${e.note ? `<div class="det"><span class="lbl">Подробности</span><div class="enote">${esc(e.note)}</div></div>` : ''}
      <button class="save del" type="submit">Удалить трату</button>
      <button type="button" class="link ecancel" data-act="close">Отмена</button>`;
    openSheet(el);
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]')) closeSheet(el);
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const item = store.removeExpense(id);
    closeSheet(el);
    if (item) onDeleted(item);
  });
  return { open };
}
