// Вход через Google (OpenID Connect, response_mode=form_post) и сессии в cookie.
const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISS = ['accounts.google.com', 'https://accounts.google.com'];
export const COOKIE = 'garage_s';
const SESSION_DAYS = 180;

const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const dec = (s) => JSON.parse(new TextDecoder().decode(b64u(s)));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

let jwksCache = { at: 0, keys: [] };
async function googleKeys() {
  if (Date.now() - jwksCache.at < 3600e3 && jwksCache.keys.length) return jwksCache.keys;
  const res = await fetch(JWKS_URL, { cf: { cacheTtl: 3600 } });
  if (!res.ok) throw new Error('jwks');
  jwksCache = { at: Date.now(), keys: (await res.json()).keys };
  return jwksCache.keys;
}

/**
 * Проверка ID-токена Google. Возвращает payload или бросает ошибку.
 * @param {string} jwt
 * @param {string} clientId
 * @param {object[]} [keys] ключи JWKS (для тестов)
 * @param {string} [nonce] ожидаемый nonce
 */
export async function verifyGoogleIdToken(jwt, clientId, keys, nonce) {
  const parts = String(jwt || '').split('.');
  if (parts.length !== 3) throw new Error('format');
  const [h, p, sig] = parts;
  const header = dec(h);
  if (header.alg !== 'RS256') throw new Error('alg');
  const jwk = (keys || (await googleKeys())).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('kid');
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error('signature');
  const c = dec(p);
  const now = Math.floor(Date.now() / 1000);
  if (!ISS.includes(c.iss)) throw new Error('iss');
  if (c.aud !== clientId) throw new Error('aud');
  if (!(c.exp > now - 60)) throw new Error('exp');
  if (nonce !== undefined && c.nonce !== nonce) throw new Error('nonce');
  if (!c.sub || !c.email || c.email_verified === false || c.email_verified === 'false') throw new Error('email');
  return c;
}

export const randomId = (bytes = 16) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export function readCookie(request, name) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
}

export function sessionCookie(token, maxAgeDays = SESSION_DAYS) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.round(maxAgeDays * 86400)}`;
}

/** Найти или создать пользователя; при коде приглашения перевести его в тот гараж. */
export async function upsertUser(db, claims, inviteCode) {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?1').bind(claims.sub).first();
  let garageId = user?.garage_id;
  if (!garageId) {
    garageId = randomId(8);
    await db.batch([
      db.prepare('INSERT INTO garages (id) VALUES (?1)').bind(garageId),
      db.prepare('INSERT INTO users (id, email, name, picture, garage_id) VALUES (?1, ?2, ?3, ?4, ?5)').bind(claims.sub, claims.email, claims.name || '', claims.picture || '', garageId),
    ]);
  } else {
    await db.prepare('UPDATE users SET email = ?2, name = ?3, picture = ?4 WHERE id = ?1').bind(claims.sub, claims.email, claims.name || '', claims.picture || '').run();
  }
  if (inviteCode) await acceptInvite(db, claims.sub, garageId, inviteCode);
  return claims.sub;
}

/**
 * Принять приглашение: пользователь переходит в чужой гараж.
 * Если в старом гараже он был один, его машины и траты переезжают с ним.
 */
export async function acceptInvite(db, userId, fromGarage, code) {
  const inv = await db.prepare(`SELECT * FROM invites WHERE code = ?1 AND used_by IS NULL AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(code).first();
  if (!inv) return { ok: false, error: 'invite_invalid' };
  const to = inv.garage_id;
  if (to === fromGarage) return { ok: true, garageId: to };
  const others = await db.prepare('SELECT COUNT(*) AS n FROM users WHERE garage_id = ?1 AND id != ?2').bind(fromGarage, userId).first();
  const stmts = [
    db.prepare('UPDATE users SET garage_id = ?2 WHERE id = ?1').bind(userId, to),
    db.prepare('UPDATE invites SET used_by = ?2 WHERE code = ?1').bind(code, userId),
  ];
  if (!others?.n) {
    stmts.push(
      db.prepare('UPDATE OR IGNORE cars SET garage_id = ?2 WHERE garage_id = ?1').bind(fromGarage, to),
      db.prepare('UPDATE OR IGNORE expenses SET garage_id = ?2 WHERE garage_id = ?1').bind(fromGarage, to),
      db.prepare('DELETE FROM prefs WHERE garage_id = ?1').bind(fromGarage),
    );
  }
  await db.batch(stmts);
  return { ok: true, garageId: to };
}

export async function createSession(db, userId) {
  const token = randomId(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)').bind(await sha256(token), userId, expires).run();
  return token;
}

/** Токен сессии: заголовок Authorization: Bearer (сайт на другом домене) или cookie. */
export function sessionToken(request) {
  const m = (request.headers.get('authorization') || '').match(/^Bearer ([0-9a-f]{64})$/);
  return m ? m[1] : readCookie(request, COOKIE);
}

/**
 * Разрешённые адреса приложения: свой домен и домены из ALLOWED_ORIGINS (через запятую).
 * Возвращает origin, если он разрешён, иначе ''.
 */
export function allowedOrigin(env, request, origin) {
  if (!origin) return '';
  const own = new URL(request.url).origin;
  const list = [own, ...String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)];
  return list.includes(origin) ? origin : '';
}

/** Адрес приложения для возврата после входа: только с разрешённого домена. */
export function safeReturn(env, request, ret) {
  try {
    const u = new URL(ret);
    if (!allowedOrigin(env, request, u.origin)) return '';
    return u.origin + u.pathname;
  } catch {
    return '';
  }
}

/** Пользователь по токену сессии или null. */
export async function sessionUser(db, request) {
  const token = sessionToken(request);
  if (!token) return null;
  return db
    .prepare(
      `SELECT u.id, u.email, u.name, u.picture, u.garage_id FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?1 AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')`
    )
    .bind(await sha256(token))
    .first();
}
