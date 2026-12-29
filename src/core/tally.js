/* Les bâtons : un trait de craie par manche, le cinquième barre le paquet, comme sur le logo.
   On compte d'un coup d'œil où en est la partie. */
import { stroke, MS, EASE } from './motion.js';
import { cue } from './sound.js';

/** Au-delà, des bâtons ne se comptent plus : une barre les remplace. */
export const MAX = 50;
/** Partie jusqu'à un score : les bâtons accompagnent la barre tant qu'ils tiennent à côté d'elle. */
const BESIDE = 15;
/** Les cinq traits du logo, dans le repère de l'icône (64 × 64). */
export const MARK = ['M20 20.5 L19.4 43.5', 'M27.2 20 L26.8 44', 'M34.4 20.6 L34 43.6', 'M41.6 20.2 L41.2 43.8', 'M14.5 39.5 L48 24.5'];

/** Découpe en paquets de cinq : [{ from, n, done }]. */
export const bundles = (done, total) => Array.from({ length: Math.ceil(total / 5) }, (_, g) => {
  const from = g * 5, n = Math.min(5, total - from);
  return { from, n, done: Math.max(0, Math.min(n, done - from)) };
});

/**
 * Ce qu'on montre de l'avancement donné par un jeu : `marks` (des bâtons) et `track` (une barre, de 0 à 1).
 *   pas de `ratio`  la partie se compte en manches : un bâton par manche, jouée ou à venir ;
 *   ratio: null     pas de fin prévue : un bâton par manche jouée ;
 *   ratio: 0 à 1    un score à atteindre : la barre, et les manches jouées à côté.
 */
export function progressParts({ total, ratio }, done) {
  if (ratio === undefined) {
    const d = Math.min(done, total);
    return total > MAX ? { marks: null, track: d / total } : { marks: { done: d, total }, track: null };
  }
  const played = done > 0 && done <= (ratio === null ? MAX : BESIDE) ? { done, total: done } : null;
  return { marks: played, track: ratio };
}

/** `label` : nom lu par un lecteur d'écran ; sans lui, les bâtons sont muets (le nombre est déjà écrit à côté). */
export function marksHtml({ done, total }, { cls = '', label = '' } = {}) {
  const path = (kind, k) => `<path class="${kind}${k % 5 === 4 ? ' x' : ''}" d="${MARK[k % 5]}"/>`;
  const svg = b => {
    const ks = Array.from({ length: b.n }, (_, k) => b.from + k);
    return `<svg viewBox="12 17 39 30" aria-hidden="true">${total > done ? ks.map(k => path('todo', k)).join('') : ''}${ks.slice(0, b.done).map(k => path('mark', k)).join('')}</svg>`;
  };
  const role = label ? `role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"` : 'aria-hidden="true"';
  return `<span class="marks${cls ? ` ${cls}` : ''}" ${role}>${bundles(done, total).map(svg).join('')}</span>`;
}

/* En grand : tous les bâtons de la partie sur une seule ligne, assez écartés pour le doigt (la réglette du film). */
const WIDTH = 350, SIDE = .8;   // le dessin, à la largeur d'un iPhone ; de part et d'autre d'un paquet, la place du trait qui barre
/** Les paquets, leur largeur et leurs traits : l'écart entre deux bâtons (`step`) est le même partout. */
export function wide(n) {
  const list = bundles(n, n), gap = Math.max(6, 28 / list.length), size = b => Math.min(b.n, 4) - 1 + 2 * SIDE;
  const step = Math.min(37, (WIDTH - gap * (list.length - 1)) / list.reduce((s, b) => s + size(b), 0)), lean = Math.min(1.6, step * .06), r = v => +v.toFixed(1);
  const down = i => `M${r((SIDE + i) * step + lean / 2)} ${4 + (i + 1) % 2} L${r((SIDE + i) * step - lean / 2)} ${40 - (i + 1) % 2}`;
  return { step, gap, stroke: r(Math.min(4, step * .5)), bundles: list.map(b => {
    const w = Math.floor(size(b) * step * 10) / 10;
    return { w, d: Array.from({ length: b.n }, (_, i) => (i < 4 ? down(i) : `M2 33.5 L${r(w - 2)} 9.5`)) };
  }) };
}
/** La réglette : un curseur, d'une manche à l'autre. `word` : comment ce jeu appelle une manche. */
export function wideHtml(n, word) {
  const { gap, stroke: sw, bundles: list } = wide(n), part = v => `${(v / WIDTH * 100).toFixed(2)}%`;
  const paths = (kind, d) => d.map((p, k) => `<path class="${kind}${k === 4 ? ' x' : ''}" d="${p}"/>`).join('');
  return `<div class="marks wide" style="column-gap:${part(gap)};--sw:${sw}" data-film role="slider" tabindex="0" aria-label="Moment de la partie" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${n}" aria-valuetext="${word} ${n}">
    ${list.map(b => `<svg viewBox="0 0 ${b.w} 44" style="width:${part(b.w)}" aria-hidden="true">${paths('todo', b.d)}${paths('mark', b.d)}</svg>`).join('')}</div>`;
}

/** Trace le bâton n° k (à partir de 0). Le cinquième barre les autres, et le paquet encaisse le coup. */
export function drawMark(take, root, k, delay = 0, volume = 1) {
  const m = root.querySelectorAll('.mark')[k], five = k % 5 === 4;
  if (!m) return;
  cue(take, delay, five ? 'barre' : 'trait', { volume });
  stroke(take, m, five ? { ms: MS.cross, ease: EASE.cross, delay } : { delay });
  if (five) take.play(m.ownerSVGElement, [{ transform: 'none' }, { transform: 'scale(1.09) rotate(-2.5deg)', offset: .3 }, { transform: 'none' }], { duration: 340, delay: delay + 170, easing: 'ease-out' });
}
