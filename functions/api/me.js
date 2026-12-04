// GET /api/me — кто вошёл и кто ещё в гараже.
export async function onRequestGet({ env, data }) {
  const { results } = await env.DB.prepare('SELECT name, email, picture FROM users WHERE garage_id = ?1 ORDER BY created_at').bind(data.garageId).all();
  const u = data.user;
  return Response.json({ user: { name: u.name, email: u.email, picture: u.picture }, members: results });
}
