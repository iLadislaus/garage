// POST /api/invites/accept { code } — уже вошедший пользователь присоединяется к гаражу по ссылке.
import { acceptInvite } from '../../../server/auth.js';

export async function onRequestPost({ request, env, data }) {
  const { code } = await request.json().catch(() => ({}));
  if (!/^[0-9a-f]{24}$/.test(code || '')) return Response.json({ error: 'invite_invalid' }, { status: 400 });
  const r = await acceptInvite(env.DB, data.user.id, data.garageId, code);
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
