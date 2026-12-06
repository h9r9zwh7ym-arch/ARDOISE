/* Pyramide — logique pure (testée). Règles : voir RULES.md dans ce dossier.
   L'app distribue les mains, retourne la pyramide et arbitre les bluffs (elle connaît les mains). */
import { newDeck, shuffle, rankOf } from '../_shared/cards.js';

export const HAND = 4;            // cartes par joueur
export const MEMORY_SIPS = 2;     // gorgées par carte oubliée au test de mémoire

/** Taille des lignes, de la base au sommet : 4 étages → [4, 3, 2, 1]. */
export const rowSizes = rows => Array.from({ length: rows }, (_, k) => rows - k);
export const pyramidSize = rows => rows * (rows + 1) / 2;
/** Joueurs maximum : il faut assez de cartes pour la pyramide et les mains. */
export const maxPlayers = rows => Math.floor((52 - pyramidSize(rows)) / HAND);

/** Ligne (1 = la base) de la r-ième carte retournée ; on retourne la base d'abord, de gauche à droite. */
export function rowOf(r, rows) {
  let k = r;
  for (const [i, size] of rowSizes(rows).entries()) { if (k < size) return i + 1; k -= size; }
  return null;
}
/** Une ligne sur deux « à boire » (variante), en commençant par la base ; sinon toutes « à donner ». */
export const gives = (row, alt) => !alt || row % 2 === 0;

export function deal(n, rows, rnd) {
  const d = shuffle(newDeck(), rnd);
  const hands = Array.from({ length: n }, () => d.splice(0, HAND));
  return { hands, pyr: d.splice(0, pyramidSize(rows)) };
}

/** Nombre de cartes de ce rang dans une main. */
export const holds = (hand, rank) => hand.filter(c => rankOf(c) === rank).length;

export function cardRound(st, r, rows, alt) {
  const row = rowOf(r, rows);
  return { card: st.pyr[r], row, give: gives(row, alt), sips: Array(st.hands.length).fill(0), claims: [], auto: [] };
}
export const memoryRound = n => ({ memory: true, sips: Array(n).fill(0), errors: Array(n).fill(null) });

/** Ligne « à boire » : chacun boit la valeur de la ligne pour chaque carte de ce rang qu'il a en main. */
export function applyDrinkRow(R, hands) {
  const rank = rankOf(R.card);
  R.auto = [];
  hands.forEach((h, i) => { const k = holds(h, rank); if (k) { R.sips[i] += k * R.row; R.auto.push({ i, k }); } });
  return R.auto;
}

/**
 * Annonce sur une ligne « à donner » : from dit avoir le rang et donne row gorgées à to.
 * to boit, ou crie « Menteur ! » : si from avait bien la carte, to boit le double ; sinon from boit le double.
 */
export function claim(R, hands, from, to, challenged) {
  const truth = holds(hands[from], rankOf(R.card)) > 0, v = R.row;
  let res, drinker, sips;
  if (!challenged) { res = 'drink'; drinker = to; sips = v; }
  else if (truth) { res = 'true'; drinker = to; sips = 2 * v; }
  else { res = 'bluff'; drinker = from; sips = 2 * v; }
  R.sips[drinker] += sips;
  const c = { from, to, challenged, truth, res, drinker, sips };
  R.claims.push(c);
  return c;
}

export function memoryResult(R, i, errors) {
  R.errors[i] = errors; R.sips[i] = errors * MEMORY_SIPS;
}

/** Statistiques de fin : gorgées données, bluffs démasqués / passés inaperçus. */
export function stats(rounds, n) {
  const given = Array(n).fill(0); let caught = 0, sneaky = 0;
  rounds.forEach(R => (R.claims || []).forEach(c => {
    if (c.res !== 'bluff') given[c.from] += c.sips;
    if (c.res === 'bluff') caught++;
    if (c.res === 'drink' && !c.truth) sneaky++;
  }));
  return { given, caught, sneaky };
}
