// GET /api/data → все машины, траты и настройки.
// POST /api/data → первая загрузка с телефона: { cars, expenses, prefs } (upsert пачкой).
import { json, bad, readJson, checkExpense, expenseStmt, carStmt, prefsStmt, ID_RE } from '../../server/lib.js';

export async function onRequestGet({ env, data }) {
  const g = data.garageId;
  const [cars, expenses, prefs] = await env.DB.batch([
    env.DB.prepare('SELECT data FROM cars WHERE garage_id = ?1 AND deleted = 0').bind(g),
    env.DB.prepare('SELECT id, car_id, cat, amount, at, note, details FROM expenses WHERE garage_id = ?1 AND deleted = 0 ORDER BY at DESC').bind(g),
    env.DB.prepare('SELECT data FROM prefs WHERE garage_id = ?1').bind(g),
  ]);
  return json({
    cars: cars.results.map((r) => JSON.parse(r.data)),
    expenses: expenses.results.map((r) => ({
      id: r.id, carId: r.car_id, cat: r.cat, amount: r.amount, at: r.at, note: r.note, details: JSON.parse(r.details || '{}'),
    })),
    prefs: prefs.results[0] ? JSON.parse(prefs.results[0].data) : null,
  });
}

export async function onRequestPost({ request, env, data }) {
  const g = data.garageId;
  let body;
  try { body = await readJson(request, 4 * 1024 * 1024); } catch { return bad('json'); }
  const cars = Array.isArray(body.cars) ? body.cars : [];
  const expenses = Array.isArray(body.expenses) ? body.expenses : [];
  for (const c of cars) if (!ID_RE.test(c?.id || '')) return bad('car id');
  for (const e of expenses) { const err = checkExpense(e); if (err) return bad(`expense ${err}`); }
  const stmts = [...cars.map((c) => carStmt(env.DB, g, c)), ...expenses.map((e) => expenseStmt(env.DB, g, e))];
  if (body.prefs && typeof body.prefs === 'object') stmts.push(prefsStmt(env.DB, g, body.prefs));
  for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
  return json({ ok: true, cars: cars.length, expenses: expenses.length });
}
