/* Briques d'interface partagées par le noyau et les modules de jeu.
   Les boutons portent data-act="nom" ; un seul écouteur appelle l'action enregistrée. */

const ACTIONS = {};
export function on(map) { Object.assign(ACTIONS, map); }

export function installDispatcher(root = document) {
  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
  });
  root.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    const fn = el && ACTIONS[el.dataset.input];
    if (fn) fn(el.value, el, e);
  });
  root.addEventListener('keydown', e => {
    const el = e.target.closest('[data-enter]');
    if (el && e.key === 'Enter') { const fn = ACTIONS[el.dataset.enter]; if (fn) { e.preventDefault(); fn(el.value, el, e); } }
  });
  // [data-hold] : la classe « held » reste posée tant que le doigt appuie (contenu secret à lire)
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-hold]');
    if (!el) return;
    el.classList.add('held');
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* pas de capture : tant pis */ }
  });
  const release = () => document.querySelectorAll('[data-hold].held').forEach(el => el.classList.remove('held'));
  ['pointerup', 'pointercancel'].forEach(t => root.addEventListener(t, release));
  root.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
}

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Nombre à la française : virgule décimale (1037,5). */
export const num = v => (Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace('.', ','));
export const sign = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + num(Math.abs(v));
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export const initial = name => (String(name || '?').trim()[0] || '?').toUpperCase();

export function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms || 8); } catch (e) { /* iOS : pas de vibration */ } }

/* ─── Icônes (traits, couleur héritée) ─── */
const P = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  crown: '<path d="M4 17h16l1-10-5 4-4-7-4 7-5-4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  tally: '<path d="M6 6v12M10 6v12M14 6v12M18 6v12M4 15l16-6"/>',
  players: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.6c2.2 0 3.8 1.3 4.5 3.8"/>',
  share: '<path d="M12 4v11M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  book: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  star: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
  glass: '<path d="M7 4h10l-1.2 7.2A3.9 3.9 0 0 1 12 14.5a3.9 3.9 0 0 1-3.8-3.3z"/><path d="M12 14.5V20M8.5 20h7M7.6 8h8.8"/>',
  backspace: '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  caret: '<path d="M7 10l5 5 5-5"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11.5V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.6a6 6 0 0 1-4.6-2.2L4.6 15a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
  flame: '<path d="M12 21c-3.8 0-6.5-2.7-6.5-6.3 0-3.2 2-5.2 3.4-7 .3 1.8 1.1 2.9 2.3 3.5-.1-3 1.2-5.6 3.5-7.2-.2 2.9 1.1 4.6 2.5 6.2 1.2 1.3 1.9 2.8 1.9 4.6 0 3.5-2.6 6.2-7.1 6.2z"/>',
  cards: '<rect x="4" y="5" width="11" height="15" rx="2"/><path d="M9 3.6l9.4 2.5a1.6 1.6 0 0 1 1.1 2l-3 11"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.2M9.5 2.5h5M12 2.5V6M18.6 6.6l1.4-1.4"/>',
  scale: '<path d="M12 4v16M8 20h8M5 7.5h14M5 7.5l-3 6.5a3 3 0 0 0 6 0zM19 7.5l-3 6.5a3 3 0 0 0 6 0z"/>',
  chat: '<path d="M20.5 11.5a8.5 8 0 0 1-12.2 7.2L3.5 20l1.4-4a8.5 8 0 1 1 15.6-4.5z"/>',
  split: '<path d="M6 3.5v4.5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3.5M12 14v7M3.5 6L6 3.5 8.5 6M15.5 6L18 3.5 20.5 6"/>',
  heart: '<path d="M12 20l-7.4-7.2a4.7 4.7 0 0 1 7.4-5.8 4.7 4.7 0 0 1 7.4 5.8z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h12l-2.6 4.2 2.6 4.3h-12"/>',
  yesno: '<path d="M3.5 12.5l3 3 5-6.5"/><path d="M14.5 9l6 6M20.5 9l-6 6"/>',
  megaphone: '<path d="M3.5 10v4h3.5l9.5 5.5v-15L7 10z"/><path d="M19.5 9.2a3.6 3.6 0 0 1 0 5.6M9 14.5l1 5h2.6l-1-4"/>',
  podium: '<path d="M2.5 20h19"/><path d="M4 20v-6h5.5v6M9.5 20V8.5h5V20M14.5 20v-8.5H20V20"/>',
  mask: '<path d="M3 10.5h18M6.5 10.5l1.8-5.5h7.4l1.8 5.5"/><circle cx="8" cy="15.5" r="3"/><circle cx="16" cy="15.5" r="3"/><path d="M11 15.5h2"/>',
  rings: '<circle cx="9" cy="13.5" r="5.5"/><circle cx="15" cy="13.5" r="5.5"/><path d="M10.5 4.5l1.5-2 1.5 2-1.5 1.5z"/>',
  duo: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.8 19.5c.6-3.2 2.6-5 5.2-5s4.6 1.8 5.2 5M10.8 19.5c.6-3.2 2.6-5 5.2-5s4.6 1.8 5.2 5"/>',
  moon: '<path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.3 6.3 0 0 0 10.1 10.1z"/>'
};
export function icon(name, size = 22, extra = '') {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || ''}</svg>`;
}

export const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true" class="logo"><rect width="64" height="64" rx="15" class="logo-bg"/><path class="logo-t" d="M20 20.5 L19.4 43.5 M27.2 20 L26.8 44 M34.4 20.6 L34 43.6 M41.6 20.2 L41.2 43.8"/><path class="logo-x" d="M14.5 39.5 L48 24.5"/></svg>`;

