/* Les bâtons : un trait de craie par manche, le cinquième barre le paquet, comme sur le logo.
   On compte d'un coup d'œil où en est la partie. */
import { stroke, MS, EASE } from './motion.js';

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

/** Trace le bâton n° k (à partir de 0). Le cinquième barre les autres, et le paquet encaisse le coup. */
export function drawMark(take, root, k, delay = 0) {
  const m = root.querySelectorAll('.mark')[k], five = k % 5 === 4;
  if (!m) return;
  stroke(take, m, five ? { ms: MS.cross, ease: EASE.cross, delay } : { delay });
  if (five) take.play(m.ownerSVGElement, [{ transform: 'none' }, { transform: 'scale(1.09) rotate(-2.5deg)', offset: .3 }, { transform: 'none' }], { duration: 340, delay: delay + 170, easing: 'ease-out' });
}
