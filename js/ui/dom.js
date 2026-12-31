// Kleine DOM-Hilfen für Menüs und Dialoge.
export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className += ' ' + v; else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k in e && !['list', 'type', 'role', 'width', 'height'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e;
}
import { SPEC_GLYPH } from '../rendering/art-towers.js';
const ICON = { sword2: SPEC_GLYPH.kraft, clock: SPEC_GLYPH.tempo, target: SPEC_GLYPH.krit, radar: SPEC_GLYPH.reichweite, swap: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4', check: 'M5 12l5 5L20 7', // eigene Linien-Symbole
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', hide: 'M4 5h16v14H4zM4 14h16M9 8l3 3 3-3', show: 'M4 5h16v14H4zM4 14h16M9 11l3-3 3 3', book: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14', news: 'M12 2l2.4 7.1H22l-6 4.5 2.3 7.2L12 16.4l-6.3 4.4L8 13.6 2 9.1h7.6z',
  pause: 'M7 4v16M17 4v16', play: 'M6 4l14 8-14 8z', menu: 'M4 6h16M4 12h16M4 18h16', back: 'M15 5l-7 7 7 7', close: 'M5 5l14 14M19 5L5 19', gold: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.5l3 4.5-3 4.5-3-4.5z', heart: 'M12 20C4 14 3 10 4 7c1-4 6-4 8 0 2-4 7-4 8 0 1 3 0 7-8 13z', wave: 'M3 9c3-4 6-4 9 0s6 4 9 0M3 16c3-4 6-4 9 0s6 4 9 0', next: 'M4 5l8 7-8 7zM14 5v14M19 5v14', skill: 'M12 3v18M3 12h18M6 6l12 12M18 6L6 18', task: 'M5 4h14v17H5zM8 9l2 2 4-4M8 16h8', gear: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-6 15-6 16 0', star: 'M12 3l2.7 6 6.3.6-4.8 4.3 1.5 6.4L12 17l-5.7 3.3 1.5-6.4L3 9.6 9.3 9z', lock: 'M6 11h12v10H6zM8 11V8a4 4 0 018 0v3', center: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v5M12 17v5M2 12h5M17 12h5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', save: 'M5 3h12l3 3v15H5zM8 3v6h7V3M8 21v-7h8v7', help: 'M9 9a3 3 0 116 0c0 2-3 2-3 5M12 18v.5', dice: 'M4 4h16v16H4zM8.5 8.5v.01M15.5 15.5v.01M12 12v.01M15.5 8.5v.01M8.5 15.5v.01', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', sword: 'M5 19l3-3M6 14l4 4M9 15L20 4M20 4v4M20 4h-4', inf: 'M7 8a4 4 0 100 8c4 0 6-8 10-8a4 4 0 110 8c-4 0-6-8-10-8z', sound: 'M4 9v6h4l5 4V5L8 9zM16 9c2 2 2 4 0 6M18.5 6.5c4 3 4 8 0 11', mute: 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6', shield: 'M12 3l8 3c0 8-3 13-8 15-5-2-8-7-8-15z' };
export function icon(n, cls = '') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[n] || ''); s.append(p); return s; }
export const btn = (label, onclick, o = {}) => h('button.' + (o.cls || 'btn'), { onclick, type: 'button', disabled: o.disabled, title: o.title, 'aria-label': o.aria, 'aria-pressed': o.pressed == null ? null : String(o.pressed) }, o.icon && icon(o.icon), label != null && h('span', {}, label));

/** Modaler Dialog mit nativer Fokusführung. Liefert eine Funktion zum Schließen. */
export function dialog({ title, body, actions = [], cls = '', onclose, dismiss = true }) {
  const d = h('dialog.dlg', { class: cls, 'aria-label': title }); let done = false;
  const close = () => { if (done) return; done = true; d.close(); d.remove(); onclose?.(); };
  d.append(h('div.dlg-in', {}, title && h('header.dlg-h', {}, h('h2', {}, title), dismiss && btn(null, close, { cls: 'iconbtn', icon: 'close', aria: 'Schließen' })), h('div.dlg-b', {}, body), actions.length > 0 && h('footer.dlg-f', {}, actions.map((a) => btn(a.label, () => { if (a.keep !== true) close(); a.run?.(); }, { cls: a.cls || 'btn', icon: a.icon })))));
  d.addEventListener('cancel', (e) => { e.preventDefault(); if (dismiss) close(); }); d.addEventListener('click', (e) => { if (dismiss && e.target === d) close(); });
  document.body.append(d); d.showModal(); return close;
}
export const confirmDialog = (title, body, yes, run, cls = 'btn primary') => dialog({ title, body: typeof body === 'string' ? h('p', {}, body) : body, actions: [{ label: 'Abbrechen' }, { label: yes, cls, run }] });
let tt; export function toast(msg, kind = '') { let t = document.getElementById('toast'); if (!t) { t = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); } t.textContent = msg; t.className = 'on ' + kind; if (document.querySelector('dialog[open]')) [...document.querySelectorAll('dialog[open]')].at(-1).append(t); else document.body.append(t); clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, 2600); }
export const stars = (mask, n = 3) => h('span.stars', { role: 'img', 'aria-label': `${[0, 1, 2].filter((i) => mask & (1 << i)).length} von ${n} Sternen` }, [0, 1, 2].slice(0, n).map((i) => icon('star', mask & (1 << i) ? 'on' : '')));