function dataAttrs(data) { return Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' '); }

export function avatar(name, cls = '') {
  return `<span class="av ${cls}" aria-hidden="true">${esc(initial(name))}</span>`;
}

/** Compteur − valeur + ; act reçoit data-d = -1 ou 1 et les data supplémentaires. */
export function stepper({ value, act, data = {}, label = '', min = 0, max = 99, id = '' }) {
  const d = dataAttrs(data);
  return `<div class="step" role="group" aria-label="${esc(label)}">
    <button class="step-b" data-act="${act}" data-d="-1" ${d} aria-label="${esc(label)} : moins" ${value <= min ? 'disabled' : ''}>${icon('minus', 22)}</button>
    <output class="step-v" ${id ? `id="${id}"` : ''}>${value}</output>
    <button class="step-b" data-act="${act}" data-d="1" ${d} aria-label="${esc(label)} : plus" ${value >= max ? 'disabled' : ''}>${icon('plus', 22)}</button>
  </div>`;
}

/** Champ numérique (clavier chiffré). signed : ajoute une touche ± (le pavé numérique iOS n'a pas de « − »). */
export function numField({ id, value, input, enter = '', data = {}, label, placeholder = '—', signed = false, signAct = '', cls = '' }) {
  const d = dataAttrs(data);
  return `<span class="score-in">${signed ? `<button class="icon-btn plain sign-btn" data-act="${signAct}" ${d} aria-label="${esc(label)} : changer le signe">±</button>` : ''}
    <input class="field num score ${cls}" id="${id}" type="text" inputmode="numeric" pattern="-?[0-9]*" autocomplete="off"
      aria-label="${esc(label)}" placeholder="${esc(placeholder)}" value="${value === null || value === undefined ? '' : esc(value)}"
      data-input="${input}" ${enter ? `data-enter="${enter}"` : ''} ${d}></span>`;
}

export function toggle(on, act, data = {}, label = '') {
  const d = dataAttrs(data);
  return `<button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-act="${act}" ${d}></button>`;
}

export function segmented(items, current, act, label = '', data = {}) {
  const d = dataAttrs(data);
  return `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${items.map(([v, l]) =>
    `<button class="seg-i ${v === current ? 'on' : ''}" role="radio" aria-checked="${v === current}" data-act="${act}" data-v="${esc(v)}" ${d}>${l}</button>`).join('')}</div>`;
}

/* ─── Toast ─── */
/** toast(message) ou toast(message, { ms, action: { label, fn } }) */
export function toast(msg, opts = {}) {
  if (typeof opts === 'number') opts = { ms: opts };
  const t = document.getElementById('toast');
  t.textContent = msg;
  if (opts.action) {
    const b = document.createElement('button');
    b.className = 'toast-act'; b.textContent = opts.action.label;
    b.addEventListener('click', () => { t.classList.remove('show'); opts.action.fn(); });
    t.appendChild(b);
  }
  t.classList.toggle('has-act', !!opts.action);
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), opts.ms || 2400);
}

/* ─── Feuille modale (une seule à la fois) ─── */
let sheetClose = null;
export function openSheet({ title, sub = '', body, foot = '', onClose = null }) {
  const sh = document.getElementById('sheet');
  const wasOpen = sh.classList.contains('on');
  const scroll = wasOpen ? sh.querySelector('.sh-body').scrollTop : 0;
  sh.innerHTML = `<div class="sh-grab" aria-hidden="true"></div>
    <header class="sh-hd"><div class="sh-tt"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    <button class="icon-btn" data-act="sheetClose" aria-label="Fermer">${icon('close')}</button></header>
    <div class="sh-body">${body}</div>${foot ? `<footer class="sh-foot">${foot}</footer>` : ''}`;
  sh.querySelector('.sh-body').scrollTop = scroll;
  sheetClose = onClose;
  if (!wasOpen) {
    document.getElementById('scrim').classList.add('on');
    sh.classList.add('on');
    sh.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
  }
}
export function closeSheet(silent) {
  const sh = document.getElementById('sheet');
  if (!sh.classList.contains('on')) return;
  sh.classList.remove('on'); sh.setAttribute('aria-hidden', 'true');
  document.getElementById('scrim').classList.remove('on');
  document.body.classList.remove('locked');
  const cb = sheetClose; sheetClose = null;
  if (cb && !silent) cb();
}
export const sheetOpen = () => document.getElementById('sheet').classList.contains('on');
on({ sheetClose: () => closeSheet() });

export function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

/** Date courte en français : « aujourd'hui », « hier », « samedi », « 3 oct. ». */
export function shortDate(ts, now = Date.now()) {
  if (!ts) return '';
  const d = new Date(ts), n = new Date(now);
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / 864e5);
  if (diff === 0) return 'aujourd’hui';
  if (diff === 1) return 'hier';
  if (diff < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
