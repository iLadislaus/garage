// Хранилище. Сейчас: демо-данные + свои траты и настройки в localStorage этого устройства.
// Дальше: синхронизация с API (/api/*) и базой D1 «garage».
import { demo } from './demo.js';
import { DEFAULT_MY_STATIONS } from './stations.js';

const PREFS = 'garage:prefs';
const OWN = 'garage:expenses';
const CARS = 'garage:cars';
const load = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
};

const own = load(OWN, []);
const cars = load(CARS, null) || demo.cars;

export const store = {
  data: demo,
  prefs: { carId: 'sonata', theme: 'auto', myStations: DEFAULT_MY_STATIONS, washCustom: [], ...load(PREFS, {}) },
  cars,
  car() {
    return cars.find((c) => c.id === this.prefs.carId) || cars[0];
  },
  selectCar(id) {
    this.savePrefs({ carId: id });
  },
  addCar(car) {
    const item = { id: 'c' + Date.now().toString(36), ...car };
    cars.push(item);
    save(CARS, cars);
    this.selectCar(item.id);
    return item;
  },
  updateCar(id, patch) {
    const c = cars.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    save(CARS, cars);
    return c;
  },
  expenses() {
    return [...own, ...this.data.expenses];
  },
  /** Траты текущей машины по месяцам: последние n, от старого к новому. */
  monthly(n = 6, carId = this.car().id) {
    const now = new Date();
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({ y: d.getFullYear(), m: d.getMonth(), sum: 0, byCat: {} });
    }
    for (const e of this.expenses()) {
      if (e.carId !== carId) continue;
      const d = new Date(e.at);
      const b = out.find((x) => x.y === d.getFullYear() && x.m === d.getMonth());
      if (!b) continue;
      b.sum += e.amount;
      b.byCat[e.cat] = (b.byCat[e.cat] || 0) + e.amount;
    }
    return out;
  },
  /** По годам: последние n лет. */
  yearly(n = 6, carId = this.car().id) {
    const now = new Date().getFullYear();
    const out = Array.from({ length: n }, (_, i) => ({ y: now - n + 1 + i, sum: 0, byCat: {} }));
    for (const e of this.expenses()) {
      if (e.carId !== carId) continue;
      const b = out.find((x) => x.y === new Date(e.at).getFullYear());
      if (!b) continue;
      b.sum += e.amount;
      b.byCat[e.cat] = (b.byCat[e.cat] || 0) + e.amount;
    }
    // Годы до первой траты не показываем.
    while (out.length > 2 && !out[0].sum) out.shift();
    return out;
  },
  addExpense(e) {
    const item = { id: 'u' + Date.now().toString(36), carId: this.car().id, at: new Date().toISOString(), ...e };
    own.unshift(item);
    save(OWN, own);
    return item;
  },
  savePrefs(patch) {
    Object.assign(this.prefs, patch);
    save(PREFS, this.prefs);
  },
};
