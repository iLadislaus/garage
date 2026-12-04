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
const sameMonth = (iso, now = new Date()) => {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
};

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
  /** Траты по месяцам: демо + свои за текущий месяц. */
  monthly() {
    const m = [...this.data.monthly];
    m[m.length - 1] += own.filter((e) => sameMonth(e.at)).reduce((a, e) => a + e.amount, 0);
    return m;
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
