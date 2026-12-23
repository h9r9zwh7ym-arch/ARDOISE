/* Comparer deux joueurs, tous jeux confondus.
   Face-à-face : sur les parties terminées qu'ils ont jouées ensemble (au moins une manche, un gagnant :
   ni jeu à boire ni Tournée), qui a fini devant l'autre d'après le classement du jeu, départage compris.
   Deux coéquipiers (Jass par équipes) ne s'affrontent pas : la partie est comptée « en équipe ».
   Côte à côte : les statistiques de chacun sur toutes ses parties, celles de sa fiche.
   Rien n'est stocké : tout se recalcule à partir des parties. getMod(gameId) → module de jeu. */
import { ranking, winners, playerStats, recentPlayers } from './scoring.js';

const when = g => g.endedAt || g.startedAt || 0;

/** Résultat d'une partie qui compte (rang et victoire de chaque camp), sinon null. */
function result(g, getMod) {
  if (g.status !== 'done' || !g.rounds.length) return null;
  const mod = getMod(g.gameId);
  if (!mod || mod.free || mod.kind === 'drink') return null;
  try {
    const rank = new Map(ranking(mod, g).map(r => [r.i, r.rank]));
    return { mod, rank, won: winners(mod, g), side: i => (mod.sideOf ? mod.sideOf(g, i) : i) };
  } catch (e) { return null; }   // partie abîmée : ignorée
}

/**
 * Face-à-face de a et b, puis leurs statistiques côte à côte.
 * { together, ahead: [a, b], ties, team, wins: [a, b], byGame: [{ key, label, played, ahead, ties, team }],
 *   games: [parties, de la plus récente à la plus ancienne], stats: [playerStats de a, de b] }
 */
export function compare(db, getMod, a, b) {
  const out = { together: 0, ahead: [0, 0], ties: 0, team: 0, wins: [0, 0], byGame: [], games: [],
    stats: [playerStats(db, getMod, a), playerStats(db, getMod, b)] };
  const byKey = new Map();
  for (const g of db.games) {
    const ia = g.playerIds.indexOf(a), ib = g.playerIds.indexOf(b);
    if (a === b || ia < 0 || ib < 0) continue;
    const r = result(g, getMod);
    if (!r) continue;
    const key = r.mod.statKey ? r.mod.statKey(g) : g.gameId;
    let e = byKey.get(key);
    if (!e) byKey.set(key, e = { key, label: r.mod.title ? r.mod.title(g) : r.mod.name, played: 0, ahead: [0, 0], ties: 0, team: 0 });
    const sa = r.side(ia), sb = r.side(ib);
    out.together++; e.played++; out.games.push(g);
    if (r.won.includes(sa)) out.wins[0]++;
    if (r.won.includes(sb)) out.wins[1]++;
    if (sa === sb) { out.team++; e.team++; continue; }
    const x = r.rank.get(sa), y = r.rank.get(sb);
    if (x === y) { out.ties++; e.ties++; } else { const k = x < y ? 0 : 1; out.ahead[k]++; e.ahead[k]++; }
  }
  out.byGame = [...byKey.values()].sort((x, y) => y.played - x.played || x.label.localeCompare(y.label, 'fr'));
  out.games.sort((x, y) => when(y) - when(x));
  return out;
}

/**
 * Les autres joueurs, pour choisir à qui comparer a : [{ id, together, at }], ceux avec qui il a le plus
 * joué d'abord, puis la partie ensemble la plus récente, puis les habitués (ordre de recentPlayers).
 */
export function opponents(db, getMod, a) {
  const n = {}, at = {};
  for (const g of db.games) {
    if (!g.playerIds.includes(a) || !result(g, getMod)) continue;
    for (const id of g.playerIds) if (id !== a) { n[id] = (n[id] || 0) + 1; at[id] = Math.max(at[id] || 0, when(g)); }
  }
  return recentPlayers(db).filter(p => p.id !== a)
    .map(p => ({ id: p.id, together: n[p.id] || 0, at: at[p.id] || 0 }))
    .sort((x, y) => y.together - x.together || y.at - x.at);
}
