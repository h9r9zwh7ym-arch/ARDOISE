/* Purple — logique pure (testée). Règles : voir RULES.md dans ce dossier.
   L'app tire les cartes : pas besoin de jeu physique. */
import { newDeck, shuffle, isRed, rankOf } from '../_shared/cards.js';

/** Bonnes réponses d'affilée pour pouvoir passer la main. */
export const NEED = { 2: 2, 3: 3, 5: 5 };
export const need = opts => NEED[opts.pass] || 3;

export function makeState(rnd) {
  return { deck: shuffle(newDeck(), rnd), pile: [], last: null, player: 0, streak: 0, shown: null };
}
export function makeRound(n) {
  return { sips: Array(n).fill(0), loser: null, size: 0, ok: Array(n).fill(0), purple: Array(n).fill(0), best: Array(n).fill(0) };
}

/** Tire k cartes. Paquet vide : on remélange toutes les cartes qui ne sont pas dans la pile. */
export function draw(st, k, rnd) {
  const out = [];
  while (out.length < k) {
    if (!st.deck.length) st.deck = shuffle(newDeck().filter(c => !st.pile.includes(c) && !out.includes(c)), rnd);
    out.push(st.deck.pop());
  }
  return out;
}

/** Le pari est-il gagné ? ref = carte du dessus de la pile (pour plus / moins ; égalité = perdu). */
export function judge(guess, cards, ref) {
  switch (guess) {
    case 'red': return isRed(cards[0]);
    case 'black': return !isRed(cards[0]);
    case 'purple': return isRed(cards[0]) !== isRed(cards[1]);
    case 'plus': return !!ref && rankOf(cards[0]) > rankOf(ref);
    case 'minus': return !!ref && rankOf(cards[0]) < rankOf(ref);
    default: return false;
  }
}

/** Gorgées d'un raté : une par carte de la pile, plus la ou les cartes du pari raté (plafond en option). */
export function missSips(pileSize, drawn, opts = {}) {
  const cap = +opts.cap || 0, n = pileSize + drawn;
  return cap ? Math.min(cap, n) : n;
}

/**
 * Joue le pari du joueur en cours. Bonne réponse : les cartes vont sur la pile, il continue.
 * Raté : il boit la pile, la manche (= le tour) est terminée → { ok:false, sips }.
 */
export function play(st, R, guess, opts = {}, rnd) {
  const cards = draw(st, guess === 'purple' ? 2 : 1, rnd);
  const ok = judge(guess, cards, st.last), i = st.player;
  if (ok) {
    st.pile.push(...cards); st.last = cards[cards.length - 1]; st.streak++;
    R.ok[i]++; if (guess === 'purple') R.purple[i]++;
    R.best[i] = Math.max(R.best[i], st.streak);
    st.shown = { cards, guess, ok, by: i };
    return { ok, cards, sips: 0 };
  }
  const sips = missSips(st.pile.length, cards.length, opts);
  R.sips[i] += sips; R.loser = i; R.size = st.pile.length + cards.length;
  st.shown = { cards, guess, ok, by: i, sips };
  return { ok, cards, sips };
}

export const canPass = (st, opts) => st.streak >= need(opts);
/** Passer la main : le suivant reprend la pile telle quelle. */
export function pass(st, n) { st.player = (st.player + 1) % n; st.streak = 0; st.shown = null; }
/** Après un raté : pile vide, au joueur suivant (le résultat du raté reste affiché). */
export function nextPile(st, n) { st.pile = []; st.last = null; st.streak = 0; st.player = (st.player + 1) % n; }
