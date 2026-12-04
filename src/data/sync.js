// Синхронизация с API Cloudflare Pages Functions + D1.
// Вход через Google: токен сессии хранится на устройстве и уходит в заголовке Authorization.
// Сайт может жить на другом домене, чем API (GitHub Pages + Cloudflare): адрес API в VITE_API_BASE.
// Изменения копятся в «очереди» и уходят, когда есть сеть.
const ACCOUNT = 'garage:account';
const SESSION = 'garage:session';
/** Адрес API: пусто, если API на том же домене. */
export const API = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
/** Адрес приложения (для возврата после входа и ссылок-приглашений). */
export const APP_URL = new URL(import.meta.env.BASE_URL, location.origin).toString();
const OUTBOX = 'garage:outbox';
const SYNCED = 'garage:synced';

const ls = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

export const sync = {
  status: 'off', // off | ok | offline | error | unauthorized | not_configured
  members: [],
  listeners: new Set(),
  /** { name, email, picture } вошедшего пользователя или null. */
  get account() { return ls.get(ACCOUNT, null); },
  set account(v) { v ? ls.set(ACCOUNT, v) : ls.del(ACCOUNT); },
  get session() { return ls.get(SESSION, ''); },
  set session(v) { v ? ls.set(SESSION, v) : ls.del(SESSION); },
  get pending() { return Object.keys(ls.get(OUTBOX, {})).length; },
  get lastSync() { return ls.get(SYNCED, null); },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  set(status) { this.status = status; this.listeners.forEach((fn) => fn(status)); },
};

export async function api(method, path, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    credentials: API ? 'omit' : 'same-origin',
    headers: {
      'x-garage': '1',
      ...(sync.session ? { authorization: `Bearer ${sync.session}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 401) throw Object.assign(new Error('unauthorized'), { code: 'unauthorized' });
  if (res.status === 503) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `http ${res.status}`), { code: 'error', error: out.error });
  return out;
}

const fail = (e) => sync.set(navigator.onLine ? e.code || 'error' : 'offline');

/** Очередь неотправленных изменений: { ключ: { kind, item } }. */
export const pendingBox = () => ls.get(OUTBOX, {});

/** Поставить изменение в очередь и отправить. */
export function push(kind, item) {
  if (!sync.account) return;
  const box = ls.get(OUTBOX, {});
  const key = kind === 'prefs' ? 'prefs' : `${kind}:${item.id}`;
  // Удалили трату, которая ещё не ушла: отправлять её уже не нужно.
  if (kind === 'del-expense') delete box[`expense:${item.id}`];
  box[key] = { kind, item };
  ls.set(OUTBOX, box);
  clearTimeout(push.t);
  push.t = setTimeout(flush, kind === 'prefs' ? 1500 : 100);
}

let flushing = false;
let again = false;
export async function flush() {
  if (!sync.account) return;
  // Пока идёт отправка, новые изменения ждут и уходят сразу после неё.
  if (flushing) { again = true; return; }
  flushing = true;
  again = false;
  try {
    const box = ls.get(OUTBOX, {});
    for (const [key, { kind, item }] of Object.entries(box)) {
      if (kind === 'car') await api('PUT', `/cars/${encodeURIComponent(item.id)}`, item);
      else if (kind === 'expense') await api('PUT', `/expenses/${encodeURIComponent(item.id)}`, item);
      else if (kind === 'prefs') await api('PUT', '/prefs', item);
      else if (kind === 'del-expense') await api('DELETE', `/expenses/${encodeURIComponent(item.id)}`);
      const now = ls.get(OUTBOX, {});
      if (JSON.stringify(now[key]) === JSON.stringify(box[key])) delete now[key];
      ls.set(OUTBOX, now);
    }
    ls.set(SYNCED, new Date().toISOString());
    sync.set('ok');
  } catch (e) {
    fail(e);
  } finally {
    flushing = false;
    if (again) flush();
  }
}

/**
 * Запуск: узнать, вошёл ли пользователь, и забрать данные гаража.
 * Если в гараже пусто, загрузить туда то, что есть на устройстве.
 * @returns {Promise<boolean>} изменились ли данные на телефоне (нужно перерисовать экран)
 */
export async function start(store) {
  try {
    const me = await api('GET', '/me');
    const fresh = !sync.account || sync.account.email !== me.user.email;
    if (fresh) ls.del(OUTBOX); // новый аккаунт: чужую очередь не отправляем
    sync.account = me.user;
    sync.members = me.members || [];
    await flush();
    const remote = await api('GET', '/data');
    let changed;
    if (!remote.cars.length && !remote.expenses.length) {
      await api('POST', '/data', store.snapshot());
      changed = store.applyRemote(store.snapshot());
    } else {
      changed = store.applyRemote(remote);
    }
    ls.set(SYNCED, new Date().toISOString());
    sync.set('ok');
    return changed || fresh;
  } catch (e) {
    // Без входа (или сервер без базы) просто работаем на устройстве.
    if (e.code === 'unauthorized' && !sync.account) { sync.set('off'); return false; }
    fail(e);
    return false;
  }
}

/** Своё имя и отметка «знакомство пройдено». */
export const saveMe = (patch) => api('POST', '/me', patch);

/** Ссылка-приглашение в свой гараж. */
export const createInvite = () => api('POST', '/invites', { base: APP_URL });
/** Принять приглашение (уже вошли). */
export const acceptInvite = (code) => api('POST', '/invites/accept', { code });

/** Выйти на этом телефоне: данные остаются на устройстве, но больше не синхронизируются. */
export async function logout() {
  await fetch(`${API}/api/auth/logout`, {
    method: 'POST',
    credentials: API ? 'omit' : 'same-origin',
    headers: sync.session ? { authorization: `Bearer ${sync.session}` } : {},
  }).catch(() => {});
  sync.session = '';
  sync.account = null;
  sync.members = [];
  ls.del(OUTBOX);
  ls.del(SYNCED);
  sync.set('off');
}

addEventListener('online', () => flush());
