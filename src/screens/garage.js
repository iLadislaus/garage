import { store } from '../data/store.js';
import { carImage } from '../cars/carImage.js';
import { nextService, progress, tone, worksWithoutKm, canCheck, checkStep, everyLabel, leftLabel } from '../data/plan.js';
import { I } from '../ui/icons.js';
import { fmt, esc, relDay } from '../ui/format.js';
import { kmNum } from '../ui/kmfield.js';

const st = (i) => `style="--i:${i}"`;

function carCard(c0) {
  const c = store.withPlan(c0);
  const ns = nextService(c);
  const left = ns.atKm - c.km;
  const late = left < 0;
  const col = late ? 'var(--bad)' : 'var(--ok)';
  return `<div class="cc glass" data-car="${esc(c.id)}">
    <div class="row"><div><h2>${esc(`${c.make} ${c.model}`)}</h2><div class="lbl">${esc([c.trim, c.year].filter(Boolean).join(' · '))}</div></div>${c.plate ? `<span class="plate glass" style="margin:0">${esc(c.plate)}</span>` : ''}</div>
    ${carImage(c)}
    <div class="row">
      <button type="button" class="kmb" data-act="km" data-id="${esc(c.id)}" aria-label="Обновить пробег"><div class="lbl">Пробег · <i>обновить</i></div><b>${fmt(c.km)} км</b></button>
      <span class="pill" style="background:color-mix(in srgb,${col} 18%,transparent);color:${col}">${late ? `${ns.name} просрочено` : `${ns.name} через ${fmt(left)} км`}</span>
    </div>
    ${c.vin ? `<div class="vin" style="margin-top:10px">VIN ${esc(c.vin)}</div>` : ''}
  </div>`;
}

export function planHTML(c0) {
  const c = store.withPlan(c0);
  let g = '';
  const belts = c.plan.filter((p) => /Ремень/.test(p.name)).length;
  const noKm = worksWithoutKm(c, store.expenses()).filter((e) => store.isOwn(e.id));
  return `<div class="srcl"><div><b>${c.plan.length} работ${belts ? ` · ремней: ${belts}` : ''}</b>${esc(c.planSrc || '')}</div></div>
  ${noKm.map((e) => `<button type="button" class="nokm prs" data-exp="${esc(e.id)}"><b>ТО ${esc(relDay(e.at))} без пробега</b><span class="lbl">${esc([...(e.details.works || []), ...(e.details.checked || []).map((x) => `проверка: ${x.toLowerCase()}`)].join(', '))}</span><span class="lbl go">Указать пробег ›</span></button>`).join('')}
  <div class="tl">${c.plan
    .map((p, i) => {
      const r = progress(c, p);
      const h = p.g !== g ? ((g = p.g), `<div class="grp">${esc(p.g)}</div>`) : '';
      return `${h}<div class="it" data-plan="${i}" style="--c:${tone(r.q)}" role="button" tabindex="0" aria-expanded="false">
        <div><div class="t">${esc(p.name)}</div>
        <div class="lbl">${r.checked ? `<span class="ckd">✓ в норме на ${fmt(r.checked)} км</span> · ${r.q >= 1 ? 'пора проверить' : `проверить через ${fmt(r.left)} км`}` : `${everyLabel(p, fmt)}${r.daysLeft != null ? '<br>' : ' · '}${r.q >= 1 ? (canCheck(p) ? 'заменить или проверить' : 'пора менять') : `<span class="nw">осталось ${leftLabel(r, fmt)}</span>`}`}</div>
        <div class="bar"><i style="--i:${i % 6};width:${Math.min(100, Math.max(0, r.q * 100))}%;background:${tone(r.q)}"></i></div></div>
        <b>${Math.max(0, Math.round(r.q * 100))}%</b>
        <div class="done">${p.unit === 'км' ? `<label class="kmf donekm"><span class="lbl">На пробеге</span><input data-donekm="${i}" inputmode="numeric" enterkeyhint="done" maxlength="9" value="${fmt(c.km || 0)}" aria-label="Пробег, на котором заменили или проверили" autocomplete="off"><span class="lbl">км</span></label>` : ''}
          <div class="donebtns"><button type="button" class="mini-btn" data-act="plan-done" data-i="${i}">${p.unit === 'км' ? 'Заменено' : 'Сделано сегодня'}</button>${p.set ? `<button type="button" class="mini-btn alt" data-act="plan-done" data-i="${i}" data-set="${esc(p.set)}">Заменены оба ремня</button>` : ''}${canCheck(p) ? `<button type="button" class="mini-btn ok" data-act="plan-check" data-i="${i}"${p.set ? ` data-set="${esc(p.set)}"` : ''}>✓ Проверено, в норме</button>` : ''}</div>
          ${canCheck(p) ? `<div class="lbl donelast">«В норме» не считается заменой: напомним проверить снова через ${fmt(checkStep(p))} км.</div>` : ''}
          ${p.last ? `<div class="lbl donelast">Заменено: ${p.unit === 'км' ? `${fmt(p.last)} км` : new Date(p.last).toLocaleDateString('ru-RU')}${p.checked?.km > p.last ? ` · проверено: ${fmt(p.checked.km)} км` : ''}</div>` : p.checked?.km ? `<div class="lbl donelast">Проверено: ${fmt(p.checked.km)} км</div>` : ''}</div>
      </div>`;
    })
    .join('')}</div>`;
}

