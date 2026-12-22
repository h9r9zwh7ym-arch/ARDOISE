import { test } from 'node:test';
import assert from 'node:assert/strict';
import { champGames, standings, phase, defaultYear, yearSpan, membersOf } from '../src/core/championship.js';
import { emptyDb, migrate, parseBackup } from '../src/core/store.js';
import { getGame } from '../src/games/registry.js';

/* Jeux factices : points de chaque manche donnés tels quels. */
const MODS = {
  high: { name: 'Haut', winner: 'highest', roundPoints: (g, r) => g.rounds[r].pts },
  low: { name: 'Bas', winner: 'lowest', roundPoints: (g, r) => g.rounds[r].pts },
  // en équipes : joueurs 0 et 2 contre 1 et 3
  team: { name: 'Équipes', winner: 'highest', sideCount: () => 2, sideOf: (g, i) => i % 2, roundPoints: (g, r) => g.rounds[r].pts },
  drink: { name: 'À boire', kind: 'drink', winner: 'highest', roundPoints: (g, r) => g.rounds[r].pts },
  free: { name: 'Cartes', free: true, winner: 'highest', roundPoints: () => [] },
  broken: { name: 'Abîmé', winner: 'highest', roundPoints: () => { throw new Error('manche illisible'); } },
  named: { name: 'Autre jeu', winner: 'highest', statKey: g => `libre:${g.options.name.toLowerCase()}`, title: g => g.options.name, roundPoints: (g, r) => g.rounds[r].pts }
};
const getMod = id => MODS[id] || null;
const at = (y, m, d, h = 20) => new Date(y, m - 1, d, h).getTime();

function world() {
  const db = emptyDb();
  db.players = ['Ana', 'Bob', 'Cid', 'Dom', 'Eve'].map(n => ({ id: n, name: n, createdAt: 0 }));
  let k = 0;
  const add = (gameId, playerIds, pts, ended, extra = {}) => {
    const g = { id: `g${++k}`, gameId, status: 'done', startedAt: ended - 3600e3, endedAt: ended, playerIds, options: {},
      rounds: [{ pts }], cur: 1, dealer: 0, ...extra };
    db.games.push(g); return g;
  };
  return { db, add };
}
const champ = (extra = {}) => ({ id: 'c1', name: 'Championnat 2027', year: 2027, playerIds: ['Ana', 'Bob', 'Cid', 'Dom'], all: false, createdAt: 0, ...extra });

test('Championnat : seules les parties terminées de l’année, avec un gagnant, comptent', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [10, 5], at(2026, 12, 31, 23));              // fin 2026 : non
  const nye = add('high', ['Ana', 'Bob'], [10, 5], new Date(2027, 0, 1).getTime());   // 1er janvier, minuit pile : oui
  const late = add('high', ['Ana', 'Bob'], [1, 5], at(2027, 1, 1, 1), { startedAt: at(2026, 12, 31, 22) });   // commencée en 2026, finie en 2027 : oui
  add('high', ['Ana', 'Bob'], [10, 5], new Date(2028, 0, 1).getTime());    // 2028 : non
  add('high', ['Ana', 'Bob'], [10, 5], at(2027, 3, 1), { status: 'playing', endedAt: null });   // en cours : non
  add('drink', ['Ana', 'Bob'], [3, 1], at(2027, 3, 2));                    // jeu à boire : non
  add('free', ['Ana', 'Bob'], [], at(2027, 3, 3));                         // cartes Tournée : non
  add('broken', ['Ana', 'Bob'], [1, 2], at(2027, 3, 4));                   // partie abîmée : ignorée
  add('high', ['Ana', 'Bob'], [1, 2], at(2027, 3, 5), { rounds: [], cur: 0 });   // terminée sans manche : non
  add('gone', ['Ana', 'Bob'], [1, 2], at(2027, 3, 6));                     // jeu disparu : non
  const games = champGames(db, champ(), getMod);
  assert.deepEqual(games.map(e => e.g), [nye, late]);
  assert.deepEqual(games.map(e => e.won), [['Ana'], ['Bob']]);
});

