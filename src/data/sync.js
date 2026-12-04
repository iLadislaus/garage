// Синхронизация с API Cloudflare Pages Functions + D1.
// Код доступа хранится только на устройстве. Изменения копятся в «очереди» и уходят, когда есть сеть.
const TOKEN = 'garage:token';
const OUTBOX = 'garage:outbox';
const SYNCED = 'garage:synced';

const ls = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

export const sync = {
  status: 'off', // off | ok | offline | error | unauthorized | not_configured
  listeners: new Set(),
  get token() { return ls.get(TOKEN, ''); },
  set token(v) { v ? ls.set(TOKEN, v) : ls.del(TOKEN); },
  get pending() { return Object.keys(ls.get(OUTBOX, {})).length; },
  get lastSync() { return ls.get(SYNCED, null); },
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  set(status) { this.status = status; this.listeners.forEach((fn) => fn(status)); },
};

async function api(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { authorization: `Bearer ${sync.token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 401) throw Object.assign(new Error('unauthorized'), { code: 'unauthorized' });
  if (res.status === 503) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
  if (!res.ok) throw Object.assign(new Error(`http ${res.status}`), { code: 'error' });
  return res.json();
}

const fail = (e) => sync.set(e.code || (navigator.onLine ? 'error' : 'offline'));

/** Поставить изменение в очередь и отправить. */
export function push(kind, item) {
  if (!sync.token) return;
  const box = ls.get(OUTBOX, {});
  const key = kind === 'prefs' ? 'prefs' : `${kind}:${item.id}`;
  box[key] = { kind, item };
  ls.set(OUTBOX, box);
  clearTimeout(push.t);
  push.t = setTimeout(flush, kind === 'prefs' ? 1500 : 100);
}

let flushing = false;
export async function flush() {
  if (flushing || !sync.token) return;
  flushing = true;
  try {
    const box = ls.get(OUTBOX, {});
    for (const [key, { kind, item }] of Object.entries(box)) {
      if (kind === 'car') await api('PUT', `/cars/${encodeURIComponent(item.id)}`, item);
      else if (kind === 'expense') await api('PUT', `/expenses/${encodeURIComponent(item.id)}`, item);
      else if (kind === 'prefs') await api('PUT', '/prefs', item);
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
  }
}

/**
 * Запуск: забрать данные из облака. Если в облаке пусто, загрузить туда то, что есть на устройстве.
 * @returns {Promise<boolean>} пришли ли новые данные (нужно перерисовать экран)
 */
export async function start(store) {
  if (!sync.token) { sync.set('off'); return false; }
  try {
    await flush();
    const remote = await api('GET', '/data');
    if (!remote.cars.length && !remote.expenses.length) {
      await api('POST', '/data', store.snapshot());
      store.applyRemote(store.snapshot());
    } else {
      store.applyRemote(remote);
    }
    ls.set(SYNCED, new Date().toISOString());
    sync.set('ok');
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}

addEventListener('online', () => flush());
