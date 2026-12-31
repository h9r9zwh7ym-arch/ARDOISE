/* Skull King — logique de score pure (sans DOM), testée dans tests/skull-king.test.js.
   Règles : voir rules-fr.js. */

// Cartes du jeu de base : 4 couleurs × 14 + 5 pirates + Tigresse + Skull King + 2 sirènes + 5 fuites.
export const BASE_DECK = 70;

// Bonus de capture (valables uniquement si la mise est exacte).
// max : plafond de saisie par joueur et par manche.
export const BONUSES = [
  { key: 'c14',  icon: '🎨',  label: 'Cartes 14 de couleur',              pts: 10, unit: '10 pts chacune',  max: 3 },
  { key: 'b14',  icon: '🖤',  label: 'Carte 14 noire (Drapeau pirate)',   pts: 20, unit: '20 pts',          max: 1 },
  { key: 'mer',  icon: '🏴‍☠️', label: 'Sirènes capturées par un pirate',  pts: 20, unit: '20 pts chacune',  max: 2 },
  { key: 'sk',   icon: '💀',  label: 'Pirates capturés par Skull King', pts: 30, unit: '30 pts chacun',   max: 6 },
  { key: 'sk14', icon: '🧜‍♀️', label: 'Skull King capturé par une sirène', pts: 40, unit: '40 pts',          max: 1 },
  { key: 'loot', icon: '💰',  label: 'Alliances Butin réussies',          pts: 20, unit: '20 pts chacune',  max: 2, opt: 'loot' }
];

/** Partie à 2 avec le fantôme Barbe Grise (règle officielle, désactivable : opts.greybeard === false). */
export const hasGhost = (opts, nPlayers) => nPlayers === 2 && opts.greybeard !== false;

export function activeBonuses(opts) {
  return BONUSES.filter(b => !b.opt || opts[b.opt]);
}

/** Une mise ou des plis pas encore saisis valent null. */
export function newEntry() {
  return { bid: null, tricks: null, sk: 0, sk14: 0, mer: 0, b14: 0, c14: 0, loot: 0, wager: 0, shot: 'chev' };
}

export function makeRound(cards, nPlayers) {
  return { cards, destroyed: 0, blanks: true, e: Array.from({ length: nPlayers }, newEntry) };
}

/** Une manche préparée avant que les cases puissent être vides : ses zéros jamais touchés le redeviennent, une seule fois. */
export function openRound(round) {
  if (round.blanks) return;
  round.blanks = true;
  if (round.e.some(e => e.tricks)) return;
  const none = round.e.every(e => !e.bid);
  round.e.forEach(e => { e.tricks = null; if (none) e.bid = null; });
}

/**
 * Note les plis d'un joueur, puis ce qui s'en déduit : 0 pour les autres quand tous les plis sont pris, le reste pour
 * le dernier (sauf si un pli a pu être détruit ou revenir à Barbe Grise). `auto` marque ces cases : elles se
 * recalculent à la prochaine saisie. Sans joueur (i null), seulement les déductions.
 */
export function setTricks(round, i, v, opts) {
  round.e.forEach(e => { if (e.auto) { e.tricks = null; delete e.auto; } });
  if (i !== null) round.e[i].tricks = v;
  const left = round.e.filter(e => e.tricks === null), rest = checkTricks(round, opts, round.e.length).rest;
  if (rest === 0) left.forEach(e => { e.tricks = 0; e.auto = true; });
  else if (rest > 0 && left.length === 1 && !maxDestroyed(opts) && !hasGhost(opts, round.e.length)) { left[0].tricks = rest; left[0].auto = true; }
}

/** Les bonus de ce joueur comptent-ils ? Mise exacte ; en Rascal, un pli d'écart en garde la moitié (sauf au Boulet). */
export function bonusCounts(e, opts) {
  if (e.bid === null || e.tricks === null) return false;
  const gap = Math.abs(e.bid - e.tricks);
  return gap === 0 || (gap === 1 && opts.scoring === 'rascal' && !(opts.cannonball && e.shot === 'boul'));
}

/** Les bonus à proposer : ceux qui peuvent être gagnés. Sans aucun pli, il ne reste que l'alliance d'un Butin. */
export function bonusesFor(e, opts) {
  return bonusCounts(e, opts) ? activeBonuses(opts).filter(b => e.tricks > 0 || b.key === 'loot' || e[b.key] > 0) : [];
}
// Ce qu'il y a dans la boîte, pour toute la table : un seul 14 noir, trois 14 de couleur, deux sirènes…
const TABLE = { sk: 6, sk14: 1, mer: 2, b14: 1, c14: 3, loot: 4 };
/** Combien de fois ce joueur peut avoir ce bonus, vu ceux des autres : { max, by } (`by` : qui l'a déjà, s'il n'en reste pas). */
export function bonusRoom(round, i, key, opts) {
  // il n'y a qu'un Skull King : il capture ou il est capturé, dans un seul pli
  const keys = key === 'sk' || key === 'sk14' ? ['sk', 'sk14'] : [key], alone = keys.length > 1;
  let used = 0, by = null;
  round.e.forEach((e, k) => {
    if (k === i || !bonusCounts(e, opts)) return;
    const n = keys.reduce((s, x) => s + (e[x] || 0), 0);
    if (n) { used += n; by = by ?? k; }
  });
  const max = alone && used ? 0 : Math.max(0, Math.min(BONUSES.find(b => b.key === key).max, TABLE[key] - used));
  return { max, by: max ? null : by };
}
/** Un toucher sur un bonus : un de plus, puis retour à zéro après le maximum. */
export function addBonus(round, i, key, opts) {
  const e = round.e[i], n = e[key] || 0;
  e[key] = n >= bonusRoom(round, i, key, opts).max ? 0 : n + 1;
  if (e[key] && key === 'sk') e.sk14 = 0;
  if (e[key] && key === 'sk14') e.sk = 0;
}

