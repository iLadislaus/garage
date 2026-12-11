// Связь с Aurum (Supabase): обмен кода на связь, операции категории за текущий месяц, отключение.
// В Aurum открыты только три функции, и каждая требует секрет этого гаража.
import { randomId, sha256 } from './auth.js';
import { expenseStmt } from './lib.js';
import { findFuel, stationOf } from './fuel.js';

async function rpc(env, fn, args) {
  if (!env.AURUM_URL || !env.AURUM_KEY) throw Object.assign(new Error('aurum_not_configured'), { code: 'not_configured' });
  const res = await fetch(`${env.AURUM_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: env.AURUM_KEY, 'content-type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok) {
    const gone = /not_linked/.test(out?.message || '');
    throw Object.assign(new Error(out?.message || `aurum ${res.status}`), { code: gone ? 'not_linked' : 'aurum' });
  }
  return out;
}

export const getLink = (db, g) => db.prepare('SELECT * FROM aurum_link WHERE garage_id = ?1').bind(g).first();

/** Код из Aurum → связь. Возвращает {ok, category} или {ok:false, error}. */
export async function claim(env, g, userId, code) {
  const secret = randomId(32);
  const r = await rpc(env, 'app_link_claim', { p_code: String(code || '').slice(0, 20), p_secret_hash: await sha256(secret) });
  if (!r?.ok) return { ok: false, error: r?.error || 'bad_code' };
  const old = await getLink(env.DB, g);
  if (old) await rpc(env, 'app_link_revoke', { p_secret: old.secret }).catch(() => {});
  await env.DB.prepare(
    `INSERT INTO aurum_link (garage_id, secret, category, linked_by) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(garage_id) DO UPDATE SET secret = ?2, category = ?3, linked_by = ?4, linked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), dismissed = '[]'`
  ).bind(g, secret, String(r.category || '').trim(), userId).run();
  return { ok: true, category: String(r.category || '').trim() };
}

export async function unlink(env, g) {
  const l = await getLink(env.DB, g);
  if (!l) return;
  await rpc(env, 'app_link_revoke', { p_secret: l.secret }).catch(() => {});
  await env.DB.prepare('DELETE FROM aurum_link WHERE garage_id = ?1').bind(g).run();
}

export async function dismiss(env, g, id) {
  const l = await getLink(env.DB, g);
  if (!l) return;
  const list = [...new Set([...JSON.parse(l.dismissed || '[]'), id])].slice(-500);
  await env.DB.prepare('UPDATE aurum_link SET dismissed = ?2 WHERE garage_id = ?1').bind(g, JSON.stringify(list)).run();
}

// День по Киеву, чтобы сравнивать с ручными заправками
const kyivDay = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' });

/**
 * Заправки этого месяца из Aurum, которых ещё нет в гараже.
 * kind: new — новая; match — похоже, уже записана вручную; fix — сохранена, но сумма с тех пор изменилась.
 */
export async function candidates(env, g, now = Date.now()) {
  const l = await getLink(env.DB, g);
  if (!l) return { linked: false };
  let ops;
  try {
    ops = await rpc(env, 'garage_fuel_feed', { p_secret: l.secret });
  } catch (e) {
    if (e.code !== 'not_linked') throw e;
    // отключили в Aurum
    await env.DB.prepare('DELETE FROM aurum_link WHERE garage_id = ?1').bind(g).run();
    return { linked: false, revoked: true };
  }
  const imported = await importOthers(env, g, ops || [], JSON.parse(l.dismissed || '[]'));
  const fills = findFuel(ops || [], now);
  const since = new Date(now - 40 * 864e5).toISOString();
  const { results: rows } = await env.DB.prepare(
    `SELECT id, amount, at, note, details, deleted FROM expenses WHERE garage_id = ?1 AND cat = 'fuel' AND at >= ?2`
  ).bind(g, since).all();
  const exp = rows.map((r) => ({ ...r, details: JSON.parse(r.details || '{}') }));
  const linkedTo = new Map();
  for (const e of exp) {
    const a = e.id.startsWith('aurum-') ? e.id.slice(6) : e.details?.aurum?.charge;
    if (a) linkedTo.set(a, e);
  }
  const dismissed = new Set(JSON.parse(l.dismissed || '[]'));
  const out = [];
  for (const f of fills) {
    if (dismissed.has(f.id)) continue;
    const saved = linkedTo.get(f.id);
    if (saved) {
      if (!saved.deleted && saved.amount !== f.amount && f.status !== 'wait') out.push({ ...f, kind: 'fix', expense: { id: saved.id, amount: saved.amount } });
      continue;
    }
    const day = kyivDay(f.at);
    const m = exp.find((e) => !e.deleted && !e.details?.aurum && !e.id.startsWith('aurum-') && kyivDay(e.at) === day && Math.abs(e.amount - f.amount) <= Math.max(20, f.amount * 0.02));
    out.push(m ? { ...f, kind: 'match', expense: { id: m.id, amount: m.amount, note: m.note } } : { ...f, kind: 'new' });
  }
  return { linked: true, category: l.category, linkedAt: l.linked_at, items: out, imported };
}

// Категория траты по названию из банка. ТО сами не ставим: оно меняет регламент, это решает владелец.
const GUESS = [
  ['wash', /мийк|мойк|wash/iu],
  ['parking', /парк|parking/iu],
  ['tires', /шин|tire|шиномонтаж/iu],
  ['insurance', /страх|осаго|оцв|каско|insurance/iu],
  ['repair', /\bсто\b|ремонт|запчаст|автозапч|repair/iu],
];
export const guessCat = (note) => GUESS.find(([, re]) => re.test(String(note || '')))?.[0] || 'other';

/**
 * Не-заправки из категории Aurum попадают в гараж сами, как траты.
 * Убрать — «Удалить» или «Не для машины» в гараже: строка остаётся удалённой, и операция больше не придёт.
 * Если такая трата уже записана вручную (тот же день, сумма ±2%) — не дублируем.
 * Возвращает, сколько трат добавлено или поправлено.
 */
export async function importOthers(env, g, ops, dismissedList) {
  const dismissed = new Set(dismissedList);
  const list = ops.filter((o) => o.action === 'EXPENSE' && +o.amount > 0 && !stationOf(o.note) && !dismissed.has(o.id));
  if (!list.length) return 0;
  const since = new Date(Date.now() - 40 * 864e5).toISOString();
  const { results: rows } = await env.DB.prepare(
    `SELECT id, cat, amount, at, details, deleted FROM expenses WHERE garage_id = ?1 AND (at >= ?2 OR id LIKE 'aurum-%')`
  ).bind(g, since).all();
  const byId = new Map(rows.map((r) => [r.id, { ...r, details: JSON.parse(r.details || '{}') }]));
  const carId = await currentCar(env.DB, g);
  if (!carId) return 0;
  const stmts = [];
  for (const o of list) {
    const id = `aurum-${o.id}`;
    const amount = Math.round(+o.amount);
    const saved = byId.get(id);
    if (saved) {
      // сумму в Aurum поправили: обновляем, если в гараже её не меняли руками
      const src = saved.details?.aurum;
      if (!saved.deleted && src && saved.amount === src.amount && src.amount !== amount) {
        stmts.push(env.DB.prepare(`UPDATE expenses SET amount = ?3, details = ?4, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE garage_id = ?1 AND id = ?2`)
          .bind(g, id, amount, JSON.stringify({ ...saved.details, aurum: { ...src, amount } })));
      }
      continue;
    }
    const day = kyivDay(o.date);
    const dup = rows.some((e) => !e.deleted && !e.id.startsWith('aurum-') && kyivDay(e.at) === day && Math.abs(e.amount - amount) <= Math.max(20, amount * 0.02));
    if (dup) continue;
    const note = String(o.note || '').trim();
    stmts.push(expenseStmt(env.DB, g, {
      id, carId, cat: guessCat(note), amount, at: new Date(o.date).toISOString(),
      note: note || `Из Aurum${o.account ? ' · ' + o.account : ''}`,
      details: { aurum: { op: o.id, amount, account: o.account || '' } },
    }));
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return stmts.length;
}

// Машина, на которую записывать: выбранная в гараже, иначе первая
async function currentCar(db, g) {
  const p = await db.prepare('SELECT data FROM prefs WHERE garage_id = ?1').bind(g).first();
  const want = p ? JSON.parse(p.data || '{}').carId : null;
  const { results } = await db.prepare('SELECT data FROM cars WHERE garage_id = ?1 AND deleted = 0').bind(g).all();
  const cars = results.map((r) => JSON.parse(r.data));
  return (cars.find((c) => c.id === want) ?? cars[0])?.id || null;
}
