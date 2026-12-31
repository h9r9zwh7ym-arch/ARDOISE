/* Les chiffres d'un joueur dans un jeu, sur toutes ses parties terminées (logique pure, testée dans tests/stats.test.js).
   Une ligne `t` = { g, mod, i, side } : la partie, son jeu, la place du joueur autour de la table et son camp (son équipe au Jass).
   Un chiffre = { v, l } ; une barre = { l, n, of }. */
import { totals, winners, ranking } from '../core/scoring.js';
import { scoreEntry } from './skull-king/scoring.js';
import * as SJ from './skyjo/scoring.js';
import * as P from './president/scoring.js';
import * as J from './jass/scoring.js';
import * as M from './menteur/scoring.js';
import * as B from './blackjack/scoring.js';
import * as F from './flechettes/scoring.js';
import { isScores } from './shared/sips.js';

const sum = l => l.reduce((a, b) => a + b, 0);
const avg = l => Math.round(sum(l) / l.length * 10) / 10;
const pct = (n, of) => `${Math.round(n / of * 100)}\u202f%`;
const s = (n, one, many) => (Math.abs(n) > 1 ? many : one);
const winsOf = t => (typeof t.mod.wins === 'function' ? t.mod.wins(t.g) : !!t.mod.wins);
/** Chaque manche de chaque partie : { R, g, i, side, r }. */
const each = list => list.flatMap(t => t.g.rounds.map((R, r) => ({ R, r, ...t })));

/** Les parties terminées d'un joueur à un jeu, la plus récente d'abord ; `rows` = le classement de la partie. */
export function gamesOf(db, getMod, id, key) {
  return db.games.flatMap(g => {
    const i = g.playerIds.indexOf(id), mod = getMod(g.gameId);
    if (i < 0 || g.status !== 'done' || !mod || mod.free || (mod.statKey ? mod.statKey(g) : g.gameId) !== key) return [];
    const side = mod.sideOf ? mod.sideOf(g, i) : i;
    try {
      const rows = ranking(mod, g);
      return [{ g, mod, i, side, total: totals(mod, g)[side], won: winners(mod, g).includes(side), place: rows.find(r => r.i === side).rank, of: rows.length }];
    } catch (e) { return []; }   // partie abîmée : ignorée
  }).sort((a, b) => (b.g.endedAt || b.g.startedAt || 0) - (a.g.endedAt || a.g.startedAt || 0));
}

/* Manches remportées seul, quand la manche a un gagnant : le plus de points, ou le moins. */
function roundsWon(list, low) {
  const pts = each(list).map(x => ({ p: x.mod.roundPoints(x.g, x.r), i: x.side }));
  const won = pts.filter(({ p, i }) => p.every((v, k) => k === i || (low ? p[i] < v : p[i] > v))).length;
  return { won, n: pts.length, mine: pts.map(({ p, i }) => p[i]) };
}
const wonTile = (won, n) => ({ v: pct(won, n), l: `manches gagnées · ${won}\u00a0sur\u00a0${n}` });

function wins(list) {
  const all = each(list), won = all.filter(x => x.R.win === x.i).length;
  let best = 0;
  list.forEach(t => { let run = 0; t.g.rounds.forEach(R => { run = R.win === t.i ? run + 1 : 0; best = Math.max(best, run); }); });
  return all.length ? { tiles: [wonTile(won, all.length), { v: best, l: s(best, 'manche gagnée d’affilée', 'manches gagnées d’affilée') }] } : {};
}

