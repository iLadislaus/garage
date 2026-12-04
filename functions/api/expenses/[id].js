// PUT /api/expenses/:id — сохранить трату. DELETE — убрать.
import { json, bad, readJson, checkExpense, expenseStmt, ID_RE } from '../../../server/lib.js';

export async function onRequestPut({ request, env, params, data }) {
  let e;
  try { e = await readJson(request); } catch { return bad('json'); }
  if (!e || e.id !== params.id) return bad('id mismatch');
  const err = checkExpense(e);
  if (err) return bad(err);
  await expenseStmt(env.DB, data.garageId, e).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, params, data }) {
  if (!ID_RE.test(params.id)) return bad('id');
  await env.DB.prepare(`UPDATE expenses SET deleted = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE garage_id = ?2 AND id = ?1`).bind(params.id, data.garageId).run();
  return json({ ok: true });
}
