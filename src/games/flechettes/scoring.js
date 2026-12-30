/* Fléchettes — logique pure (testée) : le décompte 301 / 501 / 701, une volée de trois fléchettes à la fois.
   Une manche = { v: [total de la volée de chacun, ou null] }, dans l'ordre de passage. */

/** Totaux qu'aucune volée de trois fléchettes ne donne. */
const NEVER = [163, 166, 169, 172, 173, 175, 176, 178, 179];
export const possible = v => Number.isInteger(v) && v >= 0 && v <= 180 && !NEVER.includes(v);
/** Peut-on finir avec cette volée quand la dernière fléchette doit être un double ? */
export const doubleOut = v => v >= 2 && v <= 170 && ![159, 162, 163, 165, 166, 168, 169].includes(v);

export const makeRound = n => ({ v: Array(n).fill(null) });

/** Ce que devient un joueur à qui il reste `left` après une volée `v` : ce qui compte, ce qui reste, dépassé, gagné. */
export function throwAt(left, v, double = false) {
  if (typeof v !== 'number') return { pts: 0, left, bust: false, won: false };
  const after = left - v, bust = after < 0 || (double && (after === 1 || (after === 0 && !doubleOut(v))));
  return bust ? { pts: 0, left, bust: true, won: false } : { pts: v, left: after, bust: false, won: after === 0 };
}

/** Toute la partie : points comptés à chaque manche, reste de chacun, et le premier arrivé à zéro ({ r, i }). */
export function playAll(rounds, start, double, n) {
  const left = Array(n).fill(start);
  let won = null;
  const pts = rounds.map((R, r) => Array.from({ length: n }, (_, i) => {
    if (won) return 0;
    const t = throwAt(left[i], R.v[i], double);
    left[i] = t.left;
    if (t.won) won = { r, i };
    return t.pts;
  }));
  return { pts, left, won };
}

/** La manche `r` est complète : une volée possible pour chacun, sauf pour ceux qui passent après le gagnant. */
export function checkRound(rounds, r, start, double) {
  const { v } = rounds[r], { won } = playAll(rounds.slice(0, r + 1), start, double, v.length);
  if (v.some(x => x !== null && !possible(x))) return { ok: false, msg: 'Volée impossible en trois fléchettes' };
  const due = v.filter((x, i) => x === null && !(won && (won.r < r || i > won.i))).length;
  return due ? { ok: false, msg: due === 1 ? 'Il manque une volée' : `Il manque ${due} volées` } : { ok: true, msg: null };
}

/** Moyenne par volée, volées dépassées comprises ; null avant la première. */
export function average(rounds, pts, i) {
  const n = rounds.filter(R => typeof R.v[i] === 'number').length;
  return n ? pts.reduce((a, p) => a + p[i], 0) / n : null;
}
