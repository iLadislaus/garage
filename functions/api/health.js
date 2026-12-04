// GET /api/health: проверка, что API живо, видит базу и код доступа задан.
export async function onRequestGet({ env }) {
  return Response.json({ ok: true, db: Boolean(env.DB), configured: Boolean(env.GARAGE_TOKEN), version: '0.2.0' });
}
