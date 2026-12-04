// Регламент ТО: шаблоны по модели и расчёт «сколько осталось».
// Пункт: { g: группа, name, every, unit: 'км' | 'мес', last: пробег (км) или дата ISO (мес) последнего выполнения }
// Необязательно: months — ещё и срок в месяцах («что наступит раньше»), lastAt — дата последней замены (для км-пунктов),
// then: { every, months } — интервал после первой замены, если он другой (антифриз).
// Шаблоны черновые, их правит владелец. Точный регламент подтверждаем по сервисной книжке.

const km = (g, name, every, last = 0, extra = {}) => ({ g, name, every, unit: 'км', last, ...extra });

/** Два приводных ремня Smartstream G2.5 (каталог Hyundai: 25212-2S000 6PK1080 и 25212-2S050 3PK771), меняют вместе. */
const BELT_MAIN = 'Ремень приводной основной (6PK1080)';
const BELT_PUMP = 'Ремень помпы (3PK771)';
/** Масло АКПП: раньше было «проверка», по Hyundai это замена (щупа у 8АКПП нет). */
const ATF = 'Масло АКПП, замена';
const ATF_OLD = 'Масло АКПП, проверка';
/** Пункты, которых нет в регламенте Hyundai и которые убраны из шаблона Сонаты. */
const REMOVED = ['Топливный фильтр'];
const G25_BELTS = [
  km('Двигатель', BELT_MAIN, 60000, 0, { set: 'belts' }),
  km('Двигатель', BELT_PUMP, 60000, 0, { set: 'belts' }),
];

/**
 * Hyundai Sonata DN8 (2019+), Smartstream G2.5 GDI + 8АКПП. Сверено с регламентом Hyundai
 * (руководство владельца DN8, рынок США: VIN 5NP… собран в Алабаме), с интервалами для тяжёлых условий,
 * которые в Украине подходят почти всегда (короткие поездки, пробки, зима с реагентами, пыль).
 * Мили переведены в км и округлены в меньшую сторону.
 *  - масло: тяжёлые условия 5 000 миль / 6 мес → 8 000 км;
 *  - масло АКПП: в обычных условиях «не проверять, не менять», в тяжёлых замена каждые 60 000 миль (96 000 км) → 90 000 км,
 *    жидкость Hyundai ATF SP4M-1, 6,5 л;
 *  - антифриз: первая замена 120 000 миль или 10 лет; после первой замены 30 000 миль (48 000 км) или 2 года,
 *    что наступит раньше. Первый интервал берём 120 000 км: при ~13 000 км в год 10 лет наступают раньше;
 *  - тормозная жидкость: 48 000 миль / 4 года → 40 000 км (≈4 года при ~13 000 км/год);
 *  - салонный фильтр 16 000 миль / 2 года, воздушный 24 000 миль: в тяжёлых условиях чаще, берём 15 000 и 30 000 км;
 *  - свечи 96 000 миль (154 000 км), в тяжёлых условиях «чаще» без цифры: оставляем 90 000 км;
 *  - ремни: Hyundai велит осматривать с 48 000 миль каждые 8 000 миль и менять по состоянию; 60 000 км замена комплектом.
 * Топливный фильтр (в баке, в модуле насоса) у Hyundai «не обслуживается»: меняют только при симптомах
 * (плохо заводится, дёргается, теряет тягу), поэтому в регламенте его нет.
 * Колодки, развал и цепь ГРМ в регламенте Hyundai как замены по пробегу не значатся: это наши ориентиры.
 */
