// GET /api/me — кто вошёл и кто ещё в гараже.
// POST /api/me { name?, onboarded? } — своё имя и отметка «знакомство пройдено».
export async function onRequestGet({ env, data }) {
  const { results } = await env.DB.prepare(
    "SELECT COALESCE(NULLIF(nickname, ''), name) AS name, email, picture FROM users WHERE garage_id = ?1 ORDER BY created_at"
  ).bind(data.garageId).all();
  const u = await env.DB.prepare('SELECT nickname, onboarded_at FROM users WHERE id = ?1').bind(data.user.id).first();
  const me = data.user;
  return Response.json({
    user: { name: u?.nickname || me.name, email: me.email, picture: me.picture, onboarded: Boolean(u?.onboarded_at) },
    members: results,
  });
}

export async function onRequestPost({ request, env, data }) {
  const b = await request.json().catch(() => ({}));
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 30) : null;
  if (name !== null) await env.DB.prepare('UPDATE users SET nickname = ?2 WHERE id = ?1').bind(data.user.id, name).run();
  if (b.onboarded) await env.DB.prepare("UPDATE users SET onboarded_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?1 AND onboarded_at IS NULL").bind(data.user.id).run();
  return Response.json({ ok: true });
}
