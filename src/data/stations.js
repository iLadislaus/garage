// АЗС: бейдж (цвет фона, цвет букв). Полный каталог по странам перенесём во вкладку «Я».
const COL = {
  OKKO: ['#00843d', '#ffd100'], WOG: ['#00a651', '#fff'], UPG: ['#ff6a13', '#fff'], SOCAR: ['#0072bc', '#fff'],
  Shell: ['#ffd500', '#dd1d21'], 'БРСМ-Нафта': ['#e30613', '#fff'], 'Укрнафта': ['#005bbb', '#ffd500'], KLO: ['#1c1c1e', '#ffcc00'],
};
const PAL = ['#5e5ce6', '#ff9f0a', '#30b0c7', '#ff375f', '#34c759', '#8e8e93', '#bf5af2', '#0a84ff', '#a2845e'];

export const DEFAULT_MY_STATIONS = ['OKKO', 'WOG', 'UPG', 'SOCAR', 'Shell', 'БРСМ-Нафта', 'Укрнафта', 'KLO'];

const abbr = (n) => {
  const w = n.replace(/[()]/g, '').split(/[\s-]+/);
  return (w.length > 1 && w[1] ? w[0][0] + w[1][0] : n.length <= 3 ? n : n.slice(0, 2)).toUpperCase();
};

/** {name, abbr, bg, fg} */
export function badge(name) {
  const c = COL[name] || [PAL[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PAL.length], '#fff'];
  return { name, abbr: abbr(name), bg: c[0], fg: c[1] };
}

export const FUELS = ['А-92', 'А-95', 'А-95 премиум', 'ДП', 'Газ'];
export const WASH = ['Мойка кузова', 'Комплексная', 'Химчистка салона', 'Полировка', 'Керамика', 'Мойка двигателя', 'Мойка днища', 'Чернение шин', 'Воск'];
export const TIRE_TYPES = ['Покупка шин', 'Переобувка'];
