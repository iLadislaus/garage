// POST /api/auth/logout — выйти на этом устройстве.
import { sessionToken, sha256, sessionCookie } from '../../../server/auth.js';

export async function onRequestPost({ request, env }) {
  const token = sessionToken(request);
  if (token && env.DB) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(token)).run();
  return Response.json({ ok: true }, { headers: { 'set-cookie': sessionCookie('', 0) } });
}
