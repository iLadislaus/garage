import { store } from '../data/store.js';
import { CATEGORIES } from '../data/categories.js';
import { CATALOG, badge } from '../data/stations.js';
import { ic, I } from '../ui/icons.js';
import { fmt, esc } from '../ui/format.js';
import { sync, API, APP_URL } from '../data/sync.js';
import { aurumCardHTML } from '../sheets/aurum.js';

const st = (i) => `style="--i:${i}"`;
const THEMES = ['auto', 'light', 'dark'];
const NOTIFY = [
  ['push', 'Push на iPhone', 'bell', '#ff3b30'],
  ['service', 'Напоминания о ТО', 'tool', '#0a84ff'],
  ['early', 'За 500 км до срока', 'gauge', '#ff9f0a'],
  ['tires', 'Сезонная переобувка', 'tire', '#5e5ce6'],
  ['insurance', 'Страховка за 30 дней', 'shield', '#30d158'],
];

const notify = () => ({ push: true, service: true, early: true, tires: true, insurance: true, ...store.prefs.notify });

export function me() {
  const cars = store.cars;
  const n = notify();
  const acc = sync.account;
  const name = acc?.name || store.prefs.name || 'Ладислаус';
  const ti = THEMES.indexOf(store.prefs.theme);
  return `<div class="ttl st" ${st(0)}><h1>Я</h1></div>
  <div class="card glass st prof" ${st(1)}><div class="ava">${acc?.picture ? `<img src="${esc(acc.picture)}" alt="" referrerpolicy="no-referrer">` : esc(name[0])}</div><div><b style="font-size:20px;letter-spacing:-.02em">${esc(name)}</b><div class="lbl">${cars.length} авто · ${fmt(cars.reduce((a, c) => a + c.km, 0))} км на учёте</div></div></div>
  ${inviteHTML()}
  <div class="sec st" ${st(2)}>Аккаунт и общий гараж</div>
  <div class="card glass st sync-card" ${st(2)}>${syncHTML()}</div>
  ${sync.account ? `<div class="sec st" ${st(2)}>Aurum</div><div class="card glass st aurum-card" ${st(2)}>${aurumCardHTML()}</div>` : ''}
  <div class="sec st" ${st(2)}>Уведомления</div>
  <div class="card glass st" ${st(2)}>${NOTIFY.map(([k, t, icon, col]) => `<div class="set"><span class="k">${ic(icon, col)}${t}</span><button type="button" class="tg${n[k] ? ' on' : ''}" data-tg="${k}" role="switch" aria-checked="${!!n[k]}" aria-label="${t}"></button></div>`).join('')}
    <div class="lbl" style="padding-top:8px">Push на iPhone заработают, когда приложение будет на экране «Домой» (iOS 16.4+). Подключим следующим шагом.</div></div>
  <div class="sec st" ${st(3)}>Приложение</div>
  <div class="card glass st" ${st(3)}>
    <div class="set"><span class="k">${ic('gauge', '#5e5ce6')}Оформление</span></div>
    <div class="mini" role="radiogroup" aria-label="Оформление" style="margin-bottom:8px"><i class="lz" style="transform:translateX(${ti * 100}%)"></i>${['Авто', 'Светлая', 'Тёмная'].map((t, i) => `<button type="button" role="radio" aria-checked="${i === ti}" data-th="${i}">${t}</button>`).join('')}</div>
    <div class="set prs" data-act="azs" role="button" tabindex="0"><span class="k">${ic('fuel', '#ff9f0a')}Мои АЗС</span><span class="chev">${store.prefs.myStations.length} ›</span></div>
    <div class="set"><span class="k">${ic('gauge', '#8e8e93')}Единицы</span><span class="chev">км</span></div>
    <div class="set"><span class="k">${ic('uah', '#34c759')}Валюта</span><span class="chev">₴ UAH</span></div>
    <div class="set prs" data-act="csv" role="button" tabindex="0"><span class="k">${ic('doc', '#0a84ff')}Экспорт трат в CSV</span><span class="chev">›</span></div>
  </div>`;
}

/* ---------- аккаунт и синхронизация ---------- */
const SYNC_TEXT = {
  off: ['Только на этом телефоне', 'Войдите через Google, чтобы хранить траты в базе и вести гараж вдвоём.', 'var(--mut)'],
  ok: ['Синхронизировано', '', 'var(--ok)'],
  offline: ['Нет сети', 'Изменения сохранены на телефоне и уйдут, когда появится интернет.', 'var(--warn)'],
  error: ['Сервер не ответил', 'Изменения сохранены на телефоне, попробуем ещё раз.', 'var(--warn)'],
  unauthorized: ['Вход истёк', 'Войдите снова, изменения на телефоне не пропадут.', 'var(--bad)'],
  not_configured: ['Сервер не настроен', 'В Cloudflare не подключена база или вход через Google.', 'var(--bad)'],
};

const G_LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#ea4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285f4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#fbbc05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34a853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

