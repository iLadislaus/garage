// POST /api/aurum/link {code} — подключить Aurum кодом, который он показал.
import { json, bad, readJson } from '../../../server/lib.js';
import { claim } from '../../../server/aurum.js';

export async function onRequestPost({ request, env, data }) {
  let b;
  try { b = await readJson(request, 1024); } catch { return bad('json'); }
  const code = String(b?.code || '').replace(/[^0-9A-Za-z]/g, '');
  if (code.length !== 8) return json({ ok: false, error: 'bad_code' });
  try {
    return json(await claim(env, data.garageId, data.user.id, code));
  } catch (e) {
    return json({ ok: false, error: e.code === 'not_configured' ? 'not_configured' : 'aurum' }, { status: 502 });
  }
}
