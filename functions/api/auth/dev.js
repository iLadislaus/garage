// POST /api/auth/dev — вход без Google ТОЛЬКО для локальной проверки (wrangler pages dev).
// Работает, только если в .dev.vars задано DEV_LOGIN=1. В Cloudflare эту переменную не задавать.
import { upsertUser, createSession, sessionCookie, readCookie } from '../../../server/auth.js';

export async function onRequestPost({ request, env }) {
  if (env.DEV_LOGIN !== '1' || new URL(request.url).hostname !== 'localhost') return new Response('Not found', { status: 404 });
  const { email = 'dev@example.com', name = 'Dev' } = await request.json().catch(() => ({}));
  const userId = await upsertUser(env.DB, { sub: `dev-${email}`, email, name }, readCookie(request, 'garage_inv'));
  const token = await createSession(env.DB, userId);
  return Response.json({ ok: true, token }, { headers: { 'set-cookie': sessionCookie(token).replace('; Secure', '') } });
}
