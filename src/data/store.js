// Хранилище. Сейчас: демо-данные + выбор машины/темы в localStorage.
// Дальше: синхронизация с API (/api/*) и базой D1 «garage».
import { demo } from './demo.js';

const KEY = 'garage:prefs';
const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};

export const store = {
  data: demo,
  prefs: { carId: 'sonata', theme: 'auto', ...read() },
  car() {
    return this.data.cars.find((c) => c.id === this.prefs.carId) || this.data.cars[0];
  },
  savePrefs(patch) {
    Object.assign(this.prefs, patch);
    try { localStorage.setItem(KEY, JSON.stringify(this.prefs)); } catch {}
  },
};
