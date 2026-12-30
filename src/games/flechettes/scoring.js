/* Fléchettes — logique pure (testée) : le décompte 301 / 501 / 701, une fléchette à la fois.
   Une fléchette = « 20 », « D20 », « T20 », « 25 », « D25 » (le plein centre, 50) ou « 0 » (raté).
   Une manche = { d: [fléchettes de chacun] }, dans l'ordre de passage ; trois au plus par joueur. */

export const valueOf = c => (/^[DT]/.test(c) ? (c[0] === 'D' ? 2 : 3) * +c.slice(1) : +c);
export const labelOf = c => (c === 'D25' ? '50' : c === '0' ? 'Raté' : c);
const isDouble = c => c[0] === 'D';
const N = Array.from({ length: 20 }, (_, k) => 20 - k);
const TARGETS = [...N.map(String), '25', ...N.map(n => `D${n}`), 'D25', ...N.map(n => `T${n}`)];
export const isDart = c => c === '0' || TARGETS.includes(c);

export const makeRound = n => ({ d: Array.from({ length: n }, () => []) });

/** La volée d'un joueur à qui il reste `left` : points comptés, reste, dépassé, gagné, terminée. Les fléchettes en trop sont ignorées. */
export function volley(left, darts, double = false) {
  let at = left;
  for (let k = 0; k < Math.min(darts.length, 3); k++) {
    at -= valueOf(darts[k]);
    if (at < 0 || (double && (at === 1 || (at === 0 && !isDouble(darts[k]))))) return { pts: 0, left, used: k + 1, bust: true, won: false, done: true };
    if (at === 0) return { pts: left, left: 0, used: k + 1, bust: false, won: true, done: true };
  }
  return { pts: left - at, left: at, used: Math.min(darts.length, 3), bust: false, won: false, done: darts.length >= 3 };
}

/** Toute la partie : points comptés à chaque manche, reste de chacun, et le premier arrivé à zéro ({ r, i }). */
export function playAll(rounds, start, double, n) {
  const left = Array(n).fill(start);
  let won = null;
  const pts = rounds.map((R, r) => Array.from({ length: n }, (_, i) => {
    if (won) return 0;
    const t = volley(left[i], R.d[i], double);
    left[i] = t.left;
    if (t.won) won = { r, i };
    return t.pts;
  }));
  return { pts, left, won };
}

/** À qui de lancer dans la manche `R`, quand il restait `left` à chacun : son numéro, ou null si la manche est finie ou gagnée. */
export function turnIn(R, left, double) {
  const last = R.d.reduce((m, d, i) => (d.length ? i : m), -1);
  if (last < 0) return 0;
  const t = volley(left[last], R.d[last], double);
  if (!t.done) return last;
  return t.won || last === R.d.length - 1 ? null : last + 1;
}

/** Ajoute une fléchette à la partie : { i, ...volée }. La manche suivante s'ouvre seule, sauf si la partie est gagnée. */
export function throwDart(game, c, start, double) {
  const n = game.playerIds.length, { left, won } = playAll(game.rounds.slice(0, game.cur), start, double, n), R = game.rounds[game.cur], i = won ? null : turnIn(R, left, double);
  if (i === null || !isDart(c)) return null;
  R.d[i].push(c);
  const t = volley(left[i], R.d[i], double);
  if (t.done && !t.won && i === n - 1) { game.cur++; game.rounds.length = game.cur; game.rounds.push(makeRound(n)); }
  return { i, ...t };
}

/** Retire la dernière fléchette lancée, même si c'était au joueur ou à la manche d'avant. Faux s'il n'y en a pas. */
export function undoDart(game) {
  const lastIn = R => R.d.reduce((m, d, i) => (d.length ? i : m), -1);
  let r = game.cur;
  while (r > 0 && lastIn(game.rounds[r]) < 0) r--;
  const i = lastIn(game.rounds[r]);
  if (i < 0) return false;
  game.rounds.length = r + 1; game.cur = r;
  game.rounds[r].d[i].pop();
  return true;
}

