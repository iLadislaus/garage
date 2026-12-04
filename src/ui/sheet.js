// Нижние листы: открыть/закрыть, затемнение фона, Esc.
let app;
const open = new Set();

export function initSheets(root) {
  app = root;
  app.querySelector('.scrim').addEventListener('click', closeAll);
  addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
  app.querySelectorAll('.sheet').forEach(swipeToClose);
}

/**
 * Свайп вниз закрывает лист, как в Aurum: за шапку тянется всегда, за содержимое,
 * когда оно прокручено к началу и жест идёт вниз. Жест вбок (ряд категорий) листает ряд.
 * Закрывается целиком: быстрый свайп или оттянули на четверть высоты (короткий лист: на 30%).
 */
function swipeToClose(el) {
  const scrim = () => app.querySelector('.scrim');
  let g = null;
  const begin = (y) => ({ y0: y, dy: 0, ly: y, lt: performance.now(), vel: 0, on: false, H: el.offsetHeight });
  const drag = (y) => {
    const t = performance.now();
    g.vel = (y - g.ly) / Math.max(1, t - g.lt); g.ly = y; g.lt = t;
    g.dy = Math.max(0, y - g.y0);
    if (!g.on) { g.on = true; el.classList.add('dragging'); scrim().style.transition = 'none'; }
    el.style.transform = `translateY(${g.dy}px)`;
    scrim().style.opacity = String(Math.max(0, 1 - g.dy / g.H));
  };
  const finish = () => {
    if (!g) return;
    const { on, dy, vel, H } = g;
    g = null;
    if (!on) return;
    el.classList.remove('dragging');
    scrim().style.opacity = '';
    scrim().style.transition = '';
    const fit = !el.classList.contains('tall');
    if (vel > 0.5 || dy > H * (fit ? 0.3 : 0.25)) closeSheet(el);
    el.style.transform = '';
  };

  let x = 0, y = 0, axis = '', top0 = false, fromTop = false, live = false;
  el.addEventListener('touchstart', (e) => {
    if (!open.has(el) || e.touches.length !== 1) { live = false; return; }
    const sc = el.querySelector('.sc');
    fromTop = Boolean(e.target.closest('.stop'));
    x = e.touches[0].clientX; y = e.touches[0].clientY; axis = ''; live = true;
    top0 = fromTop || !sc || sc.scrollTop <= 0;
    g = null;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!live) return;
    const cx = e.touches[0].clientX, cy = e.touches[0].clientY;
    if (!axis) { const ax = Math.abs(cx - x), ay = Math.abs(cy - y); if (Math.max(ax, ay) > 6) axis = ax > ay ? 'h' : 'v'; }
    if (axis !== 'v' && !g) return;
    if (!g) {
      const sc = el.querySelector('.sc');
      if (top0 && (fromTop || !sc || sc.scrollTop <= 0) && cy - y > 4) g = begin(cy);
      else { live = false; return; }
    }
    e.preventDefault();
    drag(cy);
  }, { passive: false });
  const te = () => { live = false; finish(); };
  el.addEventListener('touchend', te);
  el.addEventListener('touchcancel', te);
}

/** Раскладка листа как в Aurum: шапка (полоска и заголовок) сверху, прокручиваемое содержимое, кнопка (и клавиатура суммы) снизу. */
function layout(el) {
  if (el.querySelector(':scope > .sc')) return;
  const kids = [...el.children];
  const top = document.createElement('div'); top.className = 'stop';
  const sc = document.createElement('div'); sc.className = 'sc';
  const foot = document.createElement('div'); foot.className = 'sfoot';
  let i = 0;
  while (i < kids.length && kids[i].matches('.grab, .shd, .ehd')) top.appendChild(kids[i++]);
  let j = kids.length;
  // Клавиатура суммы и кнопка всегда видны внизу, прокручивается только середина.
  const keysAt = kids.findIndex((k) => k.matches('.keys'));
  const saveAt = keysAt >= 0 ? keysAt : kids.findLastIndex((k) => k.matches('.save'));
  if (saveAt >= i) j = saveAt;
  for (; i < j; i++) sc.appendChild(kids[i]);
  for (; i < kids.length; i++) foot.appendChild(kids[i]);
  el.append(top, sc);
  if (foot.children.length) el.append(foot);
}

export function openSheet(el) {
  layout(el);
  const sc = el.querySelector('.sc');
  if (sc) sc.scrollTop = 0;
  open.add(el);
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  app.classList.add('modal');
}

export function closeSheet(el) {
  open.delete(el);
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  if (el.contains(document.activeElement)) document.activeElement.blur();
  if (!open.size) {
    app.classList.remove('modal');
    // фокус в поле мог прокрутить оболочку, возвращаем на место
    app.scrollTop = 0;
    scrollTo(0, 0);
  }
  el.dispatchEvent(new Event('sheetclose'));
}

export function closeAll() {
  [...open].forEach(closeSheet);
}

export const isOpen = (el) => open.has(el);
