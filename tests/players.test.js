import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameName, findPlayers, mergePlayers, hueOf, HUES } from '../src/core/players.js';
import { emptyDb, playerByName } from '../src/core/store.js';
import { getGame } from '../src/games/registry.js';

const carnet = (...names) => { const db = emptyDb(); names.forEach((name, i) => db.players.push({ id: `p${i}`, name, createdAt: i })); return db; };
const noms = l => l.map(p => p.name);

test('Un nom est reconnu sans ses accents ni ses majuscules', () => {
  const db = carnet('Inès', 'Léa');
  assert.equal(playerByName(db, 'ines').id, 'p0');
  assert.equal(playerByName(db, ' LEA ').id, 'p1');
  assert.equal(db.players.length, 2);
  assert.equal(playerByName(db, 'Zoé').name, 'Zoé');
  assert.equal(sameName(carnet('Ines', 'Inès').players, 'inès').id, 'p1');   // les deux existent : celui écrit pareil
  assert.equal(sameName(db.players, '  '), null);
});
test('Recherche : le début de n’importe quel mot du nom', () => {
  const { players } = carnet('Hugo', 'Léa', 'Marie-Christine', 'Jean Luc');
  assert.deepEqual(noms(findPlayers(players, 'hug')), ['Hugo']);
  assert.deepEqual(noms(findPlayers(players, 'le')), ['Léa']);
  assert.deepEqual(noms(findPlayers(players, 'chr')), ['Marie-Christine']);
  assert.deepEqual(noms(findPlayers(players, 'luc')), ['Jean Luc']);
  assert.deepEqual(noms(findPlayers(players, 'ugo')), []);
  assert.equal(findPlayers(players, '').length, 4);
});
test('Fusion : parties et championnats suivent, et tout s’annule', () => {
  const db = carnet('Ines', 'Ana', 'Inès');
  db.games.push({ playerIds: ['p1', 'p0'] }, { playerIds: ['p2', 'p1'] });
  db.championships.push({ playerIds: ['p0', 'p1', 'p2'] });
  const avant = JSON.stringify(db), undo = mergePlayers(db, 'p0', 'p2');
  assert.deepEqual(db.games.map(g => g.playerIds), [['p1', 'p2'], ['p2', 'p1']]);   // chacun garde sa place, donc ses points
  assert.deepEqual(db.championships[0].playerIds, ['p2', 'p1']);
  assert.deepEqual(noms(db.players), ['Ana', 'Inès']);
  undo();
  assert.equal(JSON.stringify(db), avant);
});
test('Fusion refusée entre deux joueurs d’une même partie', () => {
  const db = carnet('Ana', 'Bob');
  db.games.push({ playerIds: ['p0', 'p1'] });
  const avant = JSON.stringify(db);
  assert.equal(mergePlayers(db, 'p0', 'p1'), null);
  assert.equal(mergePlayers(db, 'p0', 'p0'), null);
  assert.equal(JSON.stringify(db), avant);
});