const BY_GAME = {
  'skull-king'(list) {
    const all = each(list).map(({ R, g, i }) => ({ e: R.e[i], s: scoreEntry(R.e[i], R.cards, g.options) }));
    const n = all.length, exact = all.filter(x => x.s.exact).length, over = all.filter(x => (x.e.tricks || 0) > (x.e.bid || 0)).length;
    const zero = all.filter(x => !x.e.bid), z = zero.filter(x => x.s.exact).length, best = Math.max(...all.map(x => x.s.pts));
    return {
      tiles: [{ v: pct(exact, n), l: `mises exactes · ${exact}\u00a0sur\u00a0${n}` },
        ...(zero.length ? [{ v: pct(z, zero.length), l: `mises à zéro réussies · ${z}\u00a0sur\u00a0${zero.length}` }] : []),
        { v: best, l: 'points, meilleure manche' }],
      bars: { title: 'Ses mises', rows: [{ l: 'Exacte', n: exact, of: n }, { l: 'Trop de plis', n: over, of: n }, { l: 'Pas assez de plis', n: n - exact - over, of: n }] }
    };
  },
  skyjo(list) {
    const { won, n, mine } = roundsWon(list, true), closed = each(list).filter(x => x.R.closer === x.i), bad = closed.filter(x => SJ.isDoubled(x.R)).length;
    return { tiles: [wonTile(won, n), { v: avg(mine), l: 'points par manche en moyenne' }, { v: Math.min(...mine), l: 'points, meilleure manche' },
      { v: closed.length, l: s(closed.length, 'manche fermée en premier', 'manches fermées en premier') },
      { v: bad, l: s(bad, 'score doublé en fermant', 'scores doublés en fermant') }] };
  },
  president(list) {
    const c = { p: 0, vp: 0, n: 0, vtdc: 0, tdc: 0 }, all = each(list).filter(({ R, g }) => P.checkRound(R, g.playerIds.length).ok);
    all.forEach(({ R, g, i }) => { c[P.roleOf(R.order.indexOf(i), g.playerIds.length)]++; });
    const n = all.length;
    // un rôle qui n'existait à aucune de ses tables n'a pas sa ligne
    const seen = new Set(all.flatMap(({ R }) => R.order.map((_, k) => P.roleOf(k, R.order.length))));
    return n ? { bars: { title: 'Ses rôles', rows: Object.keys(c).filter(k => seen.has(k)).map(k => ({ l: P.ROLE_LABEL[k], n: c[k], of: n })) } } : {};
  },
  jass(list) {
    const v = t => t.g.options.variant || 'schieber', diff = each(list.filter(t => v(t) === 'diff')), team = each(list.filter(t => v(t) !== 'diff'));
    const match = team.filter(({ R, side, ...t }) => (v(t) === 'coiffeur' ? R.match && R.team === side : R.match === side)).length;
    const weis = sum(team.map(({ R, side }) => (R.weis ? R.weis[side] || 0 : 0)));
    const gaps = diff.map(({ R, i }) => Math.abs((R.pred[i] || 0) - (R.pts[i] || 0))), exact = gaps.filter(x => !x).length;
    return { tiles: [...(team.length ? [{ v: match, l: s(match, 'Match réussi', 'Matchs réussis') }] : []), ...(weis ? [{ v: weis, l: 'points de Weis' }] : []),
      ...(gaps.length ? [{ v: pct(exact, gaps.length), l: `annonces exactes · ${exact}\u00a0sur\u00a0${gaps.length}` }, { v: avg(gaps), l: 'points d’écart en moyenne' }] : [])] };
  },
  menteur(list) {
    const all = each(list), won = all.filter(x => M.roundWinner(x.R) === x.i).length, left = all.map(x => M.roundPoints(x.R)[x.i]);
    return { tiles: [wonTile(won, all.length), { v: avg(left), l: 'cartes en main en moyenne' }, { v: Math.max(...left), l: 'cartes, pire manche' }] };
  },
  blackjack(list) {
    const hands = each(list).flatMap(({ R, i }) => R.e[i].hands).filter(h => h.bet > 0 && h.result), n = hands.length;
    const nets = each(list).map(({ R, g, i }) => B.roundNets(R, g.options)[i]);
    return n ? {
      tiles: [{ v: n, l: s(n, 'main jouée', 'mains jouées') }, { v: Math.max(...nets), l: 'jetons, meilleure manche' }],
      bars: { title: 'Ses mains', rows: [['win', 'Gagnées'], ['bj', 'Blackjacks'], ['push', 'Égalités'], ['lose', 'Perdues'], ['surrender', 'Abandons']]
        .map(([k, l]) => ({ l, n: hands.filter(h => h.result === k).length, of: n })).filter(b => b.n || b.l !== 'Abandons') }
    } : {};
  },
  flechettes(list) {
    const v = [], darts = [];
    list.forEach(({ g, i }) => {
      const { pts } = F.playAll(g.rounds, +g.options.start, g.options.out === 'double', g.playerIds.length);
      g.rounds.forEach((R, r) => { if (R.d[i].length) { v.push(pts[r][i]); darts.push(...R.d[i]); } });
    });
    const t = darts.filter(d => d[0] === 'T').length, miss = darts.filter(d => d === '0').length;
    return v.length ? { tiles: [{ v: avg(v), l: 'points par volée en moyenne' }, { v: Math.max(...v), l: 'points, meilleure volée' },
      { v: t, l: s(t, 'triple touché', 'triples touchés') }, { v: miss, l: s(miss, 'fléchette ratée', 'fléchettes ratées') }] } : {};
  },
  libre(list) {
    const low = list[0].g.options.winner === 'low', { won, n, mine } = roundsWon(list, low);
    return n ? { tiles: [...(list[0].g.playerIds.length > 1 ? [wonTile(won, n)] : []), { v: avg(mine), l: 'points par manche en moyenne' },
      { v: low ? Math.min(...mine) : Math.max(...mine), l: 'points, meilleure manche' }] } : {};
  },
  purple(list) {
    const all = each(list).filter(x => x.R.ok), ok = sum(all.map(x => x.R.ok[x.i])), lost = all.filter(x => x.R.loser === x.i).length, best = Math.max(0, ...all.map(x => x.R.best[x.i])), pu = sum(all.map(x => x.R.purple[x.i]));
    return { tiles: [...(ok + lost ? [{ v: pct(ok, ok + lost), l: `bonnes réponses · ${ok}\u00a0sur\u00a0${ok + lost}` }] : []), { v: best, l: s(best, 'bonne réponse d’affilée', 'bonnes réponses d’affilée') }, { v: pu, l: s(pu, 'purple réussi', 'purples réussis') }] };
  },
  pyramide(list) {
    const c = each(list).flatMap(({ R, i }) => (R.claims || []).filter(x => x.from === i)), given = sum(c.filter(x => x.res !== 'bluff').map(x => x.sips));
    const bluffs = c.filter(x => !x.truth), ok = bluffs.filter(x => x.res === 'drink').length;
    return { tiles: [{ v: given, l: s(given, 'gorgée donnée', 'gorgées données') }, ...(bluffs.length ? [{ v: pct(ok, bluffs.length), l: `bluffs réussis · ${ok}\u00a0sur\u00a0${bluffs.length}` }] : [])] };
  }
};

