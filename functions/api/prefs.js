// PUT /api/prefs — настройки (тема, мои АЗС, напоминания…).
import { json, bad, readJson, prefsStmt } from '../../server/lib.js';

export async function onRequestPut({ request, env }) {
  let p;
  try { p = await readJson(request, 64 * 1024); } catch { return bad('json'); }
  if (!p || typeof p !== 'object' || Array.isArray(p)) return bad('prefs');
  await prefsStmt(env.DB, p).run();
  return json({ ok: true });
}