/** Ссылка на вход через Google (код приглашения, если есть, передаём серверу). */
export const loginUrl = (invite = pendingInvite()) => `${API}/api/auth/start?return=${encodeURIComponent(APP_URL)}${invite ? `&invite=${invite}` : ''}`;
const googleBtn = (text) => `<a class="btn gbtn prs" href="${loginUrl()}">${G_LOGO}${text}</a>`;

export function pendingInvite() {
  try { return localStorage.getItem('garage:invite') || ''; } catch { return ''; }
}

function inviteHTML() {
  if (!pendingInvite()) return '';
  return `<div class="card glass st invite-card" ${st(1)}><div class="set"><span class="k">${ic('people', '#30d158')}<span><b style="font-weight:600">Вас пригласили в общий гараж</b><span class="lbl" style="display:block">Машины и траты станут общими. Ваши записи с этого телефона переедут туда же.</span></span></span></div>
    ${sync.account ? '<button type="button" class="btn prs wide-btn" data-act="join">Присоединиться</button>' : googleBtn('Войти и присоединиться')}
    <button type="button" class="link" data-act="invite-no" style="display:block;margin:10px auto 2px">Не сейчас</button></div>`;
}

export function syncHTML() {
  const acc = sync.account;
  const [t, sub, col] = SYNC_TEXT[sync.status] || SYNC_TEXT.off;
  const last = sync.lastSync ? new Date(sync.lastSync) : null;
  const when = last ? `последний раз ${last.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
  const pend = sync.pending ? `ждут отправки: ${sync.pending}` : '';
  const head = `<div class="set"><span class="k">${ic('cloud', '#0a84ff')}<span><b style="font-weight:600">${t}</b><span class="lbl" style="display:block">${[sub, acc ? when : '', pend].filter(Boolean).join(' · ')}</span></span></span><i class="sdot" style="background:${col}"></i></div>`;
  if (!acc) return `${head}<div class="set" style="display:block">${googleBtn('Войти через Google')}</div>`;
  if (sync.status === 'unauthorized') return `${head}<div class="set" style="display:block">${googleBtn('Войти снова')}</div>`;
  const people = sync.members.length ? sync.members : [acc];
  return `${head}
    <div class="set"><span class="k">${ic('people', '#30d158')}<span><b style="font-weight:600">В гараже ${people.length === 1 ? 'только вы' : `${people.length} чел.`}</b><span class="lbl" style="display:block">${people.map((m) => esc(m.name || m.email)).join(', ')}</span></span></span></div>
    <div class="set"><button type="button" class="link" data-act="invite">Пригласить в гараж</button><button type="button" class="link" data-act="sync-now">Обновить</button></div>
    <div class="set"><span class="lbl">${esc(acc.email)}</span><button type="button" class="link" data-act="logout" style="color:var(--bad)">Выйти</button></div>`;
}

/* ---------- каталог АЗС ---------- */
let country = 'Мои', q = '';

function azsHTML() {
  const my = new Set(store.prefs.myStations);
  const own = store.prefs.ownStations || [];
  const total = Object.values(CATALOG).reduce((a, v) => a + v.split(',').length, 0);
  const tabs = ['Мои', 'Все', ...Object.keys(CATALOG)];
  return `<div class="row" style="margin:4px 4px 0"><b style="font-size:30px;letter-spacing:-.035em">АЗС</b><button type="button" class="btn glass circ prs" data-act="close-azs" aria-label="Готово"><svg viewBox="0 0 24 24">${I.check}</svg></button></div>
  <div class="lbl" style="margin:2px 4px 0">${total} сетей в ${Object.keys(CATALOG).length} странах. Отмеченные появятся в «Новой трате».</div>
  <label class="vinbox"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input id="azq" value="${esc(q)}" placeholder="Поиск: OKKO, Aral, Orlen…" autocomplete="off" spellcheck="false" aria-label="Поиск АЗС"></label>
  <div class="cats" id="azc">${tabs.map((c) => `<button type="button" data-azc="${esc(c)}" class="${c === country ? 'on' : ''}">${esc(c)}${c === 'Мои' ? ` · <span class="mycnt">${my.size}</span>` : ''}</button>`).join('')}</div>
  <div id="azl">${listHTML(my, own)}</div>
  <div class="glass azg" style="padding:12px 14px;margin-top:10px"><b style="font-size:15px">Нет в списке?</b><div class="lbl">Добавьте свою АЗС: название сохранится только у вас.</div><div class="azadd"><input id="azown" placeholder="Название АЗС" aria-label="Своя АЗС" autocomplete="off"><button type="button" class="btn prs" data-act="az-own">Добавить</button></div></div>`;
}

function listHTML(my, own) {
  const groups = country === 'Мои'
    ? [['Выбранные', [...my]]]
    : [...Object.entries(CATALOG).map(([c, v]) => [c, v.split(',')]), ...(own.length ? [['Мои добавленные', own]] : [])];
  let html = '';
  for (const [c, all] of groups) {
    if (country !== 'Все' && country !== 'Мои' && country !== c) continue;
    const list = all.filter((n) => n && (!q || n.toLowerCase().includes(q)));
    if (!list.length) continue;
    html += `<h5>${esc(c)} · ${list.length}</h5><div class="glass azg">${list.map((n) => {
      const b = badge(n), on = my.has(n);
      return `<div class="azr${on ? ' on' : ''}" data-az="${esc(n)}" role="checkbox" aria-checked="${on}" tabindex="0"><span class="stb" style="background:${b.bg};color:${b.fg}">${esc(b.abbr)}</span><div><b>${esc(n)}</b></div><span class="ck2">${on ? '✓' : '+'}</span></div>`;
    }).join('')}</div>`;
  }
  return html || '<div class="lbl" style="text-align:center;padding:30px 0">Ничего не нашли. Добавьте свою АЗС ниже.</div>';
}

/* ---------- CSV ---------- */
function exportCsv() {
  const cars = Object.fromEntries(store.cars.map((c) => [c.id, `${c.make} ${c.model}`]));
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Дата', 'Машина', 'Категория', 'Сумма, ₴', 'Описание'].map(q).join(';')];
  for (const e of [...store.expenses()].sort((a, b) => b.at.localeCompare(a.at))) {
    rows.push([e.at.slice(0, 10), cars[e.carId] || '', CATEGORIES[e.cat]?.name || e.cat, e.amount, e.note].map(q).join(';'));
  }
  const blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `garage-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 1000);
  return rows.length - 1;
}

