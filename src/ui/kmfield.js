// Поле «Пробег» в тратах: подставлен последний известный пробег, меньше прежнего — предупреждение.
import { fmt } from './format.js';

export const kmNum = (v) => +String(v).replace(/\D/g, '') || 0;

/** Разметка поля. key — значение data-km (чтобы различать поля на одном листе). */
export function kmFieldHTML(val, lastKm, key = '1') {
  return `<label class="kmf prs"><span class="lbl">Пробег сейчас</span><input data-km="${key}" inputmode="numeric" enterkeyhint="done" maxlength="9" value="${val ? fmt(kmNum(val)) : ''}" placeholder="${lastKm ? fmt(lastKm) : 'Например, 87 340'}" aria-label="Пробег, км" autocomplete="off"><span class="lbl">км</span></label>
  <div class="kmwarn lbl" data-kmwarn="${key}" aria-live="polite">${kmWarn(kmNum(val), lastKm)}</div>`;
}

export function kmWarn(n, lastKm) {
  if (!n) return 'Укажите пробег, чтобы считать ТО и цену километра';
  if (lastKm && n < lastKm) return `Меньше последнего (${fmt(lastKm)} км). Проверьте цифры: пробег машины не уменьшится`;
  if (lastKm && n - lastKm > 5000) return `На ${fmt(n - lastKm)} км больше последнего. Проверьте цифры`;
  return '';
}

/** Переформатировать ввод с пробелами и обновить предупреждение. Возвращает число. */
export function onKmInput(input, root, lastKm) {
  const n = kmNum(input.value);
  input.value = n ? fmt(n) : '';
  const w = root.querySelector(`[data-kmwarn="${CSS.escape(input.dataset.km)}"]`);
  if (w) w.textContent = kmWarn(n, lastKm);
  return n;
}
