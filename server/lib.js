// Общие помощники API.
export const json = (data, init) => Response.json(data, init);
export const bad = (msg) => json({ error: 'bad_request', message: msg }, { status: 400 });
export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const CATS = ['fuel', 'service', 'repair', 'tires', 'wash', 'insurance', 'parking', 'other'];

export async function readJson(request, max = 256 * 1024) {
  const text = await request.text();
  if (text.length > max) throw new Error('too_large');
  return JSON.parse(text);
}

/** Проверка траты; возвращает строку ошибки или null. */
export function checkExpense(e) {
  if (!e || typeof e !== 'object') return 'expense';
  if (!ID_RE.test(e.id || '')) return 'id';
  if (!ID_RE.test(e.carId || '')) return 'carId';
  if (!CATS.includes(e.cat)) return 'cat';
  if (!Number.isFinite(e.amount) || e.amount < 0 || e.amount > 1e8) return 'amount';
  if (Number.isNaN(Date.parse(e.at))) return 'at';
  return null;
}

export function expenseStmt(db, g, e) {
  return db
    .prepare(
      `INSERT INTO expenses (id, car_id, cat, amount, at, note, details, garage_id, updated_at, deleted)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, strftime('%Y-%m-%dT%H:%M:%fZ','now'), 0)
       ON CONFLICT(garage_id, id) DO UPDATE SET car_id = ?2, cat = ?3, amount = ?4, at = ?5, note = ?6, details = ?7,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), deleted = 0`
    )
    .bind(e.id, e.carId, e.cat, Math.round(e.amount), e.at, String(e.note || '').slice(0, 500), JSON.stringify(e.details || {}), g);
}

export function carStmt(db, g, c) {
  return db
    .prepare(
      `INSERT INTO cars (id, data, garage_id, updated_at, deleted) VALUES (?1, ?2, ?3, strftime('%Y-%m-%dT%H:%M:%fZ','now'), 0)
       ON CONFLICT(garage_id, id) DO UPDATE SET data = ?2, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), deleted = 0`
    )
    .bind(c.id, JSON.stringify(c), g);
}

export function prefsStmt(db, g, p) {
  return db
    .prepare(
      `INSERT INTO prefs (garage_id, data, updated_at) VALUES (?2, ?1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT(garage_id) DO UPDATE SET data = ?1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`
    )
    .bind(JSON.stringify(p), g);
}
