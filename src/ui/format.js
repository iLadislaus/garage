const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
/** 87340 → «87 340» */
export const fmt = (n) => nf.format(Math.round(n)).replace(/ | /g, ' ');
/** Деньги в гривнах: «2 394 ₴» */
export const uah = (n) => `${fmt(n)} ₴`;

const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
/** «сегодня», «вчера», «28 ноя», «24 дек 2025» */
export function relDay(iso, now = new Date()) {
  const d = new Date(iso);
  const day = (x) => Math.floor(new Date(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5);
  const diff = day(now) - day(d);
  if (diff === 0) return 'сегодня';
  if (diff === 1) return 'вчера';
  // Прошлые годы с годом, чтобы «24 дек» прошлого года не выглядело будущим.
  return `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
