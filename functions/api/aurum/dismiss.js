// POST /api/aurum/dismiss {id} — «Не моё»: больше не предлагать эту операцию.
import { json, bad, readJson } from '../../../server/lib.js';
import { dismiss } from '../../../server/aurum.js';

export async function onRequestPost({ request, env, data }) {
  let b;
  try { b = await readJson(request, 1024); } catch { return bad('json'); }
  if (!/^[0-9a-f-]{36}$/.test(b?.id || '')) return bad('id');
  await dismiss(env, data.garageId, b.id);
  return json({ ok: true });
}
