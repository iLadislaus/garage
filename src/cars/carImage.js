// Картинка машины по марке/модели/цвету.
// Порядок: 1) IMAGIN.studio, если задан ключ VITE_IMAGIN_CUSTOMER;
//          2) своя картинка машины (car.image, например /cars/sonata-grey.png);
//          3) нарисованный силуэт в цвет кузова.
import { esc } from '../ui/format.js';

const IMAGIN_KEY = import.meta.env.VITE_IMAGIN_CUSTOMER || '';

/** URL вида сбоку на прозрачном фоне. Документация: docs.imagin.studio */
export function imaginUrl(car, { angle = 21, width = 800 } = {}) {
  if (!IMAGIN_KEY || !car.make) return '';
  const p = new URLSearchParams({
    customer: IMAGIN_KEY,
    make: car.make,
    modelFamily: car.model || '',
    modelYear: String(car.year || ''),
    angle: String(angle),
    width: String(width),
    zoomType: 'fullscreen',
  });
  if (car.paint) p.set('paintDescription', car.paint);
  return `https://cdn.imagin.studio/getImage?${p}`;
}

export function carImage(car, cls = '') {
  const alt = esc(`${car.make} ${car.model}`);
  // Свои картинки лежат в public/cars; путь считаем от адреса сайта (на GitHub Pages это /garage/).
  if (car.image && !/^(https?:|data:)/.test(car.image)) car = { ...car, image: import.meta.env.BASE_URL + car.image.replace(/^\//, '') };
  const src = imaginUrl(car) || car.image;
  if (src) {
    // Если IMAGIN не ответил, показываем свою картинку, а без неё прячем.
    const fb = car.image && src !== car.image ? `this.onerror=null;this.src='${car.image}'` : 'this.hidden=true';
    // imgFilter: перекраска своей картинки под цвет машины (CSS filter).
    const st = car.imgFilter && src === car.image ? ` style="filter:${esc(car.imgFilter)}"` : '';
    return `<img class="car ${cls}" src="${esc(src)}" alt="${alt}" draggable="false" decoding="async"${st} onerror="${esc(fb)}">`;
  }
  return carSvg(car.color || '#8e9299', cls);
}

let gid = 0;
export function carSvg(body, cls = '') {
  const g = 'cs' + ++gid;
  return `<svg class="car ${cls}" viewBox="0 0 330 118" aria-hidden="true"><defs>
  <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <linearGradient id="${g}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb4d6"/><stop offset=".5" stop-color="#1b2433"/><stop offset="1" stop-color="#0b0f17"/></linearGradient>
  <radialGradient id="${g}r"><stop offset="0" stop-color="#f4f6fa"/><stop offset=".7" stop-color="#9aa2ae"/><stop offset="1" stop-color="#5d646f"/></radialGradient>
  <radialGradient id="${g}s" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="165" cy="104" rx="160" ry="10" fill="url(#${g}s)"/>
  <path d="M22 82C19 70 25 63 40 61L98 54C118 34 144 24 176 23L220 23C244 24 262 36 281 52L306 58C318 61 322 68 321 79L320 87C320 91 317 93 313 93L28 93C24 93 22 90 22 86Z" fill="${esc(body)}"/>
  <path d="M22 82C19 70 25 63 40 61L98 54C118 34 144 24 176 23L220 23C244 24 262 36 281 52L306 58C318 61 322 68 321 79L320 87C320 91 317 93 313 93L28 93C24 93 22 90 22 86Z" fill="url(#${g}b)"/>
  <path d="M111 54C126 39 146 30 172 29L186 29L186 54Z" fill="url(#${g}w)"/><path d="M194 29L218 29C238 30 252 40 266 54L194 54Z" fill="url(#${g}w)"/>
  <path d="M40 64L300 60" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" fill="none"/>
  <path d="M302 62L317 66L316 72L300 70Z" fill="#fffbe6"/><path d="M24 66L36 64L36 71L23 73Z" fill="#ff453a"/>
  <path d="M50 93a30 30 0 0 1 58 0M226 93a30 30 0 0 1 58 0" fill="#0b0c0f"/>
  ${[79, 255].map((x) => `<g class="wheel"><circle cx="${x}" cy="92" r="22" fill="#121317"/><circle cx="${x}" cy="92" r="15" fill="url(#${g}r)"/>${[0, 72, 144, 216, 288].map((a) => `<rect x="${x - 1.8}" y="78" width="3.6" height="13" rx="1.8" fill="#4a515c" transform="rotate(${a} ${x} 92)"/>`).join('')}<circle cx="${x}" cy="92" r="4" fill="#2b3038"/></g>`).join('')}
 </svg>`;
}
