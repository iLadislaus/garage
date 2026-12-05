// Пробег меняется только по вводу пользователя: последнее по дате показание выигрывает, даже если меньше.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kmPatch, setKm, clampPlan } from '../src/data/km.js';

const r = (at, km) => ({ at, details: { km } });
const demo = { km: 87340, kmPerDay: 110, plan: [
  { name: 'Масло', every: 8000, unit: 'км', last: 80000 },
  { name: 'Антифриз', every: 120000, unit: 'км', last: 0 },
  { name: 'Колодки', every: 30000, unit: 'км', last: 60000, checked: { km: 85000 } },
] };

test('показание меньше примерного пробега всё равно записывается', () => {
  const readings = [r('2025-12-24T17:00:00Z', 69000), r('2026-09-09T16:00:00Z', 76000), r('2026-12-05T08:15:43Z', 79244)];
  const p = kmPatch(demo, { km: 79244, at: '2026-12-05T08:15:43Z' }, readings);
  assert.equal(p.km, 79244);
  assert.equal(p.kmAt, '2026-12-05T08:15:43Z');
  assert.equal(p.kmPerDay, 30);
  assert.equal(p.plan[0].last, 72000);
  assert.equal(p.plan[2].checked, undefined);
  assert.equal(p.plan[1], demo.plan[1]);
});

test('трата задним числом пробег не меняет', () => {
  const car = { km: 80000, kmAt: '2026-12-05T00:00:00Z' };
  const readings = [r('2026-01-01T00:00:00Z', 60000), r('2026-12-05T00:00:00Z', 80000)];
  const p = kmPatch(car, { km: 60000, at: '2026-01-01T00:00:00Z' }, readings);
  assert.equal(p.km, undefined);
});

test('показание старше ручного ввода пробег не меняет', () => {
  const car = { km: 80000, kmAt: '2026-12-06T00:00:00Z' };
  const p = kmPatch(car, { km: 79000, at: '2026-12-05T00:00:00Z' }, [r('2026-12-05T00:00:00Z', 79000)]);
  assert.equal(p.km, undefined);
});

test('пробег больше прежнего тоже записывается, план не трогаем', () => {
  const p = setKm(demo, 90000, '2026-12-07T00:00:00Z');
  assert.deepEqual(p, { km: 90000, kmAt: '2026-12-07T00:00:00Z' });
});

test('clampPlan без изменений возвращает тот же план', () => {
  assert.equal(clampPlan(demo.plan, 100000), demo.plan);
});
