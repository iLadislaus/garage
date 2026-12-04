// POST /api/auth/logout — выйти на этом устройстве.
import { readCookie, sha256, COOKIE, sessionCookie } from '../../../server/auth.js';

export async function onRequestPost({ request, env }) {
  const token = readCookie(request, COOKIE);
  if (token && env.DB) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(token)).run();
  return Response.json({ ok: true }, { headers: { 'set-cookie': sessionCookie('', 0) } });
}
