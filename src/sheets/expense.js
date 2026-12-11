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
export function initExpenseSheet(app, onDeleted, onEdit) {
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
      ${e.cat === 'service' && (e.details?.works?.length || e.details?.checked?.length) && !(e.details?.km > 0) ? `<div class="enokm"><b>Не указан пробег</b><span class="lbl">Без него регламент не знает, когда сделаны эти работы. Нажмите «Изменить» и впишите пробег в тот день.</span></div>` : ''}
      <button class="save" type="button" data-act="edit">Изменить</button>
      ${e.id.startsWith('aurum-') ? `<div class="lbl efrom">Пришла из Aurum. Если она не про машину (такси, кофе на заправке), уберите её — больше не появится.</div>
      <button class="save nc" type="button" data-act="notcar">Не для машины</button>` : ''}
      <button class="save del" type="submit">Удалить трату</button>
      <button type="button" class="link ecancel" data-act="close">Отмена</button>`;
    openSheet(el);
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]')) closeSheet(el);
    if (e.target.closest('[data-act="notcar"]')) {
      const item = store.removeExpense(id);
      closeSheet(el);
      if (item) onDeleted(item, true);
    }
    if (e.target.closest('[data-act="edit"]')) {
      const exp = store.expenses().find((x) => x.id === id);
      closeSheet(el);
      // Лист правки открываем, когда этот уехал.
      if (exp) setTimeout(() => onEdit(exp), 300);
    }
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const item = store.removeExpense(id);
    closeSheet(el);
    if (item) onDeleted(item);
  });
  return { open };
}
