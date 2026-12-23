import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, opponents } from '../src/core/compare.js';
import { emptyDb } from '../src/core/store.js';

/* Jeux factices : points de chaque manche donnés tels quels. */
const MODS = {
  high: { name: 'Haut', winner: 'highest', roundPoints: (g, r) => g.rounds[r].pts },
  low: { name: 'Bas', winner: 'lowest', roundPoints: (g, r) => g.rounds[r].pts },
  // en équipes : joueurs 0 et 2 contre 1 et 3
  team: { name: 'Équipes', winner: 'highest', sideCount: () => 2, sideOf: (g, i) => i % 2, roundPoints: (g, r) => g.rounds[r].pts },
  // départage propre au jeu : le camp 1 gagne, même avec moins de points (comme le Schieber)
  schieber: { name: 'Schieber', winner: 'highest', sideCount: () => 2, sideOf: (g, i) => i % 2, decideWinners: () => [1], roundPoints: (g, r) => g.rounds[r].pts },
  drink: { name: 'À boire', kind: 'drink', winner: 'highest', roundPoints: (g, r) => g.rounds[r].pts },
  free: { name: 'Cartes', free: true, winner: 'highest', roundPoints: () => [] },
  broken: { name: 'Abîmé', winner: 'highest', roundPoints: () => { throw new Error('manche illisible'); } },
  named: { name: 'Autre jeu', winner: 'highest', statKey: g => `libre:${g.options.name.toLowerCase()}`, title: g => g.options.name, roundPoints: (g, r) => g.rounds[r].pts }
};
const getMod = id => MODS[id] || null;

function world(names = ['Ana', 'Bob', 'Cid', 'Dom', 'Eve']) {
  const db = emptyDb();
  db.players = names.map((n, k) => ({ id: n, name: n, createdAt: k }));
  let k = 0;
  const add = (gameId, playerIds, pts, ended = 1000 + k, extra = {}) => {
    const g = { id: `g${++k}`, gameId, status: 'done', startedAt: ended - 100, endedAt: ended, playerIds, options: {},
      rounds: [{ pts }], cur: 1, dealer: 0, ...extra };
    db.games.push(g); return g;
  };
  return { db, add };
}

test('compare : seules les parties terminées, avec une manche et un gagnant, réunissant les deux', () => {
  const { db, add } = world();
  const g1 = add('high', ['Ana', 'Bob'], [10, 5], 1000);
  add('high', ['Ana', 'Bob'], [10, 5], 1100, { status: 'playing', endedAt: null });   // en cours
  add('high', ['Ana', 'Bob'], [10, 5], 1200, { rounds: [] });                         // aucune manche jouée
  add('drink', ['Ana', 'Bob'], [3, 1], 1300);                                         // jeu à boire
  add('free', ['Ana', 'Bob'], [], 1400);                                              // Tournée
  add('broken', ['Ana', 'Bob'], [1, 2], 1500);                                        // partie abîmée
  add('high', ['Ana', 'Cid'], [10, 5], 1600);                                         // Bob absent
  const g8 = add('low', ['Cid', 'Bob', 'Ana'], [3, 2, 1], 1700);
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.equal(c.together, 2);
  assert.deepEqual(c.games.map(g => g.id), [g8.id, g1.id]);
  assert.deepEqual(c.ahead, [2, 0]);
});

test('compare : devant l’autre et égalités, dans les deux sens de classement', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [10, 5]);                          // Ana devant
  add('low', ['Ana', 'Bob'], [10, 5]);                           // le plus petit total gagne : Bob devant
  add('high', ['Ana', 'Bob'], [7, 7]);                           // égalité
  add('high', ['Cid', 'Ana', 'Dom', 'Bob'], [9, 8, 7, 1]);       // Ana 2e, Bob 4e : Ana devant
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.deepEqual({ together: c.together, ahead: c.ahead, ties: c.ties, team: c.team }, { together: 4, ahead: [2, 1], ties: 1, team: 0 });
});

test('compare : en équipe à part, adversaires comptés', () => {
  const { db, add } = world();
  add('team', ['Ana', 'Cid', 'Bob', 'Dom'], [10, 5]);   // Ana et Bob dans le camp 0 : coéquipiers, et gagnants
  add('team', ['Ana', 'Bob', 'Cid', 'Dom'], [3, 8]);    // Ana camp 0, Bob camp 1 qui gagne
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.deepEqual({ together: c.together, ahead: c.ahead, ties: c.ties, team: c.team, wins: c.wins },
    { together: 2, ahead: [0, 1], ties: 0, team: 1, wins: [1, 2] });
});

