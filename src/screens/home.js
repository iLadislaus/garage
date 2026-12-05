import { store } from '../data/store.js';
import { CATEGORIES } from '../data/categories.js';
import { carImage } from '../cars/carImage.js';
import { nextService, progress, tone, leftShort } from '../data/plan.js';
import { ic } from '../ui/icons.js';
import { fmt, uah, relDay, esc } from '../ui/format.js';
import { spark } from '../ui/roll.js';
import { aurumBannerHTML } from '../sheets/aurum.js';

const st = (i) => `style="--i:${i}"`;
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

export function home() {
  const c = store.withPlan();
  const monthly = store.monthly(6).map((b) => b.sum);
  const ns = nextService(c);
  const left = ns.atKm - c.km;
  const late = left < 0;
  const q = Math.min(1, Math.max(0, 1 - left / ns.intervalKm));
  const C = 2 * Math.PI * 44;
  const thisMonth = monthly.at(-1);

  const nearest = c.plan
    .map((p) => ({ ...p, ...progress(c, p) }))
    .sort((a, b) => b.q - a.q)
    .slice(0, 3);

  return `<div class="ttl st" ${st(0)}><h1>Общее</h1></div>
  <div class="hero st" ${st(1)}>
    <div class="nm">${esc([`${c.make} ${c.model}`, c.trim, c.year].filter(Boolean).join(' · '))}</div>
    ${carImage(c, 'drive')}
    ${c.km ? `<div class="odo"><span data-roll="${c.km}"></span><small>км</small></div>` : `<button type="button" class="btn glass prs setkm" data-act="km" data-id="${esc(c.id)}">Указать пробег</button>`}
    ${c.plate ? `<br><span class="plate glass">${esc(c.plate)}</span>` : ''}
  </div>
  <div class="wg">
    <div class="card glass st tocard${late ? ' late' : ''}" ${st(2)}><span class="lbl">${late ? esc(ns.name) : `До ${esc(ns.name)}`}</span>
      <div class="ringw"><svg viewBox="0 0 104 104" aria-hidden="true">
        <defs><linearGradient id="ringg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="var(--ok)"/><stop offset="1" stop-color="#2fd2c4"/></linearGradient></defs>
        <circle cx="52" cy="52" r="44" fill="none" stroke="var(--fill)" stroke-width="10"/>
        <circle class="arc" cx="52" cy="52" r="44" fill="none" stroke="${late ? 'var(--bad)' : 'url(#ringg)'}" stroke-width="10" stroke-linecap="round" transform="rotate(-90 52 52)" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - q)}"/></svg>
        <div class="rc">${ringNum(Math.abs(left), late)}</div></div>
      ${late ? '<span class="tolate">Просрочено</span>' : `<span class="lbl" style="text-align:center">≈ ${fmt(Math.round(left / (c.kmPerDay || 40)))} ${days(Math.round(left / (c.kmPerDay || 40)))}</span>`}
    </div>
    <div class="card glass st" ${st(3)}><span class="lbl">Траты за ${MONTHS[new Date().getMonth()]}</span>
      <div style="align-self:center"><div class="big"><span data-roll="${thisMonth}" class="month-total"></span> ₴</div><div class="lbl month-avg" style="margin-top:6px">${avgLabel(monthly)}</div></div>
      <svg viewBox="0 0 120 36" style="width:100%;height:36px;overflow:visible" aria-hidden="true"><path class="drawn" d="${spark(monthly, 120, 34)}" fill="none" stroke="var(--ac)" stroke-width="2.6" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/></svg>
    </div>
  </div>
  <div class="aurum-slot">${aurumBannerHTML()}</div>
  <div class="sec st" ${st(4)}>Ближайшее</div>
  <div class="card glass st" ${st(4)}>${nearest
    .map((p, i) => `<div class="it">${ic(i === 0 ? 'tool' : i === 1 ? 'gauge' : 'cal', tone(p.q))}
      <div><div class="t">${esc(p.name)}</div><div class="bar"><i style="--i:${i};width:${Math.min(100, p.q * 100)}%;background:${tone(p.q)}"></i></div></div>
      <div class="amt" style="color:${p.q >= 1 ? 'var(--bad)' : 'inherit'}">${p.q >= 1 ? 'пора' : leftShort(p, fmt)}</div></div>`)
    .join('')}</div>
  <div class="sec st" ${st(5)}>Последние траты</div>
  <div class="card glass st recent" ${st(5)}>${recentHTML(c)}</div>`;
}

/** Число в кольце: до 10 тыс. целиком, больше — в тысячах, чтобы помещалось. */
function ringNum(n, late) {
  const big = n >= 10000;
  const v = big ? (n >= 100000 ? String(Math.round(n / 1000)) : (Math.round(n / 100) / 10).toString().replace('.', ',')) : fmt(n);
  return `<b class="${v.length > 4 ? 'sm' : ''}">${late ? '+' : ''}${v}</b><div class="lbl">${big ? 'тыс. км' : 'км'}</div>`;
}
const days = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'дня' : 'дней');

/** Средние траты в месяц: считаем с первого месяца, где были траты, а не с пустых. */
export function avgLabel(sums = store.monthly(6).map((b) => b.sum)) {
  const first = sums.findIndex((x) => x > 0);
  const avg = first < 0 ? 0 : sums.slice(first).reduce((a, b) => a + b, 0) / (sums.length - first);
  return `≈ ${uah(Math.round(avg / 100) * 100)} в месяц`;
}

export function recentHTML(c = store.car()) {
  const recent = store
    .expenses()
    .filter((e) => e.carId === c.id)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4);
  if (!recent.length) return '<div class="empty"><b>Трат пока нет</b><span class="lbl">Нажмите «+», чтобы записать первую</span></div>';
  return recent
    .map((e) => {
      const k = CATEGORIES[e.cat];
      // Свои траты можно открыть и удалить (демо-историю нельзя).
      const mine = store.isOwn(e.id);
      return `<div class="it${mine ? ' exp prs' : ''}"${mine ? ` data-exp="${esc(e.id)}" role="button" tabindex="0" aria-label="${esc(`${k.name}, ${uah(e.amount)}`)}"` : ''}>${ic(k.icon, k.color)}<div><div class="t">${k.name}</div>${e.note ? `<div class="lbl">${esc(e.note)}</div>` : ''}</div><div class="amt">−${uah(e.amount)}<div class="lbl">${relDay(e.at)}</div></div></div>`;
    })
    .join('');
}
