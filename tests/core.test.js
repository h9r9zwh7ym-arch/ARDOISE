import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, emptyDb, importLegacy, playerByName, migrate, parseBackup, KEY, LEGACY_KEY, BROKEN_KEY, backupState } from '../src/core/store.js';
import { monthLabel } from '../src/core/ui.js';
import { totals, ranking, winners, playerStats, played, recentPlayers } from '../src/core/scoring.js';
import { getGame } from '../src/games/registry.js';
import { shortDate } from '../src/core/ui.js';

const SK = getGame('skull-king');
const memStorage = (init = {}) => {
  const m = { ...init };
  return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, dump: m };
};

function newGame(db, names, format = 'classique', options = {}) {
  const g = { id: 'g' + db.games.length, gameId: 'skull-king', status: 'playing', startedAt: 1000 + db.games.length,
    playerIds: names.map(n => playerByName(db, n).id), format, options: { ...SK.defaultOptions(), ...options }, dealer: 0 };
  SK.setup(g); db.games.push(g); return g;
}

test('Migration : la partie de l’ancienne app est reprise, joueurs créés, clé d’origine conservée', () => {
  const legacy = { players: ['Alice', 'Bob', 'alice '], mode: 'classique', scoring: 'sk', rounds: [
    { cards: 1, e: [{ bid: 1, tricks: 1 }, { bid: 0, tricks: 0 }, { bid: 0, tricks: 0 }].map(e => ({ sk: 0, sk14: 0, mer: 0, b14: 0, c14: 0, loot: 0, wager: 0, shot: 'chev', ...e })) },
    { cards: 2, e: [0, 1, 2].map(() => ({ bid: 0, tricks: 0, sk: 0, sk14: 0, mer: 0, b14: 0, c14: 0, loot: 0, wager: 0, shot: 'chev' })) }
  ], cur: 1, dealer: 0, done: false, started: 42 };
  const st = memStorage({ [LEGACY_KEY]: JSON.stringify(legacy), 'sk.dark': '1' });
  const db = createStore(st).load();
  assert.equal(db.games.length, 1);
  assert.equal(db.players.length, 2);                 // « alice » = « Alice »
  const g = db.games[0];
  assert.equal(db.current, g.id);
  assert.equal(g.status, 'playing');
  assert.equal(g.rounds[0].destroyed, 0);
  assert.deepEqual(totals(SK, g), [20, 10, 10]);      // seule la manche 1 est jouée
  assert.equal(db.prefs.theme, 'dark');
  assert.ok(st.dump[LEGACY_KEY]);                     // ancienne sauvegarde intacte
  // pas de double import au lancement suivant
  assert.equal(createStore(st).load().games.length, 1);
  assert.ok(JSON.parse(st.dump[KEY]).legacyImported);
});

test('Base vide sans ancienne sauvegarde', () => {
  const db = createStore(memStorage()).load();
  assert.deepEqual(db.games, []);
  assert.equal(importLegacy(emptyDb(), null), null);
});

test('Classement : ex æquo au même rang, delta = dernière manche', () => {
  const db = emptyDb();
  const g = newGame(db, ['A', 'B', 'C']);
  g.rounds[0].e[0].bid = 1; g.rounds[0].e[0].tricks = 1;           // A +20, B +10, C +10
  g.cur = 1;
  const r = ranking(SK, g);
  assert.deepEqual(r.map(x => [x.i, x.total, x.rank]), [[0, 20, 1], [1, 10, 2], [2, 10, 2]]);
  g.rounds[1].e[1].bid = 1; g.rounds[1].e[1].tricks = 1;           // B +20, A/C mise 0 réussie +20
  g.cur = 2;
  assert.deepEqual(ranking(SK, g).map(x => [x.i, x.delta]), [[0, 20], [1, 20], [2, 20]]);
  assert.equal(played(g), 2);
});

test('Statistiques joueur : parties terminées seulement, égalité = victoire partagée', () => {
  const db = emptyDb();
  const g1 = newGame(db, ['A', 'B'], 'dodo');
  g1.rounds[0].e[0].bid = 1; g1.rounds[0].e[0].tricks = 1; g1.cur = 1; g1.status = 'done';
  const g2 = newGame(db, ['A', 'B'], 'dodo');
  g2.cur = 1; g2.status = 'done';                                   // 10 – 10 : égalité
  newGame(db, ['A', 'B']);                                          // en cours : ignorée
  const a = db.players.find(p => p.name === 'A').id, b = db.players.find(p => p.name === 'B').id;
  assert.deepEqual(winners(SK, g2), [0, 1]);
  const sa = playerStats(db, getGame, a), sb = playerStats(db, getGame, b);
  assert.equal(sa.played, 2); assert.equal(sa.wins, 2); assert.equal(sa.winRate, 100);
  assert.equal(sb.wins, 1); assert.equal(sb.favorite, 'skull-king');
  assert.equal(recentPlayers(db).length, 2);
});