const SONATA_DN8_25 = [
  km('Двигатель', 'Масло и масляный фильтр', 8000),
  km('Двигатель', 'Воздушный фильтр', 30000),
  km('Двигатель', 'Свечи зажигания', 90000),
  ...G25_BELTS,
  km('Двигатель', 'Цепь ГРМ, проверка', 90000),
  km('Жидкости', 'Антифриз', 120000, 0, { months: 120, then: { every: 48000, months: 24 } }),
  km('Жидкости', 'Тормозная жидкость', 40000),
  km('Жидкости', ATF, 90000),
  km('Фильтры', 'Салонный фильтр', 15000),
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

const SONATA_SRC = 'Hyundai Sonata DN8, Smartstream G2.5 · регламент Hyundai, тяжёлые условия';

const TEMPLATES = [
  { match: (c) => /hyundai/i.test(c.make) && /sonata/i.test(c.model) && c.year >= 2019, src: SONATA_SRC, items: SONATA_DN8_25 },
];

/** Регламент для новой машины. Пункты «последний раз» считаем по текущему пробегу кратно интервалу. */
export function planFor(car) {
  const t = TEMPLATES.find((x) => x.match(car));
  const items = (t ? t.items : GENERIC).map((p) => ({ ...p, last: Math.floor((car.km || 0) / p.every) * p.every }));
  return { src: t ? t.src : 'Общий шаблон: модели пока нет в базе, проверьте интервалы', items };
}

/**
 * Обновить регламент, сохранённый раньше, до текущего шаблона Сонаты DN8:
 * один «ремень навесного» → два ремня, «Масло АКПП, проверка» → «замена», без топливного фильтра, интервалы из шаблона.
 * Отметки «последний раз» сохраняются. Возвращает поля машины для обновления или null, если менять нечего.
 */
export function upgradePlan(car) {
  if (!TEMPLATES[0].match(car) || !car.plan) return null;
  const tpl = new Map(SONATA_DN8_25.map((p) => [p.name, p]));
  const out = [];
  for (const p of car.plan) {
    if (REMOVED.includes(p.name)) continue;
    if (p.name === 'Ремень навесного оборудования') out.push(...G25_BELTS.map((b) => ({ ...b, last: p.last })));
    else if (p.name === ATF_OLD) out.push({ ...tpl.get(ATF), last: p.last });
    else {
      const t = tpl.get(p.name);
      const same = !t || t.unit !== p.unit || (t.every === p.every && t.months === p.months && JSON.stringify(t.then) === JSON.stringify(p.then));
      out.push(same ? p : { ...p, every: t.every, ...(t.months ? { months: t.months } : {}), ...(t.then ? { then: t.then } : {}) });
    }
  }
  const plan = JSON.stringify(out) === JSON.stringify(car.plan) ? null : out;
  if (!plan && car.planSrc === SONATA_SRC) return null;
  return { plan: plan || car.plan, planSrc: SONATA_SRC };
}

/** Старое имя пункта → новые (у Сонаты «ремень навесного» стал двумя ремнями, проверка АКПП стала заменой). */
const ALIASES = { 'Ремень навесного оборудования': [BELT_MAIN, BELT_PUMP], [ATF_OLD]: [ATF] };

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
        if (km > b.km) { b.km = km; b.kmAt = e.at; }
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
    return b.km > (p.last || 0) ? { ...p, last: b.km, lastAt: b.kmAt } : p;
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

/**
 * Действующий интервал пункта: после первой замены у некоторых пунктов он другой
 * (антифриз Hyundai: первый раз 120 000 миль или 10 лет, дальше 30 000 миль или 2 года).
 */
export const interval = (p) => (p.then && p.last > 0 ? { ...p, every: p.then.every, months: p.then.months } : p);

const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const yearsWord = (y) => plural(y, 'год', 'года', 'лет');

/** Срок по-человечески: «12 дней», «5 мес», «1 год 1 мес», «2 года». */
export function humanDays(days) {
  if (days < 45) return `${days} ${plural(days, 'день', 'дня', 'дней')}`;
  const m = Math.round(days / 30.4), y = Math.floor(m / 12), r = m % 12;
  if (!y) return `${m} мес`;
  return `${y} ${yearsWord(y)}${r ? ` ${r} мес` : ''}`;
}

/** Подпись интервала: «каждые 15 000 км» или «каждые 48 000 км или 2 года» (у двойного срока остаток идёт второй строкой). */
export function everyLabel(p0, fmt = (n) => n.toLocaleString('ru-RU')) {
  const p = interval(p0);
  const m = p.months;
  if (!m) return `каждые ${fmt(p.every)} ${p.unit}`;
  const t = m % 12 ? `${m} мес` : `${m / 12} ${yearsWord(m / 12)}`;
  return `${p0.then && !(p0.last > 0) ? 'первая замена:' : 'каждые'} ${fmt(p.every)} км или ${t}`;
}

/** Коротко, для узкой колонки: что наступит раньше, «10 802 км» или «1 год 1 мес». */
export const leftShort = (r, fmt = (n) => n.toLocaleString('ru-RU')) => (r.unit === 'дн' ? humanDays(Math.max(0, r.left)) : `${fmt(Math.max(0, r.left))} км`);

/** Сколько осталось: «10 802 км», а у двойного срока оба: «1 год 1 мес или 37 800 км». */
export function leftLabel(r, fmt = (n) => n.toLocaleString('ru-RU')) {
  const km = `${fmt(Math.max(0, Math.round(r.kmLeft ?? r.left)))} км`;
  if (r.daysLeft == null) return r.unit === 'дн' ? humanDays(Math.max(0, r.left)) : km;
  return `${humanDays(Math.max(0, r.daysLeft))} или ${km}`;
}

/** { q: доля интервала (1 = пора), left: остаток, unit, checked?: пробег проверки, если считаем от неё } */
export function progress(car, p0) {
  const p = interval(p0);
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
  const byKm = { q: used / p.every, left: p.every - used, unit: 'км' };
  // Срок в месяцах: от даты последней замены, а до первой замены — от года выпуска.
  const from = p.last > 0 ? p.lastAt : car.year && `${car.year}-07-01`;
  if (!p.months || !from) return byKm;
  const days = (Date.now() - new Date(from)) / 864e5, total = p.months * 30.4;
  const daysLeft = Math.round(total - days);
  // Оба остатка нужны для подписи: «1 год 1 мес или 37 800 км», q — по тому, что наступит раньше.
  const both = { kmLeft: byKm.left, daysLeft };
  return days / total > byKm.q ? { q: days / total, left: daysLeft, unit: 'дн', ...both } : { ...byKm, ...both };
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
