// Нижние листы: открыть/закрыть, затемнение фона, Esc.
let app;
const open = new Set();

export function initSheets(root) {
  app = root;
  app.querySelector('.scrim').addEventListener('click', closeAll);
  addEventListener('keydown', (e) => e.key === 'Escape' && closeAll());
}

export function openSheet(el) {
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
