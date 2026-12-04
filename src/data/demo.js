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
  // Траты по месяцам, последние 6 (для спарклайна).
  monthly: [6200, 9800, 4100, 13600, 5400, 7950],
};

for (const c of demo.cars) {
  const p = planFor(c);
  c.plan = p.items;
  c.planSrc = p.src;
}
