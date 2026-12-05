// Aurum (личные финансы): подключение кодом, плашка «найдены заправки» и лист подтверждения.
// Сами операции видит только сервер; сюда приходят уже посчитанные заправки этого месяца.
import { store } from '../data/store.js';
import { api, sync } from '../data/sync.js';
import { badge, FUELS } from '../data/stations.js';
import { ic } from '../ui/icons.js';
import { uah, esc } from '../ui/format.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { kmFieldHTML, onKmInput } from '../ui/kmfield.js';

/** Что знаем о связи: null — ещё не спрашивали. */
export const aurum = { state: null, busy: false, err: '' };

const when = (iso) => new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '');
const day = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
const dec = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/ | /g, ' ');
const items = () => (aurum.state?.items || []);
const ready = () => items().filter((x) => x.status !== 'wait');

export async function loadAurum() {
  if (!sync.account) { aurum.state = null; return; }
  try {
    aurum.state = await api('GET', '/aurum');
    aurum.err = '';
  } catch {
    aurum.err = 'Aurum сейчас не отвечает';
  }
}

/* ---------- карточка на экране «Я» ---------- */
export function aurumCardHTML() {
  const s = aurum.state;
  if (!sync.account) return '';
  const head = (t, sub, col) => `<div class="set"><span class="k">${ic('uah', '#d4a23c')}<span><b style="font-weight:600">${t}</b><span class="lbl" style="display:block">${sub}</span></span></span>${col ? `<i class="sdot" style="background:${col}"></i>` : ''}</div>`;
  if (s?.linked) {
    const n = ready().length;
    return `${head('Aurum подключён', `${esc(s.category || 'категория')} · с ${day(s.linkedAt)}${n ? ` · новых заправок: ${n}` : ''}`, 'var(--ok)')}
      <div class="set">${n ? '<button type="button" class="link" data-act="aurum-open">Посмотреть заправки</button>' : '<span class="lbl">Новых заправок нет</span>'}<button type="button" class="link" data-act="aurum-unlink" style="color:var(--bad)">Отключить</button></div>`;
  }
  const gone = s?.revoked ? '<div class="lbl" style="color:var(--warn);padding:4px 0">Aurum отключил доступ. Подключите заново, если нужно.</div>' : '';
  return `${head('Заправки из Aurum', 'Garage сам найдёт заправки в операциях этого месяца, а вы подтвердите каждую.', '')}${gone}
    <div class="lbl" style="padding:6px 0 0">В Aurum: «Ещё» → «Подключённые приложения» → «Подключить Garage». Введите код сюда.</div>
    <label class="vinbox aurum-code"><input id="aurumCode" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX" aria-label="Код из Aurum"></label>
    ${aurum.err ? `<div class="lbl" style="color:var(--bad)">${esc(aurum.err)}</div>` : ''}
    <button type="button" class="btn prs wide-btn" data-act="aurum-link"${aurum.busy ? ' disabled' : ''}>${aurum.busy ? 'Подключаю…' : 'Подключить'}</button>`;
}

const ERR = { bad_code: 'Код не подошёл или истёк. Получите новый в Aurum', not_configured: 'Сервер ещё не настроен для Aurum', aurum: 'Aurum не ответил, попробуйте ещё раз' };

export async function linkAurum(code) {
  aurum.busy = true; aurum.err = '';
  try {
    const r = await api('POST', '/aurum/link', { code });
    if (!r.ok) aurum.err = ERR[r.error] || ERR.aurum;
    else await loadAurum();
  } catch (e) {
    aurum.err = ERR[e.error] || ERR.aurum;
  }
  aurum.busy = false;
  return !aurum.err;
}

export async function unlinkAurum() {
  await api('DELETE', '/aurum');
  aurum.state = { linked: false };
}

/* ---------- плашка на «Общем» ---------- */
export function aurumBannerHTML() {
  const n = ready().length;
  if (!aurum.state?.linked || !n) return '';
  const sum = ready().filter((x) => x.kind === 'new').reduce((a, x) => a + x.amount, 0);
  const word = n === 1 ? 'заправка' : n < 5 ? 'заправки' : 'заправок';
  return `<div class="card glass st aurum-banner prs" data-act="aurum-open" role="button" tabindex="0" style="--i:2"><div class="it">${ic('fuel', '#ff9f0a')}<div><div class="t">Aurum: ${n} ${word}</div><div class="lbl">${sum ? `на ${uah(sum)} · ` : ''}проверьте и добавьте</div></div><div class="amt chev">›</div></div></div>`;
}