test('Skull King : pas de Butin à 2 joueurs, formats plafonnés au paquet', () => {
  const db = emptyDb();
  const g = newGame(db, ['A', 'B'], 'classique', { loot: true });
  assert.equal(g.options.loot, false);
  const g8 = newGame(db, ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.deepEqual(g8.rounds.map(R => R.cards), [1, 2, 3, 4, 5, 6, 7, 8, 8, 8]);
  assert.equal(SK.validateRound(g8, g8.rounds[0]).ok, false);
});

test('Données illisibles : une copie intacte est gardée, l’app repart sans planter', () => {
  const st = memStorage({ [KEY]: '{"schema":1,"players":[{"id":"p1","name":"Ana"}],"games":[' });   // JSON tronqué
  const store = createStore(st);
  const db = store.load();
  assert.equal(store.recovered, true);
  assert.equal(st.dump[BROKEN_KEY], '{"schema":1,"players":[{"id":"p1","name":"Ana"}],"games":[');
  assert.deepEqual(db.games, []);
  assert.ok(db.legacyImported);                       // l'ancienne app n'est pas réimportée par-dessus
  // si la copie est impossible, rien n'est écrit : les données d'origine restent en place
  const full = memStorage({ [KEY]: 'pas du json' });
  full.setItem = k => { throw new Error('quota ' + k); };
  createStore(full).load();
  assert.equal(full.dump[KEY], 'pas du json');
});

test('Chargement : les entrées abîmées sont écartées, le reste est gardé', () => {
  const db = migrate({
    players: [{ id: 'p1', name: 'Ana' }, { id: 'p1', name: 'Doublon' }, null, { name: 'Sans id' }, { id: 'p2', name: 'Bob' }],
    games: [
      { id: 'g1', gameId: 'skull-king', status: 'done', playerIds: ['p1', 'p2'], rounds: [], cur: 0, options: {} },
      { id: 'g2', gameId: 'skyjo', status: 'bizarre', playerIds: ['p1'], rounds: [{}, {}] },          // cur manquant
      { id: 'g3', gameId: 'skyjo', playerIds: [], rounds: [] },                                       // aucun joueur
      { id: 'g4', gameId: 'skyjo', playerIds: ['p1'] },                                               // pas de manches
      'n’importe quoi'
    ],
    current: 'g1', prefs: { theme: 'violet', customGames: [{ name: 'Tarot', options: {} }, { name: '', options: {} }, 4] }
  });
  assert.deepEqual(db.players.map(p => p.name), ['Ana', 'Bob']);
  assert.deepEqual(db.games.map(g => g.id), ['g1', 'g2']);
  assert.equal(db.games[1].status, 'playing');
  assert.equal(db.games[1].cur, 2);
  assert.equal(db.current, null);                     // g1 est terminée : rien à reprendre
  assert.equal(db.prefs.theme, 'auto');
  assert.deepEqual(db.prefs.customGames.map(t => t.name), ['Tarot']);
  assert.deepEqual(migrate('texte').games, []);
});

test('Sauvegarde : un fichier exporté se relit tel quel, un autre fichier est refusé', () => {
  const db = emptyDb();
  newGame(db, ['Ana', 'Bob']);
  db.current = db.games[0].id; db.legacyImported = true;
  const back = parseBackup(JSON.stringify(db, null, 2));
  assert.deepEqual(back.games.map(g => g.id), db.games.map(g => g.id));
  assert.deepEqual(back.players, db.players);
  assert.equal(back.current, db.current);
  assert.deepEqual(back.games[0].rounds, db.games[0].rounds);
  assert.ok(parseBackup('\uFEFF' + JSON.stringify(db)));     // BOM toléré
  for (const bad of ['', 'abc', '[]', '{"players":[]}', JSON.stringify({ games: [] })]) {
    assert.throws(() => parseBackup(bad), /pas une sauvegarde/);
  }
});

test('Dates courtes : aujourd’hui, hier, jour de la semaine, puis date (avec l’année si ce n’est pas celle-ci)', () => {
  const now = new Date(2026, 11, 6, 15).getTime();   // dimanche 6 décembre 2026
  assert.equal(shortDate(new Date(2026, 11, 6, 9).getTime(), now), 'aujourd’hui');
  assert.equal(shortDate(new Date(2026, 11, 5, 23).getTime(), now), 'hier');
  assert.equal(shortDate(new Date(2026, 11, 3).getTime(), now), 'jeudi');
  assert.equal(shortDate(new Date(2026, 9, 3).getTime(), now), '3 oct.');
  assert.equal(shortDate(new Date(2025, 9, 3).getTime(), now), '3 oct. 2025');
  assert.equal(shortDate(0, now), '');
});

test('Rappel de sauvegarde : après dix parties, une fois par mois au plus', () => {
  const now = Date.UTC(2026, 11, 30), D = 864e5, db = emptyDb();
  const jouer = (n, at) => { for (let k = 0; k < n; k++) db.games.push({ status: 'done', startedAt: at, endedAt: at }); };
  jouer(9, now - 50 * D); db.games.push({ status: 'playing', startedAt: now });
  assert.deepEqual(backupState(db, now), { at: 0, since: 9, due: false });
  jouer(1, now - 40 * D);
  assert.equal(backupState(db, now).due, true);
  db.prefs.saveLater = now - 5 * D; assert.equal(backupState(db, now).due, false);
  db.prefs.saveLater = now - 31 * D; assert.equal(backupState(db, now).due, true);
  db.prefs.savedAt = now - 45 * D; assert.deepEqual(backupState(db, now), { at: now - 45 * D, since: 1, due: false });
  db.prefs.savedAt = 'abîmé'; assert.equal(backupState(db, now).at, 0);
});
test('Le mois d’une partie, avec l’année si elle a changé', () => {
  const now = new Date(2026, 11, 30).getTime();
  assert.equal(monthLabel(new Date(2026, 11, 2).getTime(), now), 'Décembre');
  assert.equal(monthLabel(new Date(2025, 2, 2).getTime(), now), 'Mars 2025');
});
