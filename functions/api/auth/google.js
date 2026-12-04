// POST /api/auth/google — сюда Google возвращает пользователя после входа (form_post).
// Тело формы: id_token, state. Код приглашения (если был) лежит в cookie garage_inv.
import { verifyGoogleIdToken, upsertUser, createSession, sessionCookie, readCookie } from '../../../server/auth.js';

const CLEAR = ['garage_st', 'garage_inv'].map((n) => `${n}=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=None`);

const back = (url, result, cookies = []) => {
  const h = new Headers({ location: new URL(`/#3?login=${encodeURIComponent(result)}`, url).toString() });
  [...cookies, ...CLEAR].forEach((c) => h.append('set-cookie', c));
  return new Response(null, { status: 303, headers: h });
};

export async function onRequestPost({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID || !env.DB) return back(request.url, 'not_configured');
  const form = await request.formData();
  const st = readCookie(request, 'garage_st');
  if (!st || form.get('state') !== st) return back(request.url, 'state');
  let claims;
  try {
    claims = await verifyGoogleIdToken(form.get('id_token'), env.GOOGLE_CLIENT_ID, undefined, st);
  } catch (e) {
    return back(request.url, /^[a-z]{2,16}$/.test(e.message) ? e.message : 'token');
  }
  const userId = await upsertUser(env.DB, claims, readCookie(request, 'garage_inv'));
  const token = await createSession(env.DB, userId);
  return back(request.url, 'ok', [sessionCookie(token)]);
}
