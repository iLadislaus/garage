// Регламент учитывает записанные ТО: пробег из траты становится «последним разом» пункта.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWithHistory, worksWithoutKm, nextService, progress, canCheck, checkStep } from '../src/data/plan.js';

const car = {
  id: 'sonata', km: 79198,
  plan: [
    { g: 'Двигатель', name: 'Масло и масляный фильтр', every: 10000, unit: 'км', last: 0 },
    { g: 'Двигатель', name: 'Ремень приводной основной (6PK1080)', every: 60000, unit: 'км', last: 0, set: 'belts' },
    { g: 'Двигатель', name: 'Ремень помпы (3PK771)', every: 60000, unit: 'км', last: 0, set: 'belts' },
    { g: 'Жидкости', name: 'Тормозная жидкость', every: 40000, unit: 'км', last: 50000 },
  ],
};
const to = (at, km, works, carId = 'sonata') => ({ id: at, carId, cat: 'service', at, details: { works, km } });

test('пробег из ТО становится последним разом, выигрывает самый поздний', () => {
  const p = planWithHistory(car, [
    to('2026-09-09T10:00:00Z', 72000, ['Масло и масляный фильтр']),
    to('2025-12-24T10:00:00Z', 61000, ['Масло и масляный фильтр', 'Тормозная жидкость']),
  ]);
  assert.equal(p[0].last, 72000);
  assert.equal(p[3].last, 61000);
  assert.equal(nextService({ ...car, plan: p }).atKm, 82000);
});

test('отметка «Сделано» новее траты остаётся, чужая машина и не-ТО не учитываются', () => {
  const p = planWithHistory(car, [
    to('2026-01-01T00:00:00Z', 45000, ['Тормозная жидкость']),
    to('2026-01-01T00:00:00Z', 78000, ['Масло и масляный фильтр'], 'other'),
    { ...to('2026-01-01T00:00:00Z', 78000, ['Масло и масляный фильтр']), cat: 'repair' },
  ]);
  assert.equal(p[3].last, 50000);
  assert.equal(p[0].last, 0);
});

test('старый «ремень навесного» в трате отмечает оба ремня', () => {
  const p = planWithHistory(car, [to('2026-01-01T00:00:00Z', 70000, ['Ремень навесного оборудования'])]);
  assert.equal(p[1].last, 70000);
  assert.equal(p[2].last, 70000);
});

test('ТО без пробега находим, чтобы попросить его указать', () => {
  const list = [to('a', 0, ['Масло и масляный фильтр']), to('b', 70000, ['Антифриз'])];
  assert.deepEqual(worksWithoutKm(car, list).map((e) => e.id), ['a']);
});

test('сохранённый регламент Сонаты приводится к интервалам Hyundai, отметки сохраняются', async () => {
  const { upgradePlan, planFor } = await import('../src/data/plan.js');
  const old = {
    make: 'Hyundai', model: 'Sonata', year: 2020, km: 79198, planSrc: 'черновик',
    plan: [
      { g: 'Двигатель', name: 'Масло и масляный фильтр', every: 10000, unit: 'км', last: 72000 },
      { g: 'Жидкости', name: 'Масло АКПП, проверка', every: 60000, unit: 'км', last: 0 },
      { g: 'Жидкости', name: 'Антифриз', every: 160000, unit: 'км', last: 0 },
      { g: 'Фильтры', name: 'Топливный фильтр', every: 80000, unit: 'км', last: 0 },
      { g: 'Двигатель', name: 'Ремень навесного оборудования', every: 60000, unit: 'км', last: 78000 },
    ],
  };
  const up = upgradePlan(old);
  assert.deepEqual(up.plan.map((p) => [p.name, p.every, p.last]), [
    ['Масло и масляный фильтр', 8000, 72000],
    ['Масло АКПП, замена', 90000, 0],
    ['Антифриз', 120000, 0],
    ['Ремень приводной основной (6PK1080)', 60000, 78000],
    ['Ремень помпы (3PK771)', 60000, 78000],
  ]);
  assert.match(up.planSrc, /регламент Hyundai/);
  // Второй раз менять нечего, у новой машины тоже.
  assert.equal(upgradePlan({ ...old, ...up }), null);
  const fresh = planFor({ make: 'Hyundai', model: 'Sonata', year: 2020, km: 0 });
  assert.ok(!fresh.items.some((p) => p.name === 'Топливный фильтр'));
  assert.equal(upgradePlan({ ...old, plan: fresh.items, planSrc: fresh.src }), null);
  // Старое имя в трате ТО засчитывается новому пункту.
  const p = planWithHistory({ id: 'sonata', plan: up.plan }, [to('2026-01-01T00:00:00Z', 76000, ['Масло АКПП, проверка'])]);
  assert.equal(p[1].last, 76000);
});

