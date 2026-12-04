// Доступ к API: Authorization: Bearer <GARAGE_TOKEN>.
// Открыты без кода только /api/health и /api/vin/*.
const OPEN = [/^\/api\/health$/, /^\/api\/vin\//];

function same(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function onRequest({ request, env, next }) {
  const { pathname } = new URL(request.url);
  if (OPEN.some((re) => re.test(pathname))) return next();
  if (!env.GARAGE_TOKEN || !env.DB) {
    return Response.json({ error: 'not_configured' }, { status: 503 });
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token || !same(token, env.GARAGE_TOKEN)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    return await next();
  } catch (e) {
    return Response.json({ error: 'server', message: String(e?.message || e) }, { status: 500 });
  }
}
