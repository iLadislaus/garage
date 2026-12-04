// Хранилище. Данные всегда лежат в localStorage этого устройства;
// после входа через Google они синхронизируются с базой D1 «garage» через /api (см. sync.js).
// Без облака показываем демо-историю трат, с облаком только настоящие траты.
import { demo } from './demo.js';
import { DEFAULT_MY_STATIONS } from './stations.js';
import { push, sync, pendingBox } from './sync.js';
import { upgradePlan, planWithHistory } from './plan.js';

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
/** Привести сохранённые регламенты к текущим шаблонам (например, два ремня и интервалы Hyundai у Сонаты). */
function upgradeCars(list) {
  let changed = false;
  for (const c of list) {
    const up = upgradePlan(c);
    if (up) { Object.assign(c, up); changed = true; push('car', c); }
  }
  return changed;
}
if (upgradeCars(cars)) save(CARS, cars);
// Локальные (только на этом устройстве) настройки, в облако не уходят.
const LOCAL_PREFS = ['carId', 'theme'];
const sharedPrefs = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => !LOCAL_PREFS.includes(k)));

export const store = {
  data: demo,
  prefs: { carId: 'sonata', theme: 'auto', myStations: DEFAULT_MY_STATIONS, washCustom: [], ...load(PREFS, {}) },
  cars,
  // После входа показываем только настоящие траты, даже если сеть пока недоступна.
  cloud: Boolean(sync.account),
  car() {
    return cars.find((c) => c.id === this.prefs.carId) || cars[0];
  },
  /** Машина с регламентом, где учтены записанные ТО (для показа; в базе план не меняется). */
  withPlan(c = this.car()) {
    return c ? { ...c, plan: planWithHistory(c, own) } : c;
  },
  selectCar(id) {
    this.savePrefs({ carId: id });
  },
  addCar(car) {
    const item = { id: 'c' + Date.now().toString(36), ...car };
    cars.push(item);
    save(CARS, cars);
    push('car', item);
    this.selectCar(item.id);
    return item;
  },
  updateCar(id, patch) {
    const c = cars.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    save(CARS, cars);
    push('car', c);
    return c;
  },
  expenses() {
    return this.cloud ? own : [...own, ...this.data.expenses];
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
  isOwn(id) {
    return own.some((x) => x.id === id);
  },
  removeExpense(id) {
    const i = own.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = own.splice(i, 1);
    save(OWN, own);
    push('del-expense', { id });
    return item;
  },
  /** Поправить свою трату (сумму, подробности) и отправить в облако. */
  updateExpense(id, patch) {
    const e = own.find((x) => x.id === id);
    if (!e) return null;
    Object.assign(e, patch);
    own.sort((a, b) => b.at.localeCompare(a.at));
    save(OWN, own);
    push('expense', e);
    return e;
  },
  /** Показания одометра из трат машины, от старых к новым. */
  kmReadings(carId) {
    return own.filter((e) => e.carId === carId && e.details?.km > 0).sort((a, b) => a.at.localeCompare(b.at));
  },
  /**
   * Пробег, указанный в трате: машина получает его, только если он больше записанного.
   * Когда показаний набралось хотя бы на неделю, уточняем, сколько км в день проезжает машина.
   */
  noteKm(carId, km) {
    const c = cars.find((x) => x.id === carId);
    if (!c || !(km > 0)) return;
    const patch = {};
    if (km > (c.km || 0)) patch.km = km;
    const r = this.kmReadings(carId);
    if (r.length >= 2) {
      const a = r[0], b = r.at(-1);
      const days = (new Date(b.at) - new Date(a.at)) / 864e5;
      if (days >= 7 && b.details.km > a.details.km) {
        const kpd = Math.max(1, Math.round((b.details.km - a.details.km) / days));
        if (kpd !== c.kmPerDay) patch.kmPerDay = kpd;
      }
    }
    if (Object.keys(patch).length) this.updateCar(carId, patch);
  },
  addExpense(e) {
    const item = { id: 'u' + Date.now().toString(36), carId: this.car().id, at: new Date().toISOString(), ...e };
    // Список держим от новых к старым, трата задним числом встаёт на своё место.
    const i = own.findIndex((x) => x.at <= item.at);
    own.splice(i < 0 ? own.length : i, 0, item);
    save(OWN, own);
    push('expense', item);
    return item;
  },
  savePrefs(patch) {
    Object.assign(this.prefs, patch);
    save(PREFS, this.prefs);
    if (Object.keys(patch).some((k) => !LOCAL_PREFS.includes(k))) push('prefs', sharedPrefs(this.prefs));
  },

  /** Всё, что есть на устройстве, для первой загрузки в облако (демо-историю не отправляем). */
  snapshot() {
    return { cars, expenses: own, prefs: sharedPrefs(this.prefs) };
  },
  /** Принять данные из облака целиком. */
  applyRemote({ cars: rc, expenses: re, prefs: rp }) {
    const before = JSON.stringify([this.cloud, cars, own, this.prefs]);
    this.cloud = true;
    // То, что ещё не дошло до сервера (нет сети, отправка идёт), не теряем.
    const box = pendingBox();
    const ids = (kind) => new Set(Object.values(box).filter((x) => x.kind === kind).map((x) => x.item.id));
    if (rc?.length) {
      const mine = cars.filter((c) => ids('car').has(c.id));
      cars.splice(0, cars.length, ...rc.filter((c) => !ids('car').has(c.id)), ...mine);
      upgradeCars(cars);
      save(CARS, cars);
    }
    const pend = ids('expense'), gone = ids('del-expense');
    const mineE = own.filter((e) => pend.has(e.id));
    own.splice(0, own.length, ...(re || []).filter((e) => !pend.has(e.id) && !gone.has(e.id)), ...mineE);
    own.sort((a, b) => b.at.localeCompare(a.at));
    save(OWN, own);
    if (rp && !box.prefs) { Object.assign(this.prefs, rp); save(PREFS, this.prefs); }
    return before !== JSON.stringify([this.cloud, cars, own, this.prefs]);
  },
};
