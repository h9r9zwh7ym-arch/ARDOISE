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
