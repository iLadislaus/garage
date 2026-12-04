// Доступ к API по cookie сессии (вход через Google).
// Без входа открыты только /api/health, /api/vin/* и /api/auth/*.
import { sessionUser, allowedOrigin } from '../../server/auth.js';

const OPEN = [/^\/api\/health$/, /^\/api\/vin\//, /^\/api\/auth\//];

// Приложение может открываться с другого домена (GitHub Pages): разрешаем ему запросы к API.
function cors(env, request, res) {
  const origin = allowedOrigin(env, request, request.headers.get('origin'));
  if (!origin) return res;
  const r = new Response(res.body, res);
  r.headers.set('access-control-allow-origin', origin);
  r.headers.set('access-control-allow-headers', 'authorization, content-type, x-garage');
  r.headers.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS');
  r.headers.set('access-control-max-age', '86400');
  r.headers.append('vary', 'Origin');
  return r;
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  if (request.method === 'OPTIONS') return cors(env, request, new Response(null, { status: 204 }));
  return cors(env, request, await handle(ctx));
}

async function handle({ request, env, next, data }) {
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