/* ---------- лист подтверждения ---------- */
function lastFill(carId) {
  return store.expenses().filter((e) => e.carId === carId && e.cat === 'fuel' && e.details?.liters && e.amount).sort((a, b) => b.at.localeCompare(a.at))[0];
}
function guess(carId, amount) {
  const last = lastFill(carId);
  const price = last ? last.amount / last.details.liters : 58;
  const fuel = Math.max(0, FUELS.indexOf(last?.details?.fuel));
  return { fuel: fuel < 0 ? 1 : fuel, liters: Math.max(1, Math.min(200, Math.round(amount / price))) };
}

const carKm = (id) => store.cars.find((c) => c.id === id)?.km || 0;

const NOTE = {
  wait: 'Ждём возврат от АЗС: обычно он приходит через пару минут.',
  small: 'Сумма очень маленькая, проверьте, была ли заправка.',
  norefund: 'Возврата не было, записана вся сумма списания.',
};

export function initAurumSheet(app, { onChange, island }) {
  const el = app.querySelector('.asheet');
  const form = new Map(); // id → { carId, fuel, liters }

  const formFor = (x) => {
    if (!form.has(x.id)) {
      const carId = store.car().id;
      form.set(x.id, { carId, km: carKm(carId), ...guess(carId, x.amount) });
    }
    return form.get(x.id);
  };

  function cardHTML(x) {
    const b = badge(x.station), f = formFor(x);
    const cars = store.cars.length > 1 ? `<div class="chips">${store.cars.map((c) => `<button type="button" data-car="${esc(c.id)}" class="${c.id === f.carId ? 'on' : ''}" aria-pressed="${c.id === f.carId}">${esc(`${c.make} ${c.model}`)}</button>`).join('')}</div>` : '';
    const how = x.refunds.length ? `списано ${dec(x.charge)}, вернули ${dec(x.refunded)}` : `списано ${dec(x.charge)}`;
    let note = NOTE[x.status] || '';
    let body = '';
    let btns = '';
    if (x.kind === 'match') {
      note = `Похоже, уже записана вручную: ${uah(x.expense.amount)}${x.expense.note ? ` · ${esc(x.expense.note)}` : ''}.`;
      btns = `<button type="button" class="btn prs" data-do="link">Да, это она</button><button type="button" class="link" data-do="add">Нет, добавить</button>`;
    } else if (x.kind === 'fix') {
      note = `Записано ${uah(x.expense.amount)}, а по банку теперь ${uah(x.amount)}.`;
      btns = `<button type="button" class="btn prs" data-do="fix">Исправить сумму</button><button type="button" class="link" data-do="no">Оставить</button>`;
    } else if (x.status !== 'wait') {
      body = `${cars}<div class="chips">${FUELS.map((t, i) => `<button type="button" data-fuel="${i}" class="${i === f.fuel ? 'on' : ''}" aria-pressed="${i === f.fuel}">${t}</button>`).join('')}</div>
        <div class="rowl"><span class="lbl">Литров, примерно</span><div class="stp"><button type="button" data-lt="-1" aria-label="Меньше">−</button><b class="lit">${f.liters} л</b><button type="button" data-lt="1" aria-label="Больше">+</button></div></div>
        ${kmFieldHTML(f.km, carKm(f.carId), esc(x.id))}`;
      btns = `<button type="button" class="btn prs" data-do="add"${f.km ? '' : ' disabled'}>Добавить</button><button type="button" class="link" data-do="no" style="color:var(--bad)">Не моё</button>`;
    }
    return `<div class="acard" data-id="${esc(x.id)}">
      <div class="ahd"><span class="stb" style="background:${b.bg};color:${b.fg}">${esc(b.abbr)}</span><b>${esc(x.station)}</b><span class="aamt">${uah(x.amount)}</span></div>
      <div class="lbl">${esc(when(x.at))} · ${esc(x.account)} · ${how}</div>
      ${note ? `<div class="lbl anote${x.status === 'small' || x.status === 'norefund' ? ' warn' : ''}">${note}</div>` : ''}
      ${body}${btns ? `<div class="abtn">${btns}</div>` : ''}</div>`;
  }

  function render() {
    const list = items();
    el.innerHTML = `<div class="grab"></div>
      <div class="ehd">${ic('fuel', '#ff9f0a')}<div><b id="aurttl">Заправки из Aurum</b><span class="lbl">${esc(aurum.state?.category || '')} · ${new Date().toLocaleDateString('ru-RU', { month: 'long' })}</span></div></div>
      ${list.length ? list.map(cardHTML).join('') : '<div class="empty"><b>Всё записано</b><span class="lbl">Новых заправок в этом месяце нет</span></div>'}
      <button type="button" class="link ecancel" data-act="close">Готово</button>`;
  }

  function open() {
    render();
    openSheet(el);
  }

  const drop = (id) => {
    aurum.state.items = items().filter((x) => x.id !== id);
    form.delete(id);
    const c = el.querySelector(`.acard[data-id="${CSS.escape(id)}"]`);
    if (c) {
      c.classList.add('gone');
      setTimeout(() => { render(); if (!items().length) closeSheet(el); }, 260);
    }
    onChange();
  };

  function act(x, what) {
    const f = formFor(x);
    const aur = { charge: x.id, refunds: x.refunds, exact: x.exact, account: x.account };
    if (what === 'add') {
      if (!f.km) return;
      const fuel = FUELS[f.fuel];
      const added = store.addExpense({ id: `aurum-${x.id}`, carId: f.carId, cat: 'fuel', amount: x.amount, at: x.at, note: `${x.station} · ≈${f.liters} л ${fuel}`, details: { station: x.station, fuel, liters: f.liters, approx: true, km: f.km, aurum: aur } });
      store.noteKm(added);
      // Следующие заправки в списке получают уже новый пробег.
      for (const [k, g] of form) if (k !== x.id && g.carId === f.carId && g.km < f.km) g.km = f.km;
      island(esc(x.station), `−${uah(x.amount)} записано`, true);
    } else if (what === 'link') {
      const e = store.expenses().find((y) => y.id === x.expense.id);
      if (e) store.updateExpense(e.id, { amount: x.amount, details: { ...e.details, aurum: aur } }); // сумма по банку точнее
    } else if (what === 'fix') {
      const e = store.expenses().find((y) => y.id === x.expense.id);
      if (e) store.updateExpense(e.id, { amount: x.amount, details: { ...e.details, aurum: aur } });
    } else if (what === 'no') {
      api('POST', '/aurum/dismiss', { id: x.id }).catch(() => {});
    }
    drop(x.id);
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]')) return closeSheet(el);
    const card = e.target.closest('.acard');
    const b = e.target.closest('button');
    if (!card || !b) return;
    const x = items().find((y) => y.id === card.dataset.id);
    if (!x) return;
    const f = formFor(x), d = b.dataset;
    if (d.do) return act(x, d.do);
    if (d.car) { Object.assign(f, { carId: d.car, km: carKm(d.car), ...guess(d.car, x.amount) }); return render(); }
    if (d.fuel) { f.fuel = +d.fuel; card.querySelectorAll('[data-fuel]').forEach((y) => { y.classList.toggle('on', y === b); y.setAttribute('aria-pressed', y === b); }); return; }
    if (d.lt) { f.liters = Math.max(1, Math.min(200, f.liters + +d.lt)); card.querySelector('.lit').textContent = `${f.liters} л`; }
  });
  el.addEventListener('input', (e) => {
    const inp = e.target;
    if (!inp.dataset.km) return;
    const card = inp.closest('.acard');
    const f = form.get(card?.dataset.id);
    if (!f) return;
    f.km = onKmInput(inp, card, carKm(f.carId));
    const add = card.querySelector('[data-do="add"]');
    if (add) add.disabled = !f.km;
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.km) { e.preventDefault(); e.target.blur(); }
  });
  el.addEventListener('submit', (e) => e.preventDefault());
  el.setAttribute('aria-hidden', 'true');
  return { open };
}

