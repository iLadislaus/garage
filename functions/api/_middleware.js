// Доступ к API по cookie сессии (вход через Google).
// Без входа открыты только /api/health, /api/vin/* и /api/auth/*.
import { sessionUser } from '../../server/auth.js';

const OPEN = [/^\/api\/health$/, /^\/api\/vin\//, /^\/api\/auth\//];

export async function onRequest({ request, env, next, data }) {
  const { pathname } = new URL(request.url);
  try {
    if (OPEN.some((re) => re.test(pathname))) return await next();
    if (!env.DB) return Response.json({ error: 'not_configured' }, { status: 503 });
    // Защита от подделки запросов с чужих сайтов: изменения только с нашим заголовком.
    if (request.method !== 'GET' && request.headers.get('x-garage') !== '1') {
      return Response.json({ error: 'csrf' }, { status: 403 });
    }
    const user = await sessionUser(env.DB, request);
    if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });
    data.user = user;
    data.garageId = user.garage_id;
    return await next();
  } catch (e) {
    return Response.json({ error: 'server', message: String(e?.message || e) }, { status: 500 });
  }
}