/** Поведение экрана «Я». */
export function mountMe(s, { app, applyTheme, island, rerender, syncNow, invite, join, dropInvite, logout }) {
  const az = app.querySelector('.azs');

  const renderList = () => {
    az.querySelector('#azl').innerHTML = listHTML(new Set(store.prefs.myStations), store.prefs.ownStations || []);
  };
  const openAzs = () => {
    az.innerHTML = azsHTML();
    az.classList.add('on');
    az.setAttribute('aria-hidden', 'false');
  };
  const closeAzs = () => {
    az.classList.remove('on');
    az.setAttribute('aria-hidden', 'true');
    rerender();
  };
  const toggleStation = (n) => {
    const my = store.prefs.myStations;
    store.savePrefs({ myStations: my.includes(n) ? my.filter((x) => x !== n) : [...my, n] });
    const on = store.prefs.myStations.includes(n);
    az.querySelectorAll(`.azr[data-az="${CSS.escape(n)}"]`).forEach((r) => {
      r.classList.toggle('on', on);
      r.setAttribute('aria-checked', String(on));
      r.querySelector('.ck2').textContent = on ? '✓' : '+';
    });
    const mc = az.querySelector('.mycnt');
    if (mc) mc.textContent = store.prefs.myStations.length;
  };

  s.addEventListener('click', (e) => {
    const tg = e.target.closest('[data-tg]');
    if (tg) {
      const k = tg.dataset.tg, n = notify();
      n[k] = !n[k];
      store.savePrefs({ notify: n });
      tg.classList.toggle('on', n[k]);
      tg.setAttribute('aria-checked', String(n[k]));
      return;
    }
    const th = e.target.closest('[data-th]');
    if (th) {
      const i = +th.dataset.th;
      store.savePrefs({ theme: THEMES[i] });
      s.querySelector('.mini .lz').style.transform = `translateX(${i * 100}%)`;
      s.querySelectorAll('[data-th]').forEach((b) => b.setAttribute('aria-checked', String(b === th)));
      applyTheme();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'azs') openAzs();
    if (act === 'invite') invite();
    if (act === 'join') join();
    if (act === 'invite-no') dropInvite();
    if (act === 'logout') logout();
    if (act === 'sync-now') syncNow();
    if (act === 'csv') {
      const n = exportCsv();
      island('Экспорт в CSV', `${n} трат сохранено в файл`, true);
    }
  });
  s.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act]')) { e.preventDefault(); e.target.click(); }
  });

  if (az.dataset.bound) return;
  az.dataset.bound = '1';
  az.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-az],[data-azc]');
    if (!t) return;
    if (t.dataset.act === 'close-azs') return closeAzs();
    if (t.dataset.act === 'az-own') {
      const i = az.querySelector('#azown'), n = i.value.trim();
      if (!n) return i.focus();
      const own = store.prefs.ownStations || [];
      store.savePrefs({ ownStations: own.includes(n) ? own : [...own, n], myStations: store.prefs.myStations.includes(n) ? store.prefs.myStations : [...store.prefs.myStations, n] });
      country = 'Мои';
      return openAzs();
    }
    if (t.dataset.az) return toggleStation(t.dataset.az);
    if (t.dataset.azc) {
      country = t.dataset.azc;
      az.querySelectorAll('[data-azc]').forEach((b) => b.classList.toggle('on', b === t));
      renderList();
    }
  });
  az.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.azr')) { e.preventDefault(); toggleStation(e.target.dataset.az); }
    if (e.key === 'Enter' && e.target.id === 'azown') az.querySelector('[data-act="az-own"]').click();
    if (e.key === 'Escape') closeAzs();
  });
  az.addEventListener('input', (e) => {
    if (e.target.id !== 'azq') return;
    q = e.target.value.trim().toLowerCase();
    renderList();
  });
}
