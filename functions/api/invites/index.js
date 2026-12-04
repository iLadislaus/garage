// POST /api/invites — ссылка-приглашение в свой гараж (действует 7 дней, одноразовая).
import { randomId } from '../../../server/auth.js';

export async function onRequestPost({ request, env, data }) {
  const code = randomId(12);
  const expires = new Date(Date.now() + 7 * 864e5).toISOString();
  await env.DB.prepare('INSERT INTO invites (code, garage_id, expires_at) VALUES (?1, ?2, ?3)').bind(code, data.garageId, expires).run();
  return Response.json({ code, url: new URL(`/?invite=${code}`, request.url).toString(), expires });
}
