/* Le carnet de joueurs : reconnaître un nom, chercher, réunir deux fiches de la même personne. */

/** Un nom sans accents ni majuscules, pour comparer : « Inès » et « ines » sont la même personne. */
export const flatName = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Le joueur qui porte ce nom : écrit pareil d'abord, sinon à un accent ou une majuscule près. */
export function sameName(players, name) {
  const low = String(name || '').trim().toLowerCase(), flat = flatName(name);
  return flat ? players.find(p => p.name.toLowerCase() === low) || players.find(p => flatName(p.name) === flat) || null : null;
}

/** Les joueurs dont un mot du nom commence par `q` ; tous si `q` est vide. */
export function findPlayers(players, q) {
  const f = flatName(q);
  return f ? players.filter(p => ` ${flatName(p.name).replace(/-/g, ' ')}`.includes(` ${f.replace(/-/g, ' ')}`)) : players;
}

export const byName = (a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });

/* Une teinte par joueur, en degrés, les plus éloignées d'abord. Pas d'ocre : il est réservé à celui qui mène. */
export const HUES = [210, 345, 165, 270, 15, 130, 310, 190, 240, 80];
/** La teinte de ce joueur, ou d'une équipe (« Léa et Hugo » : celle du premier). Qui n'en a pas reçoit la moins portée, et la garde. */
export function hueOf(players, name) {
  const p = players.find(x => x.name === name) || players.find(x => x.name === String(name).split(' et ')[0]);
  if (!p) return null;
  const ok = x => Number.isInteger(x.hue) && x.hue >= 0 && x.hue < HUES.length;
  if (!ok(p)) {
    const worn = HUES.map((_, h) => players.filter(x => ok(x) && x.hue === h).length);
    players.filter(x => !ok(x)).forEach(x => { x.hue = worn.indexOf(Math.min(...worn)); worn[x.hue]++; });
  }
  return HUES[p.hue];
}

/** Les joueurs du carnet, sans ceux qu'on a supprimés. */
export const people = db => db.players.filter(p => !p.gone);
/** Supprime un joueur ; rend de quoi annuler. S'il a joué, sa fiche reste cachée : les parties des autres gardent son nom et leurs scores. */
export function removePlayer(db, id) {
  const at = db.players.findIndex(p => p.id === id), p = db.players[at];
  if (!p) return null;
  if ([...db.games, ...db.championships].some(x => x.playerIds.includes(id))) { p.gone = true; return () => { delete p.gone; }; }
  db.players.splice(at, 1);
  return () => { db.players.splice(Math.min(at, db.players.length), 0, p); };
}

/** Ont-ils déjà joué l'un contre l'autre ? Alors ce sont deux personnes. */
export const metInGame = (db, a, b) => db.games.some(g => g.playerIds.includes(a) && g.playerIds.includes(b));

/** Les parties et championnats de `from` passent à `to`, puis sa fiche disparaît. Rend de quoi annuler, ou null si c'est impossible. */
export function mergePlayers(db, from, to) {
  const p = db.players.find(x => x.id === from);
  if (!p || from === to || !db.players.some(x => x.id === to) || metInGame(db, from, to)) return null;
  const at = db.players.indexOf(p), lists = [...db.games, ...db.championships].filter(x => x.playerIds.includes(from)).map(x => ({ x, was: x.playerIds }));
  lists.forEach(({ x, was }) => { x.playerIds = [...new Set(was.map(id => (id === from ? to : id)))]; });
  db.players.splice(at, 1);
  return () => { lists.forEach(({ x, was }) => { x.playerIds = was; }); db.players.splice(Math.min(at, db.players.length), 0, p); };
}