/** « Juste les gorgées » : combien on boit par tour, et combien de tours on passe au sec. */
function sipsOnly(list) {
  const mine = each(list).map(x => x.R.sips[x.i] || 0), dry = mine.filter(v => !v).length;
  return { tiles: [{ v: avg(mine), l: 'gorgées par tour en moyenne' }, { v: Math.max(...mine), l: s(Math.max(...mine), 'gorgée d’un coup, au plus', 'gorgées d’un coup, au plus') },
    { v: pct(dry, mine.length), l: `tours sans boire · ${dry}\u00a0sur\u00a0${mine.length}` }] };
}

/** Les chiffres propres au jeu : { tiles, bars }. Un jeu noté des deux façons (« qui gagne » ou aux points) garde la plus jouée. */
export function gameStats(all) {
  const none = { tiles: [], bars: null }, list = all.filter(t => t.g.rounds.length);
  if (!list.length) return none;
  const w = list.filter(winsOf), rest = list.filter(t => !winsOf(t)), bare = rest.filter(t => isScores(t.g.options)), plain = bare.length > rest.length / 2;
  const pts = plain ? bare : rest.filter(t => !isScores(t.g.options)), own = plain ? sipsOnly : BY_GAME[list[0].g.gameId];
  try { return { ...none, ...(w.length > pts.length || !pts.length ? wins(w) : own ? own(pts) : {}) }; } catch (e) { return none; }
}
