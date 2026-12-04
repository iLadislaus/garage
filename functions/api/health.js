// GET /api/health: проверка, что API живо, видит базу и вход через Google настроен.
export async function onRequestGet({ env }) {
  return Response.json({ ok: true, db: Boolean(env.DB), google: Boolean(env.GOOGLE_CLIENT_ID), version: '0.2.0' });
}
