import { planFor } from './plan.js';

// Демо-данные для первого шага. Заменим на данные из D1, когда подключим базу.
// Машина владельца: Hyundai Sonata DN8, 2020, 2.5 AT, графит.
// Пробег, номер и VIN примерные, двигатель и регламент подтвердим по VIN.
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();

export const demo = {
  cars: [
    {
      id: 'sonata',
      make: 'Hyundai', model: 'Sonata', year: 2020, trim: '2.5 AT',
      paint: 'graphite grey', color: '#5b6068',
      image: '/cars/sonata-grey.png',
      plate: 'АА 7777 МР', vin: 'KMHL341CBLA123456',
      km: 87340, kmPerDay: 110,
      palette: ['#4f7cff', '#2fd2c4', '#b48cff'],
      serviceEvery: 15000,
    },
  ],
  expenses: [
    { id: 'e1', carId: 'sonata', cat: 'fuel', amount: 2394, note: 'OKKO · 42 л А-95', at: daysAgo(0) },
    { id: 'e2', carId: 'sonata', cat: 'wash', amount: 450, note: 'Комплексная, воск', at: daysAgo(1) },
    { id: 'e3', carId: 'sonata', cat: 'service', amount: 3200, note: 'ТО-75: масло, фильтры', at: daysAgo(6) },
    { id: 'e4', carId: 'sonata', cat: 'tires', amount: 1000, note: 'Переобувка, 4 колеса', at: daysAgo(7) },
  ],
};

// История трат Sonata за ~2,5 года, чтобы графики были живыми. Детерминированная.
{
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ST = ['OKKO', 'WOG', 'UPG', 'SOCAR', 'Shell'];
  const add = (day, cat, amount, note) =>
    day > 8 && demo.expenses.push({ id: `h${demo.expenses.length}`, carId: 'sonata', cat, amount: Math.round(amount), note, at: daysAgo(day) });
  for (let d = 10; d < 900; d += 6 + Math.floor(rnd() * 4)) {
    const l = 35 + Math.floor(rnd() * 20);
    const price = 58 - d / 120;
    add(d, 'fuel', l * price, `${ST[Math.floor(rnd() * ST.length)]} · ${l} л А-95`);
  }
  for (let d = 15; d < 900; d += 20 + Math.floor(rnd() * 20)) add(d, 'wash', 250 + rnd() * 500, rnd() > 0.7 ? 'Комплексная' : 'Мойка кузова');
  for (let d = 20; d < 900; d += 3 + Math.floor(rnd() * 5)) add(d, 'parking', 40 + rnd() * 60, 'Парковка в центре');
  [[96, 4200, 'ТО-75: масло, фильтры, свечи'], [300, 3100, 'ТО-60: масло, фильтры'], [520, 3600, 'ТО-45: масло, фильтры, тормозная жидкость'], [740, 2900, 'ТО-30: масло, фильтры']].forEach(([d, a, n]) => add(d, 'service', a, n));
  [[62, 6100, 'Стойки стабилизатора · Независимый сервис'], [410, 2300, 'Аккумулятор · Сам'], [655, 1800, 'Лампа фары, щётки · Сам']].forEach(([d, a, n]) => add(d, 'repair', a, n));
  [[190, 1000, 'Переобувка, зима → лето'], [370, 900, 'Переобувка, лето → зима'], [555, 900, 'Переобувка, зима → лето'], [430, 16800, 'Покупка шин, 4 шины · 235/45 R18']].forEach(([d, a, n]) => add(d, 'tires', a, n));
  [[265, 3400, 'ОСАГО'], [630, 3100, 'ОСАГО']].forEach(([d, a, n]) => add(d, 'insurance', a, n));
}

for (const c of demo.cars) {
  const p = planFor(c);
  c.plan = p.items;
  c.planSrc = p.src;
}
