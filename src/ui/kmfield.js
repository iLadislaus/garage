// Поле «Пробег» в тратах: подставлен последний известный пробег, меньше прежнего — предупреждение (но сохраняем).
import { fmt } from './format.js';

export const kmNum = (v) => +String(v).replace(/\D/g, '') || 0;

/** Разметка поля. key — значение data-km (чтобы различать поля на одном листе). */
export function kmFieldHTML(val, lastKm, key = '1', past = false) {
  return `<label class="kmf prs"><span class="lbl">${past ? 'Пробег тогда' : 'Пробег сейчас'}</span><input data-km="${key}" inputmode="numeric" enterkeyhint="done" maxlength="9" value="${val ? fmt(kmNum(val)) : ''}" placeholder="${lastKm && !past ? fmt(lastKm) : past ? '0' : 'Например, 87 340'}" aria-label="Пробег, км" autocomplete="off"><span class="lbl">км</span></label>
  <div class="kmwarn lbl" data-kmwarn="${key}" aria-live="polite">${kmWarn(kmNum(val), lastKm, past)}</div>`;
}

/** past: трата задним числом, пробег тогда был меньше нынешнего, это нормально. */
export function kmWarn(n, lastKm, past = false) {
  if (past) {
    if (!n) return 'Укажите пробег в тот день: по нему считаем регламент';
    if (lastKm && n > lastKm) return `Больше нынешнего (${fmt(lastKm)} км). Проверьте цифры`;
    return '';
  }
  if (!n) return 'Укажите пробег, чтобы считать ТО и цену километра';
  if (lastKm && n < lastKm) return `Меньше последнего (${fmt(lastKm)} км). Если цифры верны, сохраним ваш пробег`;
  if (lastKm && n - lastKm > 5000) return `На ${fmt(n - lastKm)} км больше последнего. Проверьте цифры`;
  return '';
}

/** Переформатировать ввод с пробелами и обновить предупреждение. Возвращает число. */
export function onKmInput(input, root, lastKm, past = false) {
  const n = kmNum(input.value);
  input.value = n ? fmt(n) : '';
  const w = root.querySelector(`[data-kmwarn="${CSS.escape(input.dataset.km)}"]`);
  if (w) w.textContent = kmWarn(n, lastKm, past);
  return n;
}
