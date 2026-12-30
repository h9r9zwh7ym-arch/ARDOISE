/* Saisie d'une manche, commune à plusieurs jeux : une ligne de noms dont on touche un seul, et ce qui entoure le pavé. */
import { esc, icon, tic, page } from '../../core/ui.js';

/** Colonnes et taille des noms : tous sur une rangée si le plus long tient, sinon sur deux. */
export function fit(names) {
  const n = names.length, long = Math.max(4, ...names.map(x => x.length));
  const size = c => (330 / c - 10) / (long * .6);
  const c = n > 6 || (n > 3 && size(n) < 13) ? Math.ceil(n / 2) : n;
  return `--c:${c};--f:${Math.max(13, Math.min(n > 3 ? 17 : 19, Math.floor(size(c))))}px`;
}

/** Une question, tous les noms dessous : la pastille glisse sur celui qu'on touche (core/live.js). `taken` : ceux qui servent ailleurs. */
export function nameRow({ key, cls = '', label, crown = false, names, on, taken = () => false, act, data = '' }) {
  return `<section class="role ${cls}" data-key="${key}"><h2 class="role-h">${crown ? icon('crown', 20) : ''}${label}</h2>
    <div class="seg" role="group" aria-label="${label}">${names.map((nm, i) => `<button class="seg-i ${i === on ? 'on' : taken(i) ? 'taken' : ''}" data-act="${act}" ${data} data-i="${i}" aria-pressed="${i === on}"><span>${esc(nm)}</span>${tic()}</button>`).join('')}</div></section>`;
}

/** Fait défiler pour que la ligne active ne soit pas cachée par le pavé. */
export function reveal(el, smooth = true) {
  if (!el) return;
  const r = el.getBoundingClientRect(), bar = document.getElementById('bar'), top = document.getElementById('topbar');
  const bottom = window.innerHeight - (bar ? bar.offsetHeight : 0) - 8, upper = (top ? top.offsetHeight : 0) + 8;
  const d = r.bottom > bottom ? r.bottom - bottom : r.top < upper ? r.top - upper : 0;
  if (d) page().scrollBy({ top: d, behavior: smooth ? 'smooth' : 'auto' });
}

/** Clavier physique (iPad, ordinateur) quand le pavé `id` est à l'écran : `press(touche)` rend vrai si elle a servi. */
export function onKeyboard(id, press) {
  if (typeof document === 'undefined') return;
  document.addEventListener('keydown', e => {
    if (!document.getElementById(id) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, textarea') || document.getElementById('sheet').classList.contains('on')) return;
    if (press(e.key)) e.preventDefault();
  });
}

/** Le bas de l'écran : le bouton dit ce qui manque (`st.miss`) ; un bandeau rouge seulement s'il y a une erreur, vert quand tout y est. */
export function footer(st, { id, act, label, data = '', check = 'Vérifiez les points' }) {
  return `${st.miss ? '' : `<div class="tally ${st.ok ? 'ok' : 'ko'}" role="status">${st.html}</div>`}
    <button class="btn btn-primary ${st.ok ? '' : 'todo'}" id="${id}" data-act="${act}" ${data}>${st.ok ? label : st.miss || check}${tic()}</button>`;
}
