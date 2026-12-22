/* Championnat : un groupe de joueurs suivi sur une année civile, tous jeux confondus.
   Une partie compte si elle s'est terminée dans l'année, si elle désigne un gagnant (ni jeu à boire ni
   cartes Tournée) et si au moins deux membres du groupe y ont joué — ou tout le groupe, au choix.
   Le classement se fait au nombre de victoires ; à égalité, le meilleur taux de victoire passe devant.
   Une égalité dans une partie donne la victoire à chaque ex æquo, comme dans les statistiques des joueurs.
   Rien n'est stocké : tout se recalcule à partir des parties. getMod(gameId) → module de jeu. */
import { totals, winners } from './scoring.js';

const DAY = 864e5;

/** Bornes de l'année, heure locale : [1er janvier, 1er janvier suivant[. */
export function yearSpan(year) { return [new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime()]; }

/** Année proposée pour un nouveau championnat : la suivante à partir de décembre. */
export const defaultYear = (now = Date.now()) => { const d = new Date(now); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); };

/** Où en est l'année : à venir (jours avant le début), en cours (jours restants, aujourd'hui compris) ou terminée. */
export function phase(year, now = Date.now()) {
  const [a, b] = yearSpan(year);
  if (now < a) return { state: 'soon', days: Math.ceil((a - now) / DAY) };
  if (now < b) return { state: 'live', days: Math.ceil((b - now) / DAY) };
  return { state: 'over', days: 0 };
}

/** Membres encore présents dans la liste des joueurs, dans l'ordre choisi. */
export const membersOf = (db, champ) => champ.playerIds.filter(id => db.players.some(p => p.id === id));

/**
 * Parties comptées, de la plus ancienne à la plus récente :
 * [{ g, at, present: [membres qui ont joué], won: [membres gagnants], key, label }]
 */
export function champGames(db, champ, getMod) {
  const [a, b] = yearSpan(champ.year), ids = membersOf(db, champ);
  const need = champ.all ? ids.length : Math.min(2, ids.length);
  const out = [];
  if (ids.length < 2) return out;
  for (const g of db.games) {
    if (g.status !== 'done' || !g.rounds.length) continue;
    const at = g.endedAt || g.startedAt || 0;
    if (at < a || at >= b) continue;
    const mod = getMod(g.gameId);
    if (!mod || mod.free || mod.kind === 'drink') continue;
    const present = ids.filter(id => g.playerIds.includes(id));
    if (present.length < need) continue;
    let w;
    try { totals(mod, g); w = winners(mod, g); } catch (e) { continue; }   // partie abîmée : ignorée
    const won = present.filter(id => { const i = g.playerIds.indexOf(id); return w.includes(mod.sideOf ? mod.sideOf(g, i) : i); });
    out.push({ g, at, present, won, key: mod.statKey ? mod.statKey(g) : g.gameId, label: mod.title ? mod.title(g) : mod.name });
  }
  return out.sort((x, y) => x.at - y.at);
}

/**
 * Classement et statistiques du championnat.
 * rows : [{ id, wins, played, rate, streak (en cours), best (meilleure série), rank }], du premier au dernier.
 * race : victoires cumulées de chaque membre après 0, 1, 2… parties comptées (ordre des membres).
 * byGame : [{ key, label, played, plays: { id → parties }, wins: { id → victoires } }], du jeu le plus joué au moins joué.
 */
export function standings(db, champ, getMod) {
  const games = champGames(db, champ, getMod), ids = membersOf(db, champ);
  const rows = ids.map(id => ({ id, wins: 0, played: 0, streak: 0, best: 0 }));
  const row = new Map(rows.map(r => [r.id, r]));
  const race = ids.map(() => [0]);
  const byKey = new Map();
  for (const e of games) {
    const k = byKey.get(e.key) || { key: e.key, label: e.label, played: 0, plays: {}, wins: {} };
    k.played++; k.label = e.label; byKey.set(e.key, k);
    for (const id of e.present) {
      const r = row.get(id); r.played++; k.plays[id] = (k.plays[id] || 0) + 1;
      if (e.won.includes(id)) { r.wins++; r.streak++; r.best = Math.max(r.best, r.streak); k.wins[id] = (k.wins[id] || 0) + 1; }
      else r.streak = 0;
    }
    ids.forEach((id, i) => race[i].push(row.get(id).wins));
  }
  rows.forEach(r => { r.rate = r.played ? r.wins / r.played : 0; });
  const order = (x, y) => y.wins - x.wins || y.rate - x.rate;
  rows.sort((x, y) => order(x, y) || ids.indexOf(x.id) - ids.indexOf(y.id));
  rows.forEach((r, k) => { r.rank = k > 0 && !order(r, rows[k - 1]) ? rows[k - 1].rank : k + 1; });
  const byGame = [...byKey.values()].sort((x, y) => y.played - x.played || x.label.localeCompare(y.label, 'fr'));
  return { games, rows, race, byGame, members: ids };
}
