// Регламент ТО: шаблоны по модели и расчёт «сколько осталось».
// Пункт: { g: группа, name, every, unit: 'км' | 'мес', last: пробег (км) или дата ISO (мес) последнего выполнения }
// Шаблоны черновые, их правит владелец. Точный регламент подтверждаем по сервисной книжке.

const km = (g, name, every, last = 0, extra = {}) => ({ g, name, every, unit: 'км', last, ...extra });

/** Два приводных ремня Smartstream G2.5 (каталог Hyundai: 25212-2S000 6PK1080 и 25212-2S050 3PK771), меняют вместе. */
const BELT_MAIN = 'Ремень приводной основной (6PK1080)';
const BELT_PUMP = 'Ремень помпы (3PK771)';
const G25_BELTS = [
  km('Двигатель', BELT_MAIN, 60000, 0, { set: 'belts' }),
  km('Двигатель', BELT_PUMP, 60000, 0, { set: 'belts' }),
];

/** Hyundai Sonata DN8 (2019+), Smartstream G2.5 + 8АКПП. Черновик по сервисной книжке, уточнить. */
const SONATA_DN8_25 = [
  km('Двигатель', 'Масло и масляный фильтр', 10000),
  km('Двигатель', 'Воздушный фильтр', 30000),
  km('Двигатель', 'Свечи зажигания', 90000),
  ...G25_BELTS,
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

/**
 * Обновить регламент, сохранённый раньше: у Сонаты DN8 вместо одного «ремня навесного» два ремня.
 * Отметка «последний раз» переносится на оба. Возвращает новый план или null, если менять нечего.
 */
export function upgradePlan(car) {
  const plan = car.plan || [];
  const old = plan.findIndex((p) => p.name === 'Ремень навесного оборудования');
  if (old < 0 || !TEMPLATES[0].match(car)) return null;
  const last = plan[old].last;
  const out = [...plan];
  out.splice(old, 1, ...G25_BELTS.map((b) => ({ ...b, last })));
  return out;
}

/** Старое имя пункта → новые (у Сонаты «ремень навесного» стал двумя ремнями). */
const ALIASES = { 'Ремень навесного оборудования': [BELT_MAIN, BELT_PUMP] };

/**
 * Регламент с учётом записанных ТО: у каждого пункта «последний раз» = самая поздняя отметка
 * из двух источников: кнопка «Сделано» (хранится в плане) и траты ТО с этой работой и пробегом.
 * План в машине не меняем, поэтому правка или удаление траты сразу пересчитывает регламент.
 * @param {object} car
 * @param {object[]} expenses траты (любые; берём ТО этой машины)
 */
export function planWithHistory(car, expenses = []) {
  const plan = car.plan || [];
  const best = new Map(); // имя пункта → { km, at }
  const seen = new Map(); // имя пункта → пробег последней проверки «в норме»
  for (const e of expenses) {
    if (e.carId !== car.id || e.cat !== 'service') continue;
    const km = +e.details?.km || 0;
    for (const w of e.details?.checked || []) {
      for (const name of ALIASES[w] || [w]) if (km > (seen.get(name) || 0)) seen.set(name, km);
    }
    for (const w of e.details?.works || []) {
      for (const name of ALIASES[w] || [w]) {
        const b = best.get(name) || { km: 0, at: '' };
        if (km > b.km) b.km = km;
        if (e.at > b.at) b.at = e.at;
        best.set(name, b);
      }
    }
  }
  return plan.map((p0) => {
    const ck = seen.get(p0.name);
    const p = ck && ck > (p0.checked?.km || 0) ? { ...p0, checked: { km: ck } } : p0;
    const b = best.get(p.name);
    if (!b) return p;
    if (p.unit === 'мес') return b.at && (!p.last || b.at > p.last) ? { ...p, last: b.at } : p;
    return b.km > (p.last || 0) ? { ...p, last: b.km } : p;
  });
}

/** Пункты регламента, отмеченные в тратах ТО без пробега: их нельзя учесть, пока не указан пробег. */
export function worksWithoutKm(car, expenses = []) {
  return expenses.filter((e) => e.carId === car.id && e.cat === 'service' && (e.details?.works?.length || e.details?.checked?.length) && !(e.details?.km > 0));
}

/**
 * Пункты, которые можно не менять, а проверить: изношенность видно глазами или прибором.
 * Масло и фильтры меняют строго по пробегу, проверка их не откладывает.
 */
export const canCheck = (p) => p.unit === 'км' && !/^Масло и масляный|фильтр/i.test(p.name);

/** Через сколько км снова проверить после «в норме»: треть интервала, но не больше 10 000. */
export const checkStep = (p) => Math.max(3000, Math.min(10000, Math.round(p.every / 3 / 1000) * 1000));

/** { q: доля интервала (1 = пора), left: остаток, unit, checked?: пробег проверки, если считаем от неё } */
export function progress(car, p) {
  if (p.unit === 'мес') {
    const days = (Date.now() - new Date(p.last)) / 864e5;
    const total = p.every * 30.4;
    return { q: days / total, left: Math.round(total - days), unit: 'дн' };
  }
  // Проверено «в норме»: следующая проверка через checkStep, если это позже плановой замены.
  const ck = p.checked?.km || 0;
  if (ck > (p.last || 0) && ck + checkStep(p) > (p.last || 0) + p.every) {
    const step = checkStep(p), used = car.km - ck;
    return { q: used / step, left: step - used, unit: 'км', checked: ck };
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
