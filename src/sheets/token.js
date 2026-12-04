// Лист «Код доступа» к облаку.
import { sync } from '../data/sync.js';
import { openSheet, closeSheet } from '../ui/sheet.js';

export function initToken(app, onSaved) {
  const el = app.querySelector('.tsheet');
  function open() {
    el.innerHTML = `<div class="grab"></div>
      <div class="shd"><b>Код доступа</b></div>
      <div class="lbl" style="margin-top:6px">Тот же код, что задан в Cloudflare как секрет GARAGE_TOKEN. Хранится только на этом устройстве.</div>
      <input class="big-in" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" aria-label="Код доступа" value="">
      ${sync.token ? '<button type="button" class="link" data-act="logout" style="display:block;margin:4px auto">Отключить облако на этом телефоне</button>' : ''}
      <button class="save" type="submit">Подключить</button>`;
    openSheet(el);
    setTimeout(() => el.querySelector('.big-in').focus({ preventScroll: true }), 400);
  }
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = el.querySelector('.big-in').value.trim();
    if (!v) return;
    sync.token = v;
    closeSheet(el);
    onSaved(true);
  });
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-act="logout"]')) return;
    sync.token = '';
    sync.set('off');
    closeSheet(el);
    onSaved(false);
  });
  return { open };
}
