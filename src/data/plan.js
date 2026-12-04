// Регламент ТО: шаблоны по модели и расчёт «сколько осталось».
// Пункт: { g: группа, name, every, unit: 'км' | 'мес', last: пробег (км) или дата ISO (мес) последнего выполнения }
// Шаблоны черновые, их правит владелец. Точный регламент подтверждаем по сервисной книжке.

const km = (g, name, every, last = 0) => ({ g, name, every, unit: 'км', last });

/** Hyundai Sonata DN8 (2019+), Smartstream G2.5 + 8АКПП. Черновик по сервисной книжке, уточнить. */
const SONATA_DN8_25 = [
  km('Двигатель', 'Масло и масляный фильтр', 10000),
  km('Двигатель', 'Воздушный фильтр', 30000),
  km('Двигатель', 'Свечи зажигания', 90000),
  km('Двигатель', 'Ремень навесного оборудования', 60000),
  km('Двигатель', 'Цепь ГРМ, проверка', 90000),
  km('Жидкости', 'Антифриз', 160000),
  km('Жидкости', 'Тормозная жидкость', 40000),
  km('Жидкости', 'Масло АКПП, проверка', 60000),
  km('Фильтры', 'Салонный фильтр', 15000),
  km('Фильтры', 'Топливный фильтр', 80000),
  km('Тормоза', 'Колодки передние', 30000),
  km('Тормоза', 'Колодки задние', 50000),
  km('Ходовая', 'Развал-схождение', 20000),
];

/** Общий шаблон, если модели нет в базе. */
const GENERIC = [
  km('Двигатель', 'Масло и масляный фильтр', 10000),
  km('Двигатель', 'Воздушный фильтр', 30000),
  km('Двигатель', 'Свечи зажигания', 60000),
  km('Двигатель', 'Ремень генератора', 60000),
  km('Жидкости', 'Антифриз', 90000),
  km('Жидкости', 'Тормозная жидкость', 40000),
  km('Жидкости', 'Масло коробки передач', 60000),
  km('Фильтры', 'Салонный фильтр', 15000),
  km('Тормоза', 'Колодки передние', 30000),
  km('Ходовая', 'Развал-схождение', 20000),
];

const TEMPLATES = [
  { match: (c) => /hyundai/i.test(c.make) && /sonata/i.test(c.model) && c.year >= 2019, src: 'Hyundai Sonata DN8, Smartstream G2.5 · черновик по сервисной книжке', items: SONATA_DN8_25 },
];

/** Регламент для новой машины. Пункты «последний раз» считаем по текущему пробегу кратно интервалу. */
export function planFor(car) {
  const t = TEMPLATES.find((x) => x.match(car));
  const items = (t ? t.items : GENERIC).map((p) => ({ ...p, last: Math.floor((car.km || 0) / p.every) * p.every }));
  return { src: t ? t.src : 'Общий шаблон: модели пока нет в базе, проверьте интервалы', items };
}

/** { q: доля интервала (1 = пора), left: остаток, unit } */
export function progress(car, p) {
  if (p.unit === 'мес') {
    const days = (Date.now() - new Date(p.last)) / 864e5;
    const total = p.every * 30.4;
    return { q: days / total, left: Math.round(total - days), unit: 'дн' };
  }
  const used = car.km - p.last;
  return { q: used / p.every, left: p.every - used, unit: 'км' };
}

export const tone = (q) => (q >= 1 ? 'var(--bad)' : q > 0.85 ? 'var(--warn)' : 'var(--ok)');

/** Пункт регламента «масло», по нему считаем плановое ТО. */
export const oilItem = (plan) => (plan || []).find((p) => p.unit === 'км' && /масл.*фильтр|^масло двигателя/i.test(p.name));

/** Ближайшее ТО: последняя замена масла + интервал (отметка «Сделано» сдвигает ТО). */
export function nextService(car) {
  const oil = oilItem(car.plan);
  if (oil) {
    const at = (oil.last || 0) + oil.every;
    return { name: `ТО-${Math.round(at / 1000)}`, atKm: at, intervalKm: oil.every };
  }
  const step = car.serviceEvery || 15000;
  const at = (Math.floor(car.km / step) + 1) * step;
  return { name: `ТО-${at / 1000}`, atKm: at, intervalKm: step };
}