test('compare : le départage du jeu décide (Schieber)', () => {
  const { db, add } = world();
  add('schieber', ['Ana', 'Bob', 'Cid', 'Dom'], [150, 100]);   // Ana a plus de points, mais le camp de Bob gagne
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.deepEqual({ ahead: c.ahead, ties: c.ties, wins: c.wins }, { ahead: [0, 1], ties: 0, wins: [0, 1] });
});

test('compare : victoires ensemble, par jeu, dernières parties', () => {
  const { db, add } = world();
  const t3 = add('named', ['Bob', 'Ana'], [2, 6], 3000, { options: { name: 'Tarot' } });   // Ana devant
  const t1 = add('high', ['Ana', 'Bob', 'Cid'], [9, 9, 3], 1000);                         // égalité en tête : deux victoires
  const t5 = add('high', ['Ana', 'Bob'], [1, 2], 5000);                                   // Bob devant
  const t2 = add('named', ['Ana', 'Bob'], [5, 8], 2000, { options: { name: 'Tarot' } });   // Bob devant
  const t4 = add('named', ['Ana', 'Bob'], [1, 0], 4000, { options: { name: 'Belote' } });  // Ana devant
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.deepEqual(c.wins, [3, 3]);
  assert.deepEqual(c.byGame, [
    { key: 'high', label: 'Haut', played: 2, ahead: [0, 1], ties: 1, team: 0 },
    { key: 'libre:tarot', label: 'Tarot', played: 2, ahead: [1, 1], ties: 0, team: 0 },
    { key: 'libre:belote', label: 'Belote', played: 1, ahead: [1, 0], ties: 0, team: 0 }
  ]);
  assert.deepEqual(c.games.map(g => g.id), [t5.id, t4.id, t3.id, t2.id, t1.id]);
});

test('compare : symétrique', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [10, 5]);
  add('high', ['Ana', 'Bob'], [10, 5]);
  add('high', ['Ana', 'Bob'], [1, 5]);
  add('high', ['Ana', 'Bob'], [5, 5]);
  add('team', ['Ana', 'Cid', 'Bob', 'Dom'], [10, 5]);
  const ab = compare(db, getMod, 'Ana', 'Bob'), ba = compare(db, getMod, 'Bob', 'Ana');
  assert.deepEqual({ ahead: ab.ahead, ties: ab.ties, team: ab.team, wins: ab.wins }, { ahead: [2, 1], ties: 1, team: 1, wins: [4, 3] });
  assert.deepEqual({ ahead: ba.ahead, ties: ba.ties, team: ba.team, wins: ba.wins }, { ahead: [1, 2], ties: 1, team: 1, wins: [3, 4] });
});

test('compare : côte à côte, chacun sur toutes ses parties ; joueur sans partie', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [10, 5]);    // Ana gagne
  add('high', ['Ana', 'Cid'], [1, 9]);     // Ana perd, sans Bob
  add('high', ['Ana', 'Dom'], [9, 1]);     // Ana gagne, sans Bob
  add('drink', ['Ana', 'Bob'], [4, 2]);    // jeu à boire : hors statistiques
  const c = compare(db, getMod, 'Ana', 'Bob');
  assert.deepEqual([c.stats[0].played, c.stats[0].wins, c.stats[0].winRate], [3, 2, 67]);
  assert.deepEqual([c.stats[1].played, c.stats[1].wins, c.stats[1].winRate], [1, 0, 0]);
  const e = compare(db, getMod, 'Ana', 'Eve');
  assert.deepEqual({ together: e.together, ahead: e.ahead, games: e.games, byGame: e.byGame, played: e.stats[1].played },
    { together: 0, ahead: [0, 0], games: [], byGame: [], played: 0 });
});

test('opponents : partenaires fréquents, puis récents, puis les autres', () => {
  const { db, add } = world(['Ana', 'Bob', 'Cid', 'Dom', 'Eve', 'Fay']);
  add('high', ['Ana', 'Bob'], [1, 2], 1000);
  add('high', ['Ana', 'Bob'], [1, 2], 2000);
  add('high', ['Ana', 'Cid'], [1, 2], 3000);
  add('high', ['Cid', 'Ana'], [1, 2], 4000);
  add('high', ['Dom', 'Ana'], [1, 2], 5000);
  add('drink', ['Ana', 'Dom'], [1, 2], 6000);   // ne compte pas
  // Eve et Fay n'ont jamais joué : la plus récemment ajoutée d'abord (Fay)
  assert.deepEqual(opponents(db, getMod, 'Ana'), [
    { id: 'Cid', together: 2, at: 4000 },
    { id: 'Bob', together: 2, at: 2000 },
    { id: 'Dom', together: 1, at: 5000 },
    { id: 'Fay', together: 0, at: 0 },
    { id: 'Eve', together: 0, at: 0 }
  ]);
});