test('Championnat : il faut deux membres à la table (ou tout le groupe, au choix)', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Eve'], [10, 5], at(2027, 2, 1));                    // un seul membre : non
  const two = add('high', ['Ana', 'Bob', 'Eve'], [1, 2, 9], at(2027, 2, 2));   // deux membres, l'invitée gagne
  const four = add('high', ['Dom', 'Cid', 'Bob', 'Ana'], [9, 1, 1, 1], at(2027, 2, 3));
  const loose = champGames(db, champ(), getMod);
  assert.deepEqual(loose.map(e => e.g), [two, four]);
  assert.deepEqual(loose[0].present, ['Ana', 'Bob']);
  assert.deepEqual(loose[0].won, []);                                      // victoire d'une joueuse hors du groupe
  assert.deepEqual(champGames(db, champ({ all: true }), getMod).map(e => e.g), [four]);
});

test('Championnat : égalité = victoire pour chacun, équipes = victoire pour les deux coéquipiers', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob', 'Cid'], [7, 7, 2], at(2027, 5, 1));
  add('low', ['Ana', 'Bob', 'Cid'], [7, 3, 9], at(2027, 5, 2));            // le plus petit score gagne
  add('team', ['Ana', 'Bob', 'Cid', 'Dom'], [100, 57], at(2027, 5, 3));     // Ana et Cid contre Bob et Dom
  const g = champGames(db, champ(), getMod);
  assert.deepEqual(g.map(e => e.won), [['Ana', 'Bob'], ['Bob'], ['Ana', 'Cid']]);
});

test('Championnat : classement aux victoires, puis au taux de victoire ; séries, course et détail par jeu', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [9, 1], at(2027, 1, 10));
  add('high', ['Ana', 'Bob', 'Cid'], [9, 1, 1], at(2027, 1, 11));
  add('named', ['Bob', 'Cid'], [1, 9], at(2027, 1, 12), { options: { name: 'Tarot' } });
  add('high', ['Ana', 'Bob', 'Cid'], [1, 9, 1], at(2027, 1, 13));
  add('named', ['Ana', 'Bob', 'Cid'], [1, 9, 1], at(2027, 1, 14), { options: { name: 'tarot' } });
  add('high', ['Ana', 'Cid'], [9, 1], at(2027, 1, 15));
  const s = standings(db, champ(), getMod);
  // Ana 3 victoires sur 5 (60 %), Bob 2 sur 5, Cid 1 sur 5, Dom aucune partie
  assert.deepEqual(s.rows.map(r => [r.id, r.wins, r.played, r.rank]), [['Ana', 3, 5, 1], ['Bob', 2, 5, 2], ['Cid', 1, 5, 3], ['Dom', 0, 0, 4]]);
  const ana = s.rows[0], bob = s.rows[1];
  assert.equal(ana.best, 2); assert.equal(ana.streak, 1);
  assert.equal(bob.best, 2); assert.equal(bob.streak, 2);                // absent de la dernière partie : sa série tient
  assert.deepEqual(s.race, [[0, 1, 2, 2, 2, 2, 3], [0, 0, 0, 0, 1, 2, 2], [0, 0, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 0, 0]]);
  // les deux parties de Tarot se regroupent sous le même jeu, quelle que soit la casse du nom
  assert.deepEqual(s.byGame.map(x => [x.key, x.played, x.wins]), [['high', 4, { Ana: 3, Bob: 1 }], ['libre:tarot', 2, { Cid: 1, Bob: 1 }]]);
  assert.deepEqual(s.byGame[1].plays, { Bob: 2, Cid: 2, Ana: 1 });
  // même nombre de victoires : le meilleur taux passe devant ; tout pareil : même rang
  const t = world();
  t.add('high', ['Ana', 'Bob'], [9, 1], at(2027, 2, 1));
  t.add('high', ['Ana', 'Bob'], [1, 9], at(2027, 2, 2));
  t.add('high', ['Cid', 'Dom'], [9, 1], at(2027, 2, 3));
  const u = standings(t.db, champ(), getMod);
  assert.deepEqual(u.rows.map(r => [r.id, r.rank]), [['Cid', 1], ['Ana', 2], ['Bob', 2], ['Dom', 4]]);
});

