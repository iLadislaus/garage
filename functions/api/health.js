// GET /api/health: проверка, что API живо и видит базу.
export async function onRequestGet({ env }) {
  return Response.json({ ok: true, db: Boolean(env.DB), version: '0.1.0' });
}