export function garage() {
  const c = store.car();
  const cars = store.cars;
  return `<div class="ttl st" ${st(0)}><h1>Гараж</h1></div>
  <div class="car-rail st" ${st(1)}>${cars.map(carCard).join('')}</div>
  ${cars.length > 1 ? `<div class="dots">${cars.map((x) => `<i class="${x.id === c.id ? 'on' : ''}"></i>`).join('')}</div>` : ''}
  <button type="button" class="btn glass addvin prs st" ${st(2)} data-act="vin"><svg viewBox="0 0 24 24" aria-hidden="true">${I.scan}</svg>Добавить машину по VIN</button>
  <div class="sec st plan-title" ${st(3)}>Регламент · ${esc(`${c.make} ${c.model}`)}</div>
  <div class="card glass st plan" ${st(3)}>${planHTML(c)}</div>`;
}

/** Поведение экрана: листание машин, отметка работ. */
export function mountGarage(s, { onCarChange, onKm }) {
  const rail = s.querySelector('.car-rail');
  const cards = [...rail.children];
  const ids = cards.map((x) => x.dataset.car);
  requestAnimationFrame(() => {
    const t = cards[ids.indexOf(store.car().id)];
    if (t) rail.scrollLeft = t.offsetLeft - 18 - (rail.clientWidth - t.clientWidth) / 2 + 18;
  });

  let tm;
  rail.addEventListener('scroll', () => {
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = 0, bd = 1e9;
    cards.forEach((c, i) => {
      const dd = c.offsetLeft + c.clientWidth / 2 - mid;
      const img = c.querySelector('.car');
      if (img) img.style.transform = `translateX(${-dd * 0.18}px)`;
      if (Math.abs(dd) < bd) { bd = Math.abs(dd); best = i; }
    });
    if (ids[best] === store.car().id) return;
    store.selectCar(ids[best]);
    s.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === best));
    onCarChange();
    clearTimeout(tm);
    tm = setTimeout(() => refreshPlan(s), 120);
  }, { passive: true });

  s.addEventListener('click', (e) => {
    const km = e.target.closest('[data-act="km"]');
    if (km) return onKm(km.dataset.id);
    const done = e.target.closest('[data-act="plan-done"], [data-act="plan-check"]');
    if (done) {
      const check = done.dataset.act === 'plan-check';
      const c = store.car();
      // «Заменены оба ремня»: отметка на все пункты из одного набора (ремни меняют вместе).
      const set = done.dataset.set;
      const hit = (p, i) => i === +done.dataset.i || (set && p.set === set);
      // Пробег можно поправить: работу сделали раньше, на меньшем пробеге.
      const inp = done.closest('.done').querySelector('[data-donekm]');
      const at = inp ? kmNum(inp.value) : c.km;
      if (inp && !(at > 0)) return inp.focus();
      // «Проверено, в норме»: замену не отмечаем, только дату и пробег проверки.
      const mark = (p) => (check ? { ...p, checked: { km: at, at: new Date().toISOString() } } : { ...p, last: p.unit === 'мес' ? new Date().toISOString() : at, ...(p.unit === 'км' ? { lastAt: new Date().toISOString() } : {}) });
      const plan = c.plan.map((p, i) => (hit(p, i) ? mark(p) : p));
      store.updateCar(c.id, { plan });
      if (at > (c.km || 0)) store.updateCar(c.id, { km: at });
      return refreshPlan(s);
    }
    if (e.target.closest('.done')) return;
    const it = e.target.closest('.tl .it');
    if (it) {
      const open = !it.classList.contains('open');
      s.querySelectorAll('.tl .it.open').forEach((x) => { x.classList.remove('open'); x.setAttribute('aria-expanded', 'false'); });
      it.classList.toggle('open', open);
      it.setAttribute('aria-expanded', String(open));
    }
  });
  s.addEventListener('input', (e) => {
    if (!e.target.dataset.donekm) return;
    const n = kmNum(e.target.value);
    e.target.value = n ? fmt(n) : '';
  });
  s.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.donekm) { e.preventDefault(); e.target.blur(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.tl .it')) { e.preventDefault(); e.target.click(); }
  });
}

function refreshPlan(s) {
  const c = store.car();
  const tl = s.querySelector('.plan');
  if (tl) tl.innerHTML = planHTML(c);
  const t = s.querySelector('.plan-title');
  if (t) t.textContent = `Регламент · ${c.make} ${c.model}`;
}
