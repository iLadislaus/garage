// PUT /api/cars/:id — сохранить машину целиком. DELETE — убрать.
import { json, bad, readJson, carStmt, ID_RE } from '../../../server/lib.js';

export async function onRequestPut({ request, env, params, data }) {
  if (!ID_RE.test(params.id)) return bad('id');
  let c;
  try { c = await readJson(request); } catch { return bad('json'); }
  if (!c || c.id !== params.id) return bad('id mismatch');
  await carStmt(env.DB, data.garageId, c).run();
  return json({ ok: true });
}

export async function onRequestDelete({ env, params, data }) {
  if (!ID_RE.test(params.id)) return bad('id');
  await env.DB.prepare(`UPDATE cars SET deleted = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE garage_id = ?2 AND id = ?1`).bind(params.id, data.garageId).run();
  return json({ ok: true });
}
