/* Briques d'interface partagées par le noyau et les modules de jeu.
   Les boutons portent data-act="nom" ; un seul écouteur appelle l'action enregistrée. */
import { update, stretch } from './live.js';
import { settle } from './motion.js';
import { play } from './sound.js';
export { update, setTally } from './live.js';   // mise à jour ciblée d'un morceau d'écran, pour les jeux

const ACTIONS = {};
export function on(map) { Object.assign(ACTIONS, map); }

/* Une action qui plante ne doit jamais figer l'app : l'erreur part au gestionnaire (app.js),
   qui prévient et redessine l'écran. */
let onError = e => console.error(e);
export function setErrorHandler(fn) { onError = fn; }
export function run(fn, ...args) {
  try {
    const r = fn(...args);
    if (r && typeof r.then === 'function') r.then(null, onError);
  } catch (e) { onError(e); }
}

/** Lance une action par son nom. Faux si elle n'existe pas. */
export function act(name, el, e) { const fn = ACTIONS[name]; if (fn) run(fn, el.dataset, el, e); return !!fn; }

let noClickUntil = 0;   // après un geste (carte tirée, feuille glissée), le « clic » qui suit est ignoré
/** Le toucher en cours a déjà servi : le « clic » qui le termine ne fait rien. `held` : le doigt est encore posé,
    et peut le rester longtemps ; le délai ne compte qu'à partir du moment où il se lève. */
