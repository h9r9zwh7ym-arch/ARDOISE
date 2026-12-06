/* Jeu de 52 cartes virtuel, partagé par les jeux à boire (Purple, Pyramide).
   Une carte est une chaîne « rang + couleur » : '14S' = As de pique, '10H' = 10 de cœur. */
import { esc, stepper } from '../../core/ui.js';

export const SUITS = ['S', 'H', 'D', 'C'];
const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SHORT = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const LONG = { 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As' };

export const rankOf = c => parseInt(c, 10);
export const suitOf = c => c.slice(-1);
export const isRed = c => suitOf(c) === 'H' || suitOf(c) === 'D';
/** « 7 », « Valet », « As »… */
export const rankName = r => LONG[r] || String(r);
/** « un 7 », « une Dame », « un As » */
export const aRank = r => (r === 12 ? 'une Dame' : `un ${rankName(r)}`);
export const cardName = c => `${rankName(rankOf(c))} de ${({ S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' })[suitOf(c)]}`;

export function newDeck() {
  const d = [];
  for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(`${r}${s}`);
  return d;
}
/** Mélange de Fisher-Yates (rnd injectable pour les tests). */
export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Carte dessinée. opts : back (dos visible), cls (classes en plus), big. */
export function cardHtml(c, opts = {}) {
  if (opts.back || !c) return `<span class="pc back ${opts.cls || ''}" aria-label="Carte cachée"></span>`;
  const r = SHORT[rankOf(c)] || rankOf(c), s = SYM[suitOf(c)];
  return `<span class="pc ${isRed(c) ? 'red' : ''} ${opts.cls || ''}" role="img" aria-label="${esc(cardName(c))}">
    <span class="pc-r">${r}<br>${s}</span><span class="pc-s" aria-hidden="true">${s}</span></span>`;
}

/* ─── Modification d'une manche : gorgées de chacun ─── */
export function sipsRows(names, sips, p) {
  return `<ul class="card list">${names.map((n, i) => `<li class="prow"><div class="prow-main">
    <div class="prow-txt"><span class="prow-n">${esc(n)}</span></div>
    ${stepper({ value: sips[i] || 0, act: 'dk.sip', data: { p, i }, label: `Gorgées de ${n}`, max: 99 })}</div></li>`).join('')}</ul>`;
}
export function sipsActions(api) {
  return {
    'dk.sip': d => {
      const R = api.draft().round, i = +d.i;
      R.sips[i] = Math.max(0, Math.min(99, (R.sips[i] || 0) + +d.d));
      api.editorRefresh();
    }
  };
}
export const sipsStatus = R => ({ ok: true, html: `<span>${R.sips.reduce((a, b) => a + b, 0)} gorgées au total</span>` });