test('«проверено, в норме» откладывает пункт, но не считается заменой', () => {
  const pads = { g: 'Тормоза', name: 'Колодки передние', every: 30000, unit: 'км', last: 0 };
  const c = { id: 'sonata', km: 79198, plan: [pads] };
  assert.equal(canCheck(pads), true);
  assert.equal(canCheck(car.plan[0]), false); // масло только меняем
  assert.ok(progress(c, pads).q >= 1);
  const [p] = planWithHistory(c, [{ ...to('2026-12-01T00:00:00Z', 78000, []), details: { works: [], checked: ['Колодки передние'], km: 78000 } }]);
  assert.equal(p.last, 0);
  const r = progress(c, p);
  assert.equal(r.checked, 78000);
  assert.equal(r.left, checkStep(pads) - 1198);
  // Замена после проверки снова считает полный интервал.
  const r2 = progress(c, { ...p, last: 79000 });
  assert.equal(r2.checked, undefined);
  assert.equal(r2.left, 30000 - 198);
});

test('антифриз: до первой замены 120 000 км / 10 лет, после — 48 000 км или 2 года', async () => {
  const { planFor, everyLabel } = await import('../src/data/plan.js');
  const base = { id: 'sonata', make: 'Hyundai', model: 'Sonata', year: 2020, km: 79198 };
  const af = planFor({ ...base, km: 0 }).items.find((p) => p.name === 'Антифриз');
  assert.equal(everyLabel(af), 'первая замена: 120 000 км или 10 лет');
  // Замена на 69 000 км (трата ТО): следующая на 117 000 км.
  const [p] = planWithHistory({ ...base, plan: [af] }, [to('2025-12-24T17:04:14Z', 69000, ['Антифриз'])]);
  assert.equal(p.last, 69000);
  assert.equal(p.lastAt, '2025-12-24T17:04:14Z');
  assert.equal(everyLabel(p), 'каждые 48 000 км или 2 года');
  const r = progress({ ...base, km: 79198 }, { ...p, lastAt: new Date().toISOString() });
  assert.equal(r.unit, 'км');
  assert.equal(r.left, 117000 - 79198);
  // Два года прошли раньше пробега: считаем по времени.
  const old = new Date(Date.now() - 800 * 864e5).toISOString();
  const r2 = progress({ ...base, km: 80000 }, { ...p, lastAt: old });
  assert.equal(r2.unit, 'дн');
  assert.ok(r2.q >= 1);
  // Без замены 10 лет считаем от года выпуска.
  const r3 = progress({ ...base, year: 2010, km: 50000 }, af);
  assert.equal(r3.unit, 'дн');
  assert.ok(r3.q >= 1);
});

test('подписи срока: оба остатка, без «дн»', async () => {
  const { humanDays, everyLabel, leftLabel, leftShort } = await import('../src/data/plan.js');
  assert.equal(humanDays(385), '1 год 1 мес');
  assert.equal(humanDays(730), '2 года');
  assert.equal(humanDays(150), '5 мес');
  assert.equal(humanDays(21), '21 день');
  assert.equal(humanDays(3), '3 дня');
  const af = { name: 'Антифриз', every: 120000, unit: 'км', last: 69000, lastAt: new Date(Date.now() - 345 * 864e5).toISOString(), months: 120, then: { every: 48000, months: 24 } };
  assert.equal(everyLabel(af), 'каждые 48 000 км или 2 года');
  assert.equal(everyLabel({ ...af, last: 0 }), 'первая замена: 120 000 км или 10 лет');
  const r = progress({ km: 79198, year: 2020 }, af);
  assert.equal(r.unit, 'дн');
  assert.equal(leftLabel(r), `${humanDays(r.daysLeft)} или 37 802 км`);
  assert.equal(leftShort(r), humanDays(r.daysLeft));
  assert.equal(leftLabel({ left: 10802, unit: 'км' }), '10 802 км');
});