export const noClick = (held = false) => { noClickUntil = held ? Infinity : performance.now() + 350; };
export function installDispatcher(root = document) {
  root.addEventListener('pointerdown', () => { noClickUntil = 0; }, true);   // un nouveau toucher compte toujours
  ['pointerup', 'pointercancel'].forEach(t => root.addEventListener(t, () => { if (noClickUntil === Infinity) noClick(); }, true));
  root.addEventListener('click', e => {
    if (e.target.nodeName === 'INPUT' && e.target.closest('.tic')) { e.stopPropagation(); return; }   // l'interrupteur caché : le toucher a déjà compté
    if (performance.now() < noClickUntil) { noClickUntil = 0; e.preventDefault(); e.stopPropagation(); }   // un seul : le toucher suivant compte
  }, true);
  root.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    // le « toc » part juste après ce clic : ne pas l'annuler, et n'agir qu'ensuite (l'action peut retirer le bouton)
    if (e.target.closest('.tic')) { setTimeout(() => act(el.dataset.act, el, e)); return; }
    if (act(el.dataset.act, el, e)) e.preventDefault();
  });
  root.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    const fn = el && ACTIONS[el.dataset.input];
    if (fn) run(fn, el.value, el, e);
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheetOpen()) { closeSheet(); return; }
    const el = e.target.closest('[data-enter]');
    if (el && e.key === 'Enter') { const fn = ACTIONS[el.dataset.enter]; if (fn) { e.preventDefault(); run(fn, el.value, el, e); } }
  });
  installSheetDrag();
  // Safari ignore l'interdiction de zoomer de la page : on arrête le geste lui-même
  ['gesturestart', 'gesturechange'].forEach(t => root.addEventListener(t, e => e.preventDefault(), { passive: false }));
  // le clavier du téléphone pousse l'écran pour montrer le champ : une fois parti, tout revient en place
  root.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches('input, textarea')) window.scrollTo(0, 0); }, 50));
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
/** Nombre à la française : virgule décimale (1037,5) et vrai signe moins (−70). */
export const num = v => (Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace('.', ',')).replace('-', '−');
export const sign = v => (v > 0 ? '+' : v < 0 ? '' : '±') + num(v);
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
/** Typographie française : l'espace devant ? ! : ; » (et après «) devient insécable, le signe ne passe jamais seul à la ligne. */
export const fr = s => String(s ?? '').replace(/ ([?!:;»])/g, '\u202f$1').replace(/« /g, '«\u202f');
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
  again: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  star: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
  glass: '<path d="M7 4h10l-1.2 7.2A3.9 3.9 0 0 1 12 14.5a3.9 3.9 0 0 1-3.8-3.3z"/><path d="M12 14.5V20M8.5 20h7M7.6 8h8.8"/>',
  backspace: '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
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
  skull: '<path d="M12 3.5A7.5 7.5 0 0 0 4.5 11c0 2.5 1.2 4.2 3 5.3V19A1.5 1.5 0 0 0 9 20.5h6a1.5 1.5 0 0 0 1.5-1.5v-2.7c1.8-1.1 3-2.8 3-5.3A7.5 7.5 0 0 0 12 3.5z"/><circle cx="9" cy="11.5" r="1.2" fill="currentColor"/><circle cx="15" cy="11.5" r="1.2" fill="currentColor"/><path d="M10.4 20.3v-2.6M13.6 20.3v-2.6"/>',
  grid: '<rect x="3.5" y="4" width="4.6" height="7" rx="1.2"/><rect x="9.7" y="4" width="4.6" height="7" rx="1.2"/><rect x="15.9" y="4" width="4.6" height="7" rx="1.2"/><rect x="3.5" y="13" width="4.6" height="7" rx="1.2"/><rect x="9.7" y="13" width="4.6" height="7" rx="1.2"/><rect x="15.9" y="13" width="4.6" height="7" rx="1.2"/>',
  spade: '<path d="M12 3.5c2.5 3.4 7.5 5.6 7.5 9.6a3.8 3.8 0 0 1-6.6 2.5c.2 2 .9 3.5 2.1 4.9H9c1.2-1.4 1.9-2.9 2.1-4.9a3.8 3.8 0 0 1-6.6-2.5c0-4 5-6.2 7.5-9.6z"/>',
  chip: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 3.5V8M12 16v4.5M3.5 12H8M16 12h4.5"/>',
  pyramid: '<rect x="9.8" y="3.5" width="4.4" height="4.4" rx="1"/><rect x="6.7" y="9.8" width="4.4" height="4.4" rx="1"/><rect x="12.9" y="9.8" width="4.4" height="4.4" rx="1"/><rect x="3.6" y="16.1" width="4.4" height="4.4" rx="1"/><rect x="9.8" y="16.1" width="4.4" height="4.4" rx="1"/><rect x="16" y="16.1" width="4.4" height="4.4" rx="1"/>',
  undo: '<path d="M9 14.5L4 9.5l5-5"/><path d="M4 9.5h10.5a5.25 5.25 0 0 1 0 10.5H11"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  uno: '<rect x="5.5" y="3" width="13" height="18" rx="2.6"/><ellipse cx="12" cy="12" rx="3.4" ry="6" transform="rotate(32 12 12)"/>',
  club: '<path d="M10.8 13.6a3.7 3.7 0 1 1-2-6.2 3.7 3.7 0 1 1 6.4 0 3.7 3.7 0 1 1-2 6.2c.1 2.6.7 4.6 2 6.4H8.8c1.3-1.8 1.9-3.8 2-6.4z"/>',
  moon: '<path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.3 6.3 0 0 0 10.1 10.1z"/>'
};
export function icon(name, size = 22, extra = '') {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || ''}</svg>`;
}

export const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true" class="logo"><rect width="64" height="64" rx="15" class="logo-bg"/><path class="logo-t" d="M20 20.5 L19.4 43.5 M27.2 20 L26.8 44 M34.4 20.6 L34 43.6 M41.6 20.2 L41.2 43.8"/><path class="logo-x" d="M14.5 39.5 L48 24.5"/></svg>`;

/** Le « toc » de l'iPhone, à mettre en dernier dans un bouton. Safari ne vibre que si le doigt touche lui-même un
    interrupteur natif (iOS 17.4) : on en cache un, relié à une étiquette transparente qui couvre le bouton.
    Ailleurs : rien (Android passe par buzz). Réservé à la saisie répétée et à « Valider », pas à la navigation. */
export const tic = () => (typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype && navigator.maxTouchPoints > 0
  ? '<label class="tic" aria-hidden="true"><input type="checkbox" switch value="" tabindex="-1"></label>' : '');

function dataAttrs(data) { return Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' '); }

/** La teinte de chacun, reprise partout (pastilles, graphiques) : app.js dit laquelle, en degrés, ou null. */
let hueFor = () => null;
export const setHues = f => { hueFor = f; };
/** Attributs class et style d'un élément à la couleur de ce joueur (ou neutre si on ne le connaît pas). */
export function tinted(cls, name, style = '') {
  const h = name == null ? null : hueFor(name);
  return `class="${cls}${h === null ? '' : ' hue'}" style="${h === null ? '' : `--h:${h};`}${style}"`;
}
export function avatar(name, cls = '') {
  return `<span ${tinted(`av ${cls}`, name)} aria-hidden="true">${esc(initial(name))}</span>`;
}

