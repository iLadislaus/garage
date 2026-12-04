// GET /api/aurum — связь с Aurum и найденные заправки этого месяца. DELETE — отключить Aurum.
import { json } from '../../../server/lib.js';
import { candidates, unlink } from '../../../server/aurum.js';

export async function onRequestGet({ env, data }) {
  try {
    return json(await candidates(env, data.garageId));
  } catch (e) {
    if (e.code === 'not_configured') return json({ linked: false, error: 'not_configured' });
    return json({ error: 'aurum', message: e.message }, { status: 502 });
  }
}

export async function onRequestDelete({ env, data }) {
  await unlink(env, data.garageId);
  return json({ ok: true });
}
