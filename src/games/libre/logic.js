/* Compteur libre — logique pure (testée) : pavé calculateur, fin de partie, statistiques.
   Une manche = les points de chaque joueur ; une case vide compte 0. */

export const DEFAULTS = { name: '', winner: 'high', end: 'free', target: 100, rounds: 10, zeroSum: false };
const MAX_DIGITS = 6;      // 999 999 points au plus par nombre
const MAX_LEN = 28;        // longueur d'une saisie (« 10+10+5-3… »)

/** Options nettoyées : nom court, score et nombre de manches entiers et positifs. */
export function cleanOptions(o = {}) {
  const int = (v, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 ? Math.min(n, 999999) : d; };
  return {
    ...DEFAULTS, ...o,
    name: String(o.name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20),
    winner: o.winner === 'low' ? 'low' : 'high',
    end: ['free', 'score', 'rounds'].includes(o.end) ? o.end : 'free',
    target: int(o.target, DEFAULTS.target),
    rounds: Math.min(int(o.rounds, DEFAULTS.rounds), 99),
    zeroSum: !!o.zeroSum
  };
}

/** Valeur d'une saisie : « 12+5-3 » → 14, « -8 » → -8 ; vide ou « - » → null ; un opérateur final est ignoré. */
export function evalExpr(expr) {
  const terms = String(expr || '').match(/[+-]?\d+/g);
  return terms ? terms.reduce((a, t) => a + Number(t), 0) : null;
}

/** La saisie contient un calcul (au moins deux nombres) : on affiche alors le détail. */
export const isCalc = expr => (String(expr || '').match(/\d+/g) || []).length > 1;

/** Affichage d'une saisie : vrai signe moins et espaces fines autour des opérateurs. */
export const showExpr = expr => String(expr || '').replace(/(\d)([+-])/g, '$1 $2 ').replace(/-/g, '−');

/**
 * Applique une touche du pavé. key : '0'…'9', '+', '-', 'back' (effacer), 'neg' (changer le signe).
 * fresh : la case vient d'être choisie ; un chiffre remplace alors la valeur, un opérateur la prolonge.
 */
export function press(expr, key, fresh = false) {
  let s = String(expr || '');
  const last = s.slice(-1), isOp = c => c === '+' || c === '-';
  if (/^\d$/.test(key)) {
    if (fresh) return key;
    const num = (s.match(/\d+$/) || [''])[0];
    if (num === '0') return s.slice(0, -1) + key;           // pas de zéro inutile devant
    if (num.length >= MAX_DIGITS || s.length >= MAX_LEN) return s;
    return s + key;
  }
  if (key === '+' || key === '-') {
    if (!s || s === '-') return key === '-' ? '-' : '';     // « − » au début : nombre négatif
    if (isOp(last)) return s.slice(0, -1) + key;            // on remplace l'opérateur
    return s.length >= MAX_LEN ? s : s + key;
  }
  if (key === 'back') return s.slice(0, -1);
  if (key === 'neg') {
    const v = evalExpr(s);
    if (v === null) return s === '-' ? '' : '-';
    return v === 0 ? '0' : String(-v);
  }
  return s;
}

/** Points de chaque joueur pour une manche (case vide = 0). */
export const roundPoints = R => R.pts.map(v => (typeof v === 'number' ? v : 0));
export const makeRound = n => ({ pts: Array(n).fill(null) });
export const roundSum = R => roundPoints(R).reduce((a, b) => a + b, 0);

/** Une manche est valide si au moins un score est saisi (et, en somme nulle, si le total fait 0). */
export function checkRound(R, o = {}) {
  if (!R.pts.some(v => typeof v === 'number')) return { ok: false, msg: 'Saisissez au moins un score' };
  const sum = roundSum(R);
  if (o.zeroSum && sum !== 0) return { ok: false, msg: `La manche doit faire 0 au total (actuellement ${sum > 0 ? '+' : '−'}${Math.abs(sum)})` };
  return { ok: true, msg: null };
}

/** Score qui équilibre la manche (somme nulle) pour le joueur i, ou null s'il n'y a rien à équilibrer. */
export function balanceFor(R, i) {
  const others = R.pts.reduce((a, v, k) => (k !== i && typeof v === 'number' ? a + v : a), 0);
  return others === 0 ? null : -others;
}

/** Fin de partie : score atteint (par n'importe quel joueur) ou nombre de manches joué. */
export function isOver(o, totals, played) {
  if (!played) return false;
  if (o.end === 'rounds') return played >= o.rounds;
  if (o.end === 'score') return totals.some(t => t >= o.target);
  return false;
}

/** Meilleure manche (la plus haute, ou la plus basse si le plus petit score gagne) et manches remportées. */
export function stats(rounds, n, low) {
  let best = null;
  const won = Array(n).fill(0);
  rounds.forEach(R => {
    const p = roundPoints(R);
    p.forEach((v, i) => { if (best === null || (low ? v < best.v : v > best.v)) best = { v, i }; });
    const top = low ? Math.min(...p) : Math.max(...p);
    const who = p.flatMap((v, i) => (v === top ? [i] : []));
    if (who.length === 1) won[who[0]]++;                     // une manche à égalité n'est gagnée par personne
  });
  const most = won.reduce((b, v, i) => (v > won[b] ? i : b), 0);
  return { best, won, most: won[most] ? most : null };
}
