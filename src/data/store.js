// Хранилище. Сейчас: демо-данные + свои траты и настройки в localStorage этого устройства.
// Дальше: синхронизация с API (/api/*) и базой D1 «garage».
import { demo } from './demo.js';
import { DEFAULT_MY_STATIONS } from './stations.js';

const PREFS = 'garage:prefs';
const OWN = 'garage:expenses';
const load = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
};

const own = load(OWN, []);
const sameMonth = (iso, now = new Date()) => {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
};

export const store = {
  data: demo,
  prefs: { carId: 'sonata', theme: 'auto', myStations: DEFAULT_MY_STATIONS, washCustom: [], ...load(PREFS, {}) },
  car() {
    return this.data.cars.find((c) => c.id === this.prefs.carId) || this.data.cars[0];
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