const partie = (gameId, n, options = {}) => { const m = getGame(gameId), g = { id: 'g', gameId, playerIds: [...Array(n).keys()], options: { ...m.defaultOptions(), ...options } }; m.setup(g); return g; };
const app = (g, said = []) => { const m = getGame(g.gameId), nm = ['Ana', 'Bob', 'Cid', 'Dom'].slice(0, g.playerIds.length); return { said, game: () => g, names: () => nm, sideNames: () => (m.sides ? m.sides(g, nm) : nm), totals: () => nm.map(() => 0), save() {}, render() {}, toast() {}, shake: id => said.push(id), finishRound: () => said.push('fini') }; };
test('Menteur : pas de rouge avant d’avoir touché, le bouton demande qui a des cartes', () => {
  const g = partie('menteur', 3), a = app(g), m = getGame('menteur'), act = m.actions(a), bar = () => m.roundScreen(a, g).bar;
  assert.match(bar(), /Qui a encore des cartes/); assert.doesNotMatch(bar(), /tally/);
  act['me.validate'](); assert.deepEqual(a.said, ['me-go']);
  g.rounds[0].left = [1, 2, 3]; assert.match(bar(), /tally ko/);
  g.rounds[0].left = [0, 2, 3]; assert.match(bar(), /Valider la manche/);
});
test('Jass : le bouton demande l’atout, puis les points', () => {
  const g = partie('jass', 4, { variant: 'schieber', factors: true }), a = app(g), m = getGame('jass'), act = m.actions(a), bar = () => m.roundScreen(a, g).bar;
  assert.match(bar(), /Choisissez l’atout/); assert.doesNotMatch(bar(), /tally/);
  act['ja.trump']({ p: 'ja', v: 'coeur' }); g.rounds[0].trump ||= 'x';
  assert.match(bar(), /Points de Ana et Cid/);
  g.rounds[0].pts = 100; assert.match(bar(), /Valider le jeu/);
  const d = partie('jass', 3, { variant: 'diff' }), b = app(d), dact = m.actions(b);
  dact['ja.step']({ v: 'pts' }); assert.equal(d.step, 'pred'); assert.deepEqual(b.said, ['ja-go']);
  d.rounds[0].pred = [50, 50, 57]; dact['ja.step']({ v: 'pts' }); assert.equal(d.step, 'pts');
  d.rounds[0].pts = [100, null, null]; assert.match(m.roundScreen(b, d).bar, /Encore 57 points à répartir/);
  d.rounds[0].pts = [100, 100, null]; assert.match(m.roundScreen(b, d).bar, /43 points de trop/);
});
test('Blackjack : le bouton demande le premier résultat qui manque', () => {
  const g = partie('blackjack', 2), a = app(g), m = getGame('blackjack'), act = m.actions(a), bar = () => m.roundScreen(a, g).bar;
  act['bj.step']({ v: 'results' });
  assert.match(bar(), /Résultat de Ana/); assert.doesNotMatch(bar(), /tally/);
  act['bj.validate'](); assert.deepEqual(a.said, ['bj-go']);
  act['bj.result']({ p: 'bj', i: 0, h: 0, v: 'win' }); assert.match(bar(), /Résultat de Bob/);
  act['bj.result']({ p: 'bj', i: 1, h: 0, v: 'lose' }); assert.match(bar(), /Valider la manche/);
  act['bj.step']({ v: 'bets' }); g.rounds[0].e.forEach(e => { e.hands[0].bet = 0; });
  assert.match(bar(), /Qui mise/);
  act['bj.step']({ v: 'results' }); assert.equal(g.step, 'bets');
});
test('Skull King : corriger une manche au pavé', () => {
  const g = partie('skull-king', 3), m = getGame('skull-king');
  g.rounds[2].e.forEach((e, i) => { e.bid = 1; e.tricks = 1; });
  const dr = { r: 2, round: structuredClone(g.rounds[2]), after: [0, 0, 0] }, a = { ...app(g), draft: () => dr, editorRefresh() {} }, act = m.actions(a);
  assert.match(m.editorBody(a, g, dr).pad, /sk\.edKey/);
  act['sk.edSel']({ i: '1', k: 'tricks' }); act['sk.edKey']({ v: '0' });
  assert.equal(dr.round.e[1].tricks, 0); assert.equal(m.editorBody(a, g, dr).status.ok, false);
  act['sk.edSel']({ i: '2', k: 'tricks' }); act['sk.edKey']({ v: '2' });
  const out = m.editorBody(a, g, dr); assert.equal(out.status.ok, true); assert.doesNotMatch(out.body, /undefined/);
  assert.equal(g.rounds[2].e[1].tricks, 1);   // la partie ne change qu'à l'enregistrement
});

test('Une teinte par joueur : toutes différentes jusqu’à dix, stables, et l’équipe prend celle du premier', () => {
  const ps = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `J${i}` })), all = ps.map(p => hueOf(ps, p.name));
  assert.equal(new Set(all.slice(0, 10)).size, 10);
  ps.splice(3, 1);                                        // une fiche s'en va : les autres gardent la leur
  assert.deepEqual(ps.map(p => hueOf(ps, p.name)), all.filter((_, i) => i !== 3));
  assert.equal(hueOf(ps, 'J1 et J2'), all[1]);
  assert.equal(hueOf(ps, 'Inconnu'), null);
  assert.ok(HUES.every(h => h < 25 || h > 60), 'l’ocre reste au meneur');
});

test('Supprimer un joueur : ses parties restent, il quitte les listes, et le rajouter lui rend tout', async () => {
  const { removePlayer, people } = await import('../src/core/players.js'), { emptyDb, playerByName } = await import('../src/core/store.js'), { recentPlayers } = await import('../src/core/scoring.js');
  const db = emptyDb(), [a, b, c] = ['Ana', 'Hugo', 'Zoé'].map(n => playerByName(db, n));
  db.games.push({ id: 'g', gameId: 'skyjo', status: 'done', startedAt: 1, playerIds: [a.id, b.id] });
  const undoB = removePlayer(db, b.id), undoC = removePlayer(db, c.id);
  assert.deepEqual(people(db), [a]);
  assert.deepEqual(recentPlayers(db), [a]);
  assert.ok(db.players.includes(b) && !db.players.includes(c));   // Hugo a joué : son nom reste pour l'historique
  undoC(); undoB();
  assert.deepEqual(people(db), [a, b, c]);
  removePlayer(db, b.id);
  assert.equal(playerByName(db, 'hugo'), b);
  assert.deepEqual(people(db), [a, b, c]);
  assert.equal(removePlayer(db, 'personne'), null);
});
