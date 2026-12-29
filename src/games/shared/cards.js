/* Jeu de 52 cartes virtuel, partagé par les jeux à boire (Purple, Pyramide).
   Une carte est une chaîne « rang + couleur » : '14S' = As de pique, '10H' = 10 de cœur. */
import { esc, stepper } from '../../core/ui.js';
import { turn } from '../../core/motion.js';
import { pane } from '../../core/scenes.js';
import { cue } from '../../core/sound.js';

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
/** La carte annoncée mais absente de la main : sa valeur, pâle, sans couleur, et barrée. */
export function claimedHtml(rank, cls = '') {
  const r = SHORT[rank] || rank;
  return `<span class="pc pale ${cls}" aria-hidden="true"><span class="pc-r">${r}</span><span class="pc-s">${r}</span>
    <svg class="pc-no" viewBox="0 0 112 157"><path d="M20 128 L93 31"/></svg></span>`;
}

/* ─── On vérifie une carte devant tout le monde ─── */
const TURNS = 860, KNOWN = TURNS + 520;   // ms : elle se retourne, puis on sait
/** La carte de dos, dans `holder`, se soulève, hésite de plus en plus fort, puis se retourne sur `face` ; `around`
    s'efface pendant ce temps. `known` est appelé une fois la carte retournée : il pose la vraie, et la suite. */
export function suspense(t, { holder, face, around, known }) {
  const front = pane('pc-f'), total = KNOWN + 130, up = a => `translateY(-16px) scale(1.1) rotate(${a}deg)`;
  front.innerHTML = face;
  holder.append(front);
  t.clean(() => front.remove());
  around.forEach(e => t.play(e, [{ opacity: 1 }, { opacity: .25, offset: .12 }, { opacity: .25, offset: .85 }, { opacity: 1 }], { duration: KNOWN }));
  t.play(holder, [
    { transform: 'none', easing: 'cubic-bezier(.2,.8,.2,1)' },
    ...[0, -.8, 1, -1.5, 1.8, -2.4, 2.8, -3, 0].map((a, k) => ({ transform: up(a), offset: (230 + 76 * k) / total })),
    { transform: up(0), offset: .92, easing: 'cubic-bezier(.4,0,.3,1.3)' }, { transform: 'none' }], { duration: total });
  cue(t, TURNS, 'carte');
  const faces = turn(t, holder.firstElementChild, front, { delay: TURNS, ms: [230, 290] });
  t.at(KNOWN, () => { known(); faces.forEach(a => a.cancel()); front.remove(); });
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