/** Taille du paquet selon les cartes avancées utilisées. Pas de Butin à 2 joueurs. */
export function deckSize(opts, nPlayers) {
  let d = BASE_DECK;
  if (opts.loot && nPlayers > 2) d += 2;
  if (opts.kraken) d += 1;
  if (opts.whale) d += 1;
  return d;
}

/** Nombre de cartes distribuées : même nombre pour tous, plafonné par la taille du paquet.
    À 2 joueurs avec Barbe Grise, 3 mains sont distribuées. */
export function cardsFor(wanted, opts, nPlayers) {
  const hands = hasGhost(opts, nPlayers) ? 3 : nPlayers;
  return Math.min(wanted, Math.floor(deckSize(opts, nPlayers) / Math.max(1, hands)));
}

/** Plis pouvant être détruits dans une manche : 1 Kraken + 1 Baleine blanche au maximum. */
export function maxDestroyed(opts) {
  return (opts.kraken ? 1 : 0) + (opts.whale ? 1 : 0);
}

export function bonusOf(e, opts) {
  return activeBonuses(opts).reduce((s, b) => s + (e[b.key] || 0) * b.pts, 0);
}

export function bonusCount(e, opts) {
  return activeBonuses(opts).reduce((s, b) => s + (e[b.key] || 0), 0);
}

/**
 * Points d'un joueur pour une manche.
 * opts : { scoring: 'sk'|'rascal', cannonball, wager, loot }
 */
export function scoreEntry(e, cards, opts) {
  const bid = e.bid || 0, tricks = e.tricks || 0;   // pas encore saisi : compté comme 0
  const exact = tricks === bid;
  const gap = Math.abs(bid - tricks);
  const bon = bonusOf(e, opts);
  let base = 0, bonus = 0, wag = 0;

  if (opts.scoring === 'rascal') {
    const cannon = opts.cannonball && e.shot === 'boul';
    if (cannon) { base = exact ? 15 * cards : 0; bonus = exact ? bon : 0; }
    else if (exact) { base = 10 * cards; bonus = bon; }
    else if (gap === 1) { base = 5 * cards; bonus = Math.round(bon / 2); }
  } else {
    if (bid === 0) { base = exact ? 10 * cards : -10 * cards; bonus = exact ? bon : 0; }
    else if (exact) { base = 20 * bid; bonus = bon; }
    else { base = -10 * gap; }
  }
  if (opts.wager && e.wager > 0) wag = exact ? e.wager : -e.wager;
  return { base, bonus, wager: wag, pts: base + bonus + wag, exact, gap, rawBonus: bon };
}

/** Totaux par joueur sur les `played` premières manches (manches validées uniquement). */
export function totals(rounds, opts, nPlayers, played) {
  const t = Array(nPlayers).fill(0);
  const lim = Math.min(played, rounds.length);
  for (let r = 0; r < lim; r++) {
    const R = rounds[r];
    for (let i = 0; i < nPlayers; i++) t[i] += scoreEntry(R.e[i], R.cards, opts).pts;
  }
  return t;
}

/**
 * Vérifie la cohérence des plis saisis.
 * - Chaque pli est remporté par un joueur, sauf ceux détruits par le Kraken / la Baleine blanche.
 * - À 2 joueurs avec Barbe Grise (le fantôme), il prend les plis restants.
 * Retourne { ok, sum, cards, destroyed, ghost, rest, msg }.
 */
export function checkTricks(round, opts, nPlayers) {
  const sum = round.e.reduce((a, e) => a + e.tricks, 0);
  const cards = round.cards;
  const destroyed = round.destroyed || 0;
  const ghost = hasGhost(opts, nPlayers);
  const counted = sum + destroyed;
  const rest = cards - counted;
  let ok, msg;
  if (destroyed > maxDestroyed(opts)) {
    ok = false; msg = `Au plus ${maxDestroyed(opts)} pli(s) détruit(s) avec les cartes choisies`;
  } else if (destroyed > cards) {
    ok = false; msg = `Il n'y a que ${cards} pli${cards > 1 ? 's' : ''} dans cette manche`;
  } else if (ghost) {
    ok = rest >= 0;
    msg = ok ? null : `Il n'y a que ${cards} pli${cards > 1 ? 's' : ''} dans cette manche`;
  } else {
    ok = rest === 0;
    msg = ok ? null : rest > 0
      ? `Il manque ${rest} pli${rest > 1 ? 's' : ''} : ${cards} au total${maxDestroyed(opts) ? ' (plis détruits compris)' : ''}`
      : `${-rest} pli${-rest > 1 ? 's' : ''} de trop : il n'y en a que ${cards}`;
  }
  return { ok, sum, cards, destroyed, ghost, rest, msg };
}