/** Compteur − valeur + ; act reçoit data-d = -1 ou 1 et les data supplémentaires. fly : clé du nombre qui voyagera (live.js). */
export function stepper({ value, act, data = {}, label = '', min = 0, max = 99, id = '', fly = '' }) {
  const d = dataAttrs(data);
  return `<div class="step" role="group" aria-label="${esc(label)}">
    <button class="step-b" data-act="${act}" data-d="-1" ${d} aria-label="${esc(label)} : moins" ${value <= min ? 'disabled' : ''}>${icon('minus', 22)}${tic()}</button>
    <output class="step-v" ${id ? `id="${id}"` : ''} data-roll ${fly ? `data-fly="${fly}"` : ''}>${value}</output>
    <button class="step-b" data-act="${act}" data-d="1" ${d} aria-label="${esc(label)} : plus" ${value >= max ? 'disabled' : ''}>${icon('plus', 22)}${tic()}</button>
  </div>`;
}

/** Champ numérique (clavier chiffré). signed : ajoute une touche ± (le pavé numérique iOS n'a pas de « − »). */
export function numField({ id, value, input, enter = '', data = {}, label, placeholder = '—', signed = false, signAct = '', cls = '', fly = '' }) {
  const d = dataAttrs(data);
  return `<span class="score-in">${signed ? `<button class="icon-btn plain sign-btn" data-act="${signAct}" ${d} aria-label="${esc(label)} : changer le signe">±</button>` : ''}
    <input class="field num score ${cls}" id="${id}" type="text" inputmode="numeric" pattern="-?[0-9]*" autocomplete="off"
      aria-label="${esc(label)}" placeholder="${esc(placeholder)}" value="${value === null || value === undefined ? '' : esc(value)}"
      data-input="${input}" ${enter ? `data-enter="${enter}"` : ''} ${fly ? `data-fly="${fly}"` : ''} ${d}></span>`;
}

export function toggle(on, act, data = {}, label = '') {
  const d = dataAttrs(data);
  return `<button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-act="${act}" ${d}>${tic()}</button>`;
}

