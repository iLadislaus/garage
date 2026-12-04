// GET /api/auth/start[?invite=CODE][&return=URL] — перейти на страницу входа Google.
// return: адрес приложения (например, на GitHub Pages), куда вернуться после входа.
// Google вернёт ID-токен POST-запросом (response_mode=form_post) на /api/auth/google.
// state и nonce — одно случайное значение, оно же лежит в cookie garage_st (проверка на возврате).
import { randomId, safeReturn } from '../../../server/auth.js';

const SHORT = 'Path=/api/auth; Max-Age=600; HttpOnly; Secure; SameSite=None';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID) return Response.redirect(new URL('/#3?login=not_configured', url).toString(), 303);
  const st = randomId(16);
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  auth.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: new URL('/api/auth/google', url).toString(),
    response_type: 'id_token',
    response_mode: 'form_post',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: st,
    nonce: st,
  });
  const h = new Headers({ location: auth.toString(), 'cache-control': 'no-store' });
  h.append('set-cookie', `garage_st=${st}; ${SHORT}`);
  const invite = url.searchParams.get('invite') || '';
  if (/^[0-9a-f]{24}$/.test(invite)) h.append('set-cookie', `garage_inv=${invite}; ${SHORT}`);
  const ret = safeReturn(env, request, url.searchParams.get('return') || '');
  if (ret) h.append('set-cookie', `garage_ret=${encodeURIComponent(ret)}; ${SHORT}`);
  return new Response(null, { status: 302, headers: h });
}