test('Championnat : un membre supprimé est ignoré ; moins de deux membres, rien ne compte', () => {
  const { db, add } = world();
  add('high', ['Ana', 'Bob'], [9, 1], at(2027, 4, 1));
  const c = champ({ playerIds: ['Ana', 'Zed', 'Bob'] });
  assert.deepEqual(membersOf(db, c), ['Ana', 'Bob']);
  assert.equal(standings(db, c, getMod).rows.length, 2);
  assert.deepEqual(champGames(db, champ({ playerIds: ['Ana', 'Zed'] }), getMod), []);
  // « tout le groupe » ne réclame pas un joueur qui n'existe plus
  assert.equal(champGames(db, champ({ playerIds: ['Ana', 'Zed', 'Bob'], all: true }), getMod).length, 1);
});

test('Championnat : avec les vrais jeux (Skull King)', () => {
  const { db } = world();
  const SK = getGame('skull-king');
  const g = { id: 'sk', gameId: 'skull-king', status: 'done', startedAt: at(2027, 6, 1, 19), endedAt: at(2027, 6, 1, 21),
    playerIds: ['Ana', 'Bob', 'Cid'], format: 'dodo', options: SK.defaultOptions(), dealer: 0 };
  SK.setup(g);
  g.rounds[0].e[1].bid = 1; g.rounds[0].e[1].tricks = 1; g.rounds.length = 1; g.cur = 1;   // Bob +20, les autres +10
  db.games.push(g);
  const s = standings(db, champ(), getGame);
  assert.deepEqual(s.rows.filter(r => r.wins).map(r => r.id), ['Bob']);
  assert.equal(s.byGame[0].label, 'Skull King');
});

test('Championnat : début, jours restants, fin ; année proposée', () => {
  assert.deepEqual(phase(2027, at(2026, 12, 22, 12)), { state: 'soon', days: 10 });
  assert.deepEqual(phase(2027, new Date(2027, 0, 1).getTime()), { state: 'live', days: 365 });
  assert.deepEqual(phase(2027, at(2027, 12, 31, 18)), { state: 'live', days: 1 });
  assert.equal(phase(2027, new Date(2028, 0, 1).getTime()).state, 'over');
  assert.equal(defaultYear(at(2026, 12, 22)), 2027);
  assert.equal(defaultYear(at(2027, 3, 1)), 2027);
  const [a, b] = yearSpan(2027);
  assert.equal(new Date(a).getMonth(), 0); assert.equal(new Date(b).getFullYear(), 2028);
});

test('Championnats dans les données : vérifiés au chargement, gardés par la sauvegarde', () => {
  assert.deepEqual(emptyDb().championships, []);
  const raw = { players: [{ id: 'p1', name: 'Ana' }], games: [], championships: [
    { id: 'c1', name: '  ', year: 2027, playerIds: ['p1', 'p2', 'p1'], all: 1 },
    { id: 'c1', name: 'Doublon', year: 2027, playerIds: ['p1', 'p2'] },
    { id: 'c2', name: 'Sans année', playerIds: ['p1', 'p2'] },
    { id: 'c3', name: 'Joueurs illisibles', year: 2027, playerIds: 'p1' },
    'nimporte quoi',
    { id: 'c4', name: 'Les copains', year: 2028, playerIds: ['p1', 'p2'], createdAt: 5 }
  ] };
  const db = migrate(raw);
  assert.deepEqual(db.championships.map(c => [c.id, c.name, c.year, c.playerIds, c.all]),
    [['c1', 'Championnat 2027', 2027, ['p1', 'p2'], true], ['c4', 'Les copains', 2028, ['p1', 'p2'], false]]);
  assert.deepEqual(migrate({ players: [], games: [] }).championships, []);
  const back = parseBackup(JSON.stringify(db));
  assert.deepEqual(back.championships, db.championships);
});