/** Une manche déjà jouée est complète : trois fléchettes chacun, moins si la volée s'est arrêtée avant ; rien après le gagnant. */
export function checkRound(rounds, r, start, double) {
  const { d } = rounds[r], n = d.length, { left, won } = playAll(rounds.slice(0, r), start, double, n);
  if (won) return { ok: true, msg: null };
  let due = 0;
  for (let i = 0; i < n; i++) {
    const t = volley(left[i], d[i], double);
    if (!t.done) due += 3 - d[i].length;
    if (t.won) break;
  }
  return due ? { ok: false, msg: due === 1 ? 'Il manque une fléchette' : `Il manque ${due} fléchettes` } : { ok: true, msg: null };
}

/** Moyenne par volée, volées dépassées comprises ; null avant la première. */
export function average(rounds, pts, i) {
  const n = rounds.filter(R => R.d[i].length).length;
  return n ? pts.reduce((a, p) => a + p[i], 0) / n : null;
}

/* ═══ Comment finir ═══ Le moins de fléchettes possible ; à nombre égal, les cibles les plus sûres ou les plus habituelles. */
const LAST = [20, 16, 18, 12, 10, 8, 14, 6, 4, 2];   // les doubles qu'on préfère garder pour la fin
const num = c => +c.replace(/\D/g, '');
function cost(c, last, double) {
  const n = num(c), low = 20 - n;
  if (c === 'D25') return last ? 14 : 16;
  if (c === '25') return 8;
  if (last && double) return LAST.includes(n) ? LAST.indexOf(n) : 12 + low * .1;
  return c[0] === 'T' ? 6 + low * .5 : c[0] === 'D' ? 14 + low * .3 : 1 + low * .05;
}
const known = new Map();
/** La suite qui mène de `left` à zéro en `darts` fléchettes au plus : { darts: ['T20', 'D20'], cost }, ou null. */
export function finish(left, darts, double = false) {
  if (left < 1 || darts < 1 || left > 60 * darts) return null;
  const key = `${left}/${darts}/${double}`;
  if (known.has(key)) return known.get(key);
  let best = null;
  const keep = (path, c) => { if (!best || c < best.cost - 1e-9) best = { darts: path, cost: c }; };
  TARGETS.forEach(c => { if (valueOf(c) === left && (!double || isDouble(c))) keep([c], cost(c, true, double)); });
  for (let k = 2; k <= darts && !best; k++) TARGETS.forEach(c => {
    const rest = finish(left - valueOf(c), k - 1, double);
    if (rest) keep([c, ...rest.darts], cost(c, false, double) + rest.cost);
  });
  // la plus grosse d'abord, sauf la dernière quand elle doit être un double
  if (best) { const p = best.darts, tail = double ? [p[p.length - 1]] : [], head = double ? p.slice(0, -1) : p; best.darts = [...head.sort((a, b) => valueOf(b) - valueOf(a)), ...tail]; }
  known.set(key, best);
  return best;
}
/** Le plus grand reste que l'on peut finir en une volée. */
export const reach = double => (double ? 170 : 180);
/** Ce qu'on conseille avec `darts` fléchettes en main : { path } pour finir, { aim, left } pour préparer la fin, ou null si c'est encore loin. */
export function advice(left, darts, double = false) {
  const f = finish(left, darts, double);
  if (f) return { path: f.darts };
  if (left > reach(double)) return null;
  let best = null;
  TARGETS.forEach(c => {
    const to = left - valueOf(c), next = to > 0 ? finish(to, 3, double) : null;
    if (!next) return;
    const s = next.darts.length * 20 + cost(c, false, double) + next.cost * .1;
    if (!best || s < best.s) best = { s, aim: c, left: to };
  });
  return best && { aim: best.aim, left: best.left };
}
