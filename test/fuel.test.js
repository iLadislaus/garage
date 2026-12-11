// Сопоставление заправок из Aurum. Данные выдуманные, но повторяют то, как операции приходят из Monobank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findFuel, stationOf } from '../server/fuel.js';

let n = 0;
const op = (date, action, amount, note, account_id = 1) => ({ id: `t${++n}`, date, action, amount, note, account_id, account: `Карта ${account_id}` });
const LATER = Date.parse('2027-01-01T00:00:00Z');

test('названия сетей: целым словом, латиницей и кириллицей', () => {
  assert.equal(stationOf('WOG'), 'WOG');
  assert.equal(stationOf('Скасування. WOG'), 'WOG');
  assert.equal(stationOf('OKKO АЗС 123'), 'OKKO');
  assert.equal(stationOf('ОККО'), 'OKKO');
  assert.equal(stationOf('UPG'), 'UPG');
  assert.equal(stationOf('Upgrader'), null);
  assert.equal(stationOf('БРСМ-Нафта'), 'БРСМ-Нафта');
  assert.equal(stationOf('Shelly'), null);
  assert.equal(stationOf('Паркінг'), null);
  assert.equal(stationOf('414960******7912'), null);
});

test('списание минус возврат той же карты', () => {
  const r = findFuel([
    op('2026-11-21T18:19:36Z', 'EXPENSE', 5334, 'WOG'),
    op('2026-11-21T18:21:36Z', 'RETURN', 2503.42, 'Скасування. WOG'),
    op('2026-11-21T18:30:00Z', 'EXPENSE', 30, 'Паркінг'),
  ], LATER);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].station, r[0].exact, r[0].amount, r[0].status], ['WOG', 2830.58, 2831, 'ok']);
});

test('возврат с другой карты или через час не считается', () => {
  const r = findFuel([
    op('2026-11-21T10:00:00Z', 'EXPENSE', 5000, 'OKKO', 1),
    op('2026-11-21T10:02:00Z', 'RETURN', 2000, 'Скасування. OKKO', 2),
    op('2026-11-21T11:30:00Z', 'RETURN', 1000, 'Скасування. OKKO', 1),
  ], LATER);
  assert.equal(r[0].exact, 5000);
  assert.equal(r[0].status, 'norefund');
});

test('двойная оплата: почти всё вернули на одной карте, заплатили другой — одна заправка', () => {
  const r = findFuel([
    op('2026-11-16T00:01:24Z', 'EXPENSE', 2727, 'WOG', 32),
    op('2026-11-16T00:06:50Z', 'RETURN', 2722.46, 'Скасування. WOG', 32),
    op('2026-11-16T00:07:48Z', 'EXPENSE', 2727, 'WOG', 31),
  ], LATER);
  assert.equal(r.length, 1);
  assert.equal(r[0].exact, 2727);
});

test('полная отмена — не заправка; без пары — помечается', () => {
  const r = findFuel([
    op('2026-11-10T10:00:00Z', 'EXPENSE', 1000, 'UPG'),
    op('2026-11-10T10:01:00Z', 'RETURN', 1000, 'Скасування. UPG'),
    op('2026-11-11T10:00:00Z', 'EXPENSE', 3000, 'SOCAR'),
    op('2026-11-11T10:01:00Z', 'RETURN', 2950, 'Скасування. SOCAR'),
  ], LATER);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].station, r[0].exact, r[0].status], ['SOCAR', 50, 'small']);
});

test('свежее списание без возврата ждёт', () => {
  const t = Date.parse('2026-12-04T12:00:00Z');
  const r = findFuel([op('2026-12-04T11:55:00Z', 'EXPENSE', 5000, 'WOG')], t);
  assert.equal(r[0].status, 'wait');
});

test('категория не-заправки из Aurum по названию', async () => {
  const { guessCat } = await import('../server/aurum.js');
  assert.equal(guessCat('Автомийка Блиск'), 'wash');
  assert.equal(guessCat('Паркінг Аркадія'), 'parking');
  assert.equal(guessCat('Шиномонтаж'), 'tires');
  assert.equal(guessCat('ОСЦПВ страховка'), 'insurance');
  assert.equal(guessCat('Автозапчастини'), 'repair');
  assert.equal(guessCat('Bolt'), 'other');
  assert.equal(guessCat(''), 'other');
});
