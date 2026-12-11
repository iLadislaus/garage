export const I = {
  fuel: '<path d="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M3 20h12M7 8h4"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8V20h3.2l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.8-.6-.6-2.8z"/>',
  tire: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>',
  wash: '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  park: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  repair: '<path d="M14 6l4 4-9.5 9.5a2.1 2.1 0 0 1-3-3z"/><path d="M13 5l2-2 6 6-2 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  uah: '<path d="M6 10h12M6 14h12"/><path d="M8.5 7.5C9.5 5.5 15.5 5 15.5 8.5c0 3.5-7 4-7 7.5 0 3 5.5 3 7.5 1"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18z"/>',
  people: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.8-3 2.9-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.8c1.5.6 2.5 2 3 4.2"/>',
  car: '<path d="M5 16v-4l2-5h10l2 5v4z"/><path d="M5 12h14M6.5 16v2.5M17.5 16v2.5"/><circle cx="8.5" cy="14" r=".8"/><circle cx="15.5" cy="14" r=".8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
};

export const ic = (k, bg) => `<span class="ico" style="background:${bg}"><svg viewBox="0 0 24 24">${I[k]}</svg></span>`;

export const TABS = [
  ['Общее', '<path class="f" d="M4 15a8 8 0 1 1 16 0v3H4z" fill="currentColor" fill-opacity=".22"/><path d="M4 16.5a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 16.5l4.2-5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16.5" r="1.8" fill="currentColor"/>'],
  ['Гараж', '<path class="f" d="M3.5 16v-3.2L5.8 8h12.4l2.3 4.8V16z" fill="currentColor" fill-opacity=".22"/><path d="M3.5 16v-3.2L5.8 8h12.4l2.3 4.8V16zM3.5 13h17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="7.5" cy="16.5" r="2.2" fill="currentColor"/><circle cx="16.5" cy="16.5" r="2.2" fill="currentColor"/>'],
  ['Аналитика', '<rect class="f" x="3" y="3" width="18" height="18" rx="5" fill="currentColor" fill-opacity=".18"/><path d="M7 17v-5M12 17V7M17 17v-8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'],
  ['Я', '<circle class="f" cx="12" cy="12" r="10" fill="currentColor" fill-opacity=".18"/><circle cx="12" cy="9" r="3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 19c1.4-3 3.8-4.5 6.5-4.5s5.1 1.5 6.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'],
];
