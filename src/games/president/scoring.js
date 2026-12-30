/* Président (Trou du cul) — rôles et points par manche (logique pure, testée).
   Règles : voir rules-fr.js. */

/**
 * Rôle selon la place d'arrivée (0 = premier sorti) pour n joueurs.
 * 1er Président, 2e Vice-président (dès 4 joueurs), avant-dernier Vice-trou du cul (dès 4),
 * dernier Trou du cul ; les autres sont Neutres. À 2 joueurs : Président et Trou du cul.
 */
export function roleOf(place, n) {
  if (place === 0) return 'p';
  if (place === n - 1) return 'tdc';
  if (n >= 4 && place === 1) return 'vp';
  if (n >= 4 && place === n - 2) return 'vtdc';
  return 'n';
}
export const ROLE_LABEL = { p: 'Président', vp: 'Vice-président', n: 'Neutre', vtdc: 'Vice-trou du cul', tdc: 'Trou du cul' };

/** `order[place]` = joueur. Pendant la saisie, une place sans joueur vaut null. */
export function makeRound(n) { return { order: [], putsch: null }; }

/** Les places qu'on désigne à la main, de la première à la dernière : tous les rôles, sauf les Neutres. */
export const roleSlots = n => (n < 4 ? [0, n - 1] : [0, 1, n - 2, n - 1]);
/** Le prochain rôle à désigner (sa place) : Président, Trou du cul, puis les Vice ; undefined quand tout y est. */
export const missing = (R, n) => (n < 4 ? [0, n - 1] : [0, n - 1, 1, n - 2]).find(k => R.order[k] === null || R.order[k] === undefined);
const complete = (R, n) => R.order.length === n && !R.order.includes(null);

/**
 * Donne la place `k` au joueur `i`. S'il en avait déjà une, les deux joueurs échangent ; s'il avait celle-ci, il la rend.
 * Ce qui se déduit se remplit tout seul : le dernier rôle quand il ne reste qu'un joueur, puis les Neutres.
 * `tied` marque une manche où plusieurs Neutres n'ont pas été départagés.
 */
export function assign(R, k, i, n) {
  const slots = roleSlots(n), full = complete(R, n), o = Array.from({ length: n }, (_, p) => R.order[p] ?? null);
  const clear = () => o.forEach((_, p) => { if (!slots.includes(p)) o[p] = null; });
  if (!full) clear();
  if (o[k] === i) { o[k] = null; clear(); }
  else {
    const at = o.indexOf(i);
    if (at >= 0) o[at] = o[k];
    o[k] = i;
    const left = () => o.map((_, p) => p).filter(p => !o.includes(p)), empty = slots.filter(p => o[p] === null);
    if (empty.length === 1 && left().length === 1) o[empty[0]] = left()[0];
    if (slots.every(p => o[p] !== null)) {
      const rest = left();
      if (rest.length > 1) R.tied = true;
      o.forEach((x, p) => { if (x === null) o[p] = rest.shift(); });
    }
  }
  if (o.includes(null)) delete R.tied;
  delete R.was;   // l'ordre est refait à la main
  R.order = o;
}

/** Place d'arrivée de chaque joueur (null si non saisie). */
export function places(R, n) {
  const pl = Array(n).fill(null);
  R.order.forEach((p, k) => { if (p !== null) pl[p] = k; });
  return pl;
}

/**
 * Points de la manche (Wikipédia, « jeu aux points ») : le Président marque n−1, puis un de moins
 * par place, jusqu'au Trou du cul qui marque 0.
 * Dès 6 joueurs, les Neutres non départagés (`tied`) marquent tous la moyenne de leurs places, arrondie au-dessus.
 * Putsch (option) : réussi (le putschiste finit Président) il marque n ; raté il perd 1 point.
 */
export function roundPoints(R, n, opts = {}) {
  const pl = places(R, n);
  return pl.map((k, i) => {
    if (k === null) return 0;
    let v = R.tied && roleOf(k, n) === 'n' ? Math.ceil((n - 1) / 2) : n - 1 - k;
    if (opts.putsch && R.putsch === i) v = k === 0 ? n : -1;
    return v;
  });
}

export function checkRound(R, n) {
  if (complete(R, n)) return { ok: true, msg: null };
  return { ok: false, msg: `Qui est ${ROLE_LABEL[roleOf(missing(R, n) ?? 0, n)]}\u202f?` };
}

/**
 * Échanges de cartes en début de manche, d'après la manche précédente : `from` donne ses `cards` meilleures cartes
 * à `to`, qui lui en rend autant de son choix. À 2 et 3 joueurs (pas de Vice), une seule carte.
 */
export function exchanges(prev, n) {
  if (!prev || !complete(prev, n)) return [];
  const o = prev.order;
  return n < 4 ? [{ from: o[n - 1], to: o[0], cards: 1 }] : [{ from: o[n - 1], to: o[0], cards: 2 }, { from: o[n - 2], to: o[1], cards: 1 }];
}

/**
 * Quelqu'un a répondu au Trou du cul : `who` prend la dernière place et le Trou du cul prend la sienne.
 * `was` garde l'ordre saisi, tant que la manche en diffère. Renvoie faux si l'échange n'a pas de sens.
 */
export function answer(R, who) {
  const last = R.order.length - 1, at = R.order.indexOf(who);
  if (at < 0 || at === last) return false;
  const was = R.was || [...R.order];
  [R.order[at], R.order[last]] = [R.order[last], who];
  if (R.order.every((p, k) => p === was[k])) delete R.was; else R.was = was;
  return true;
}
export const answered = R => !!R.was;
