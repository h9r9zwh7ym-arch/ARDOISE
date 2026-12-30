/* Mémoire de « Tournée » (pure, testée). Rien à part à enregistrer : chaque tournée jouée garde ses cartes et ses joueurs.
   Une carte est « déjà vue » par une table si au moins deux de ses joueurs l'ont eue, ensemble ou non :
   avec d'autres amis, les cartes reviennent donc d'elles-mêmes. Supprimer une partie fait oublier ses cartes. */
import { esc } from '../../core/ui.js';

const played = games => games.filter(g => g.gameId === 'tournee' && g.st && Array.isArray(g.st.shown));

/**
 * Cartes déjà vues par la table `ids` : id → rang. Plus le rang est grand, plus la carte attend :
 * d'abord celles qu'une plus petite part de la table connaît, puis les plus anciennes.
 */
export function seenBy(games, ids) {
  const cards = new Map();
  played(games).forEach(g => {
    const here = ids.filter(id => g.playerIds.includes(id));
    if (!here.length) return;
    g.st.shown.forEach(c => {
      if (c.t === 'end') return;
      const k = cards.get(c.id) || { who: new Set(), at: 0 };
      here.forEach(id => k.who.add(id)); k.at = Math.max(k.at, g.startedAt || 0);
      cards.set(c.id, k);
    });
  });
  const out = new Map();
  cards.forEach((k, id) => { if (k.who.size > 1) out.set(id, Math.round(k.who.size / ids.length * 100) * 1e13 + k.at); });
  return out;
}

const WEEK = 7 * 864e5;
/** Souvenirs possibles : questions posées à quelqu'un (`mine`), et sujets sur lesquels on a voté. */
const MINE = ['filtre', 'ouinon'], OURS = ['debat', 'curseur', 'flag'];

/**
 * Cartes d'une soirée passée à ramener dans celle-ci : { id, at, a, b }. Pour une question, `a` y avait répondu
 * et `b` était là (places à la table) ; pour un vote, au moins deux joueurs y étaient. `ok(id)` : carte permise ce soir.
 */
export function souvenirs({ games, players }, ids, max, ok = () => true, rnd = Math.random, now = Date.now()) {
  const names = new Map(players.map(p => [esc(p.name), p.id])), last = new Map(), used = new Set();
  played(games).forEach(g => {
    const here = ids.filter(id => g.playerIds.includes(id));
    if (here.length < 2) return;
    // trop frais, ou déjà revenu une fois : pas de souvenir
    const old = now - g.startedAt >= WEEK;
    g.st.shown.forEach(c => {
      if (!old || c.t === 'souvenir') { used.add(c.id); return; }
      const mine = MINE.includes(c.t);
      if (!mine && !OURS.includes(c.t) || !ok(c.id) || (last.get(c.id) || { at: 0 }).at > g.startedAt) return;
      let a = 0, b = 1;
      if (mine) {
        // le premier prénom de la carte est celui du joueur interrogé
        const m = /<b>([^<]*)<\/b>/.exec(c.html), id = m && names.get(m[1]), others = here.filter(x => x !== id);
        if (!here.includes(id) || !others.length) return;
        a = ids.indexOf(id); b = ids.indexOf(others[Math.floor(rnd() * others.length)]);
      }
      last.set(c.id, { id: c.id, at: g.startedAt, a, b, mine });
    });
  });
  // un peu des deux : on alterne questions et votes
  const all = [...last.values()].filter(m => !used.has(m.id)).map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const q = all.filter(m => m.mine), v = all.filter(m => !m.mine), out = [];
  while (out.length < max && (q.length || v.length)) out.push((out.length % 2 ? v.shift() || q.shift() : q.shift() || v.shift()));
  return out.map(({ mine, ...m }) => m);
}