export function segmented(items, current, act, label = '', data = {}) {
  const d = dataAttrs(data);
  return `<div class="seg ${items.length > 3 && items.map(x => x[1]).join('').length > 12 ? 'seg-many' : ''}" role="radiogroup" aria-label="${esc(label)}">${items.map(([v, l]) =>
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

/** Ce qui défile : le contenu de l'écran, sous les barres. */
export const page = () => document.getElementById('view');

/* ─── Feuille modale ─── Une seule à l'écran. Ouverte depuis une autre, elle la remplace et s'en souvient :
   la fermer ramène à celle d'avant, là où l'on en était. closeSheet(true) les referme toutes. */
let sheetNow = null, trail = [];   // ce que montre la feuille, et celles qui attendent dessous
/** Celles qui attendent, quand on ouvre `next` depuis `now` : la même redessinée n'en ajoute pas, une déjà là y retourne. */
export function trailTo(trail, now, next, step = false) {
  if (!now || now.title === next) return trail;
  const k = trail.findIndex(s => s.title === next);
  return k >= 0 ? trail.slice(0, k) : step ? trail : [...trail, now];
}
/** `step` : l'étape suivante de la même question ; on ne revient pas à la précédente. */
export function openSheet({ title, sub = '', nav = '', body, foot = '', onClose = null, step = false }) {
  const sh = document.getElementById('sheet'), box = sh.querySelector('.sh-body');
  const wasOpen = sh.classList.contains('on'), same = wasOpen && sheetNow.title === title;
  if (!wasOpen) trail = [];
  else {
    if (!same) sheetNow.at = box.scrollTop;
    trail = trailTo(trail, sheetNow, title, step);
  }
  showSheet({ title, sub, nav, body, foot, onClose }, { same, at: 0 });
}
function showSheet(s, { same = false, at = 0 } = {}) {
  const { title, sub, nav, body, foot } = s, sh = document.getElementById('sheet'), wasOpen = sh.classList.contains('on');
  const html = `<div class="sh-grab" aria-hidden="true"></div>
    <header class="sh-hd ${trail.length ? 'deep' : ''}">${trail.length ? `<button class="icon-btn" data-act="sheetClose" aria-label="Retour">${icon('back')}</button>` : ''}
    <div class="sh-tt"><h2>${fr(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    ${trail.length ? '' : `<button class="icon-btn" data-act="sheetClose" aria-label="Fermer">${icon('close')}</button>`}</header>
    ${nav}<div class="sh-body">${body}</div>${foot ? `<footer class="sh-foot">${foot}</footer>` : ''}`;
  const fill = () => {
    // la même feuille, redessinée après un choix : elle se met à jour sur place
    if (same) { update(sh, html); return; }
    sh.innerHTML = html;
    sh.classList.add('on');
    sh.querySelector('.sh-body').scrollTop = at;
  };
  // une autre est encore à l'écran (ouverte, ou qui descend) : celle-ci part de sa hauteur
  if (sh.getBoundingClientRect().top < innerHeight) stretch(sh, fill); else fill();
  sheetNow = s;
  if (!wasOpen) {
    document.getElementById('scrim').classList.add('on');
    sh.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
  }
}
/** Ferme la feuille : on revient à celle d'avant, s'il y en a une. `silent` : tout se referme, c'est fini. */
export function closeSheet(silent) {
  const sh = document.getElementById('sheet');
  if (!sh.classList.contains('on')) return;
  settle();   // ce qui s'y jouait se termine : elle se referme sur son dernier état
  const cb = sheetNow.onClose, below = silent ? null : trail.pop();
  if (below) { showSheet(below, { at: below.at }); if (cb) cb(); return; }
  trail = []; sheetNow = null;
  sh.classList.remove('on'); sh.setAttribute('aria-hidden', 'true');
  document.getElementById('scrim').classList.remove('on');
  document.body.classList.remove('locked');
  if (cb && !silent) cb();
}
export const sheetOpen = () => document.getElementById('sheet').classList.contains('on');
on({ sheetClose: () => closeSheet() });

/** Confirmation dans une feuille (à la place de confirm()) : renvoie une promesse, vraie si l'on confirme. */
let askDone = null;
export function ask({ title, text = '', ok = 'Confirmer', cancel = 'Annuler', danger = false }) {
  return new Promise(resolve => {
    askDone = resolve;
    openSheet({
      title, body: text ? `<p class="ask-t">${text}</p>` : '',
      foot: `<div class="btn-row"><button class="btn btn-secondary" data-act="askNo">${cancel}</button>
        <button class="btn btn-primary ${danger ? 'danger' : ''}" data-act="askYes">${ok}</button></div>`,
      onClose: () => { const r = askDone; askDone = null; if (r) r(false); }
    });
  });
}
on({
  askYes: () => { const r = askDone; askDone = null; closeSheet(true); if (r) r(true); },
  askNo: () => closeSheet()
});

/** Ce que fait un doigt posé au milieu d'une feuille : « free » (elle défile), « pull » (elle se referme) ou « stop » (rien ne bouge). */
export function pullOf({ dx, dy, top, fits, closes }) {
  if (Math.abs(dx) > Math.abs(dy)) return 'free';
  if (dy > 0 && top <= 0 && closes) return 'pull';
  return fits ? 'stop' : 'free';
}

/* La feuille se referme en la tirant vers le bas par sa poignée ou son en-tête. */
function installSheetDrag() {
  const sh = document.getElementById('sheet'), scrim = document.getElementById('scrim');
  if (!sh) return;
  let d = null;
  sh.addEventListener('pointerdown', e => {
    if (!e.target.closest('.sh-grab, .sh-hd') || e.target.closest('button, input, a') || e.button > 0) return;
    d = { id: e.pointerId, y0: e.clientY, dy: 0, t0: performance.now(), h: sh.offsetHeight };
    try { sh.setPointerCapture(e.pointerId); } catch (err) { /* sans capture, le geste reste possible */ }
  });
  sh.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    follow(e.clientY - d.y0);
  });
  const follow = dy => {
    d.dy = dy > 0 ? dy : dy / 6;   // vers le haut : simple résistance
    if (Math.abs(d.dy) < 3) return;
    if (!sh.classList.contains('drag')) sh.getAnimations().forEach(a => a.finish());   // elle suit le doigt, même si elle glissait encore
    sh.classList.add('drag');
    sh.style.transform = `translateY(${d.dy}px)`;
    scrim.style.opacity = String(Math.max(0, 1 - Math.max(0, d.dy) / d.h));
  };
  const end = e => {
    if (!d || e.pointerId !== d.id) return;
    finish();
  };
  const finish = () => {
    const { dy, t0, h } = d; d = null;
    sh.classList.remove('drag'); sh.style.transform = ''; scrim.style.opacity = '';
    if (Math.abs(dy) > 3) noClick();
    const v = dy / Math.max(1, performance.now() - t0);
    if (dy > Math.min(140, h * .3) || (dy > 24 && v > .55)) closeSheet();
  };
  sh.addEventListener('pointerup', end);
  sh.addEventListener('pointercancel', end);

  /* Le même geste depuis le milieu : quand son contenu est tout en haut, tirer vers le bas referme la feuille. Et quand il
     tient en entier, le geste s'arrête là : sans quoi l'iPhone ferait bouger la page dessous. */
  let p = null;
  sh.addEventListener('touchstart', e => {
    if (p && p.drag && d) { d.dy = 0; finish(); }   // un deuxième doigt : on renonce
    const t = e.touches[0];
    p = e.touches.length > 1 || e.target.closest('.sh-grab, .sh-hd') ? null : { x: t.clientX, y: t.clientY, body: e.target.closest('.sh-body'), field: !!e.target.closest('input, textarea') };
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (!p || p.free) return;
    const t = e.touches[0], dx = t.clientX - p.x, dy = t.clientY - p.y;
    if (!p.drag) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      p.drag = false;
      const way = pullOf({ dx, dy, top: p.body ? p.body.scrollTop : 0, fits: !p.body || p.body.scrollHeight <= p.body.clientHeight + 1,
        closes: !!p.body && !p.field && !document.getElementById('ed-tally') });   // une correction en cours ne se perd pas d'un geste
      if (way === 'free' || !e.cancelable) { p.free = true; return; }
      if (way === 'pull') { p.drag = true; p.y = t.clientY; d = { id: 'touch', dy: 0, t0: performance.now(), h: sh.offsetHeight }; }
    }
    e.preventDefault();
    if (p.drag && d) follow(t.clientY - p.y);
  }, { passive: false });
  const lift = () => { if (p && p.drag && d) finish(); p = null; };
  sh.addEventListener('touchend', lift);
  sh.addEventListener('touchcancel', () => { if (p && p.drag && d) d.dy = 0; lift(); });
  scrim.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}

export function shake(el) { if (!el) return; play('rate', { volume: .6 }); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

/* Formats de date créés une seule fois : en recréer un à chaque ligne coûtait la moitié du rendu de l'historique. */
const FMT = {}, FMT_OPTS = { w: { weekday: 'long' }, d: { day: 'numeric', month: 'short' }, y: { day: 'numeric', month: 'short', year: 'numeric' }, m: { month: 'long' }, my: { month: 'long', year: 'numeric' } };
const fmt = k => (FMT[k] ||= new Intl.DateTimeFormat('fr-FR', FMT_OPTS[k]));
/** Prépare les formats de date dans un moment calme (le premier coûte cher sur téléphone). */
export const warmDates = () => Object.keys(FMT_OPTS).forEach(fmt);
/** Le mois d'une date : « Décembre », « Mars 2025 » (autre année). */
export function monthLabel(ts, now = Date.now()) {
  const s = fmt(new Date(ts || 0).getFullYear() !== new Date(now).getFullYear() ? 'my' : 'm').format(new Date(ts || 0));
  return s[0].toUpperCase() + s.slice(1);
}
/** Date courte en français : « aujourd'hui », « hier », « samedi », « 3 oct. », « 3 oct. 2025 » (autre année). */
export function shortDate(ts, now = Date.now()) {
  if (!ts) return '';
  const d = new Date(ts), n = new Date(now);
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / 864e5);
  if (diff === 0) return 'aujourd’hui';
  if (diff === 1) return 'hier';
  if (diff > 1 && diff < 7) return fmt('w').format(d);
  return fmt(d.getFullYear() !== n.getFullYear() ? 'y' : 'd').format(d);
}
