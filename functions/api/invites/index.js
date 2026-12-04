// POST /api/invites — ссылка-приглашение в свой гараж (действует 7 дней, одноразовая).
import { randomId, safeReturn } from '../../../server/auth.js';

export async function onRequestPost({ request, env, data }) {
  const code = randomId(12);
  const expires = new Date(Date.now() + 7 * 864e5).toISOString();
  await env.DB.prepare('INSERT INTO invites (code, garage_id, expires_at) VALUES (?1, ?2, ?3)').bind(code, data.garageId, expires).run();
  const { base } = await request.json().catch(() => ({}));
  const app = safeReturn(env, request, base || '') || new URL('/', request.url).toString();
  return Response.json({ code, url: `${app}?invite=${code}`, expires });
}
