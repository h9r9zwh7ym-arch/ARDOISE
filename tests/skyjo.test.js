import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundPoints, isDoubled, checkRound, parseScore, makeRound, typeKey, CARDS } from '../src/games/skyjo/scoring.js';
import { emptyDb, playerByName } from '../src/core/store.js';
import { totals, ranking, winners } from '../src/core/scoring.js';
import { getGame } from '../src/games/registry.js';

const R = (scores, closer) => ({ scores, closer });

test('Notice officielle : A ferme avec 10, C a aussi 10 → A est doublé (20)', () => {
  assert.deepEqual(roundPoints(R([10, 24, 10], 0)), [20, 24, 10]);
  assert.equal(isDoubled(R([10, 24, 10], 0)), true);
});

test('Celui qui ferme avec strictement le plus petit score n’est pas doublé', () => {
  assert.deepEqual(roundPoints(R([5, 24, 10], 0)), [5, 24, 10]);
});

test('Score de manche négatif ou nul jamais doublé (« only applies to positive points »)', () => {
  assert.deepEqual(roundPoints(R([-5, 10, -7], 0)), [-5, 10, -7]);
  assert.deepEqual(roundPoints(R([0, -3, 4], 0)), [0, -3, 4]);
});

test('Seul le joueur qui a fermé peut être doublé', () => {
  assert.deepEqual(roundPoints(R([30, 12, 40], 1)), [30, 12, 40]);
  assert.deepEqual(roundPoints(R([30, 12, 4], 1)), [30, 24, 4]);
});

test('Saisie : tous les scores et le joueur qui a fermé sont obligatoires', () => {
  assert.equal(checkRound(R([1, null, 3], 0)).ok, false);
  assert.equal(checkRound(R([1, 2, 3], null)).ok, false);
  assert.equal(checkRound(R([1, 2, 3], 2)).ok, true);
  assert.deepEqual(makeRound(3), { scores: [null, null, null], closer: null });
});

test('Lecture d’un score saisi (signe moins typographique compris)', () => {
  assert.equal(parseScore('−12'), -12);
  assert.equal(parseScore(' 34 '), 34);
  assert.equal(parseScore(''), null);
  assert.equal(parseScore('-'), null);
  assert.equal(parseScore('5000'), 999);
});

test('Fin de partie dès qu’un joueur atteint 100 ou plus ; le plus petit total gagne', () => {
  const SKY = getGame('skyjo');
  const db = emptyDb();
  const g = { id: 'g', gameId: 'skyjo', status: 'playing', playerIds: ['A', 'B', 'C'].map(n => playerByName(db, n).id), options: SKY.defaultOptions(), dealer: 0 };
  SKY.setup(g);
  g.rounds[0] = R([40, 50, 60], 0); g.cur = 1;
  assert.equal(SKY.isOver(g), false);
  SKY.prepareRound(g);
  g.rounds[1] = R([30, 50, 39], 2); g.cur = 2;      // C ferme avec 39 : pas le plus petit (A 30) → 78
  assert.deepEqual(totals(SKY, g), [70, 100, 138]);
  assert.equal(SKY.isOver(g), true);                 // B atteint exactement 100
  g.status = 'done';
  assert.deepEqual(ranking(SKY, g).map(r => r.i), [0, 1, 2]);
  assert.deepEqual(winners(SKY, g), [0]);
});

const taper = (keys, from = '', fresh = false) => [...keys].reduce((e, k, i) => typeKey(e, k, fresh && i === 0), from);
test('Pavé : chiffres, signe et effacement', () => {
  assert.equal(taper('12'), '12');
  assert.equal(taper(['neg', '3']), '-3');
  assert.equal(taper(['3', 'neg']), '-3');
  assert.equal(taper(['3', 'neg', 'neg']), '3');
  assert.equal(taper(['1', '2', 'back']), '1');
  assert.equal(taper(['0', '7']), '7');              // pas de zéro devant
  assert.equal(taper('1234'), '123');                // trois chiffres au plus
  assert.equal(taper(['neg', '1', '2', '3']), '-12');  // -99 au plus bas
  assert.equal(taper('5', '12', true), '5');         // case qu'on vient de choisir : le chiffre remplace
  assert.equal(taper(['back'], '12', true), '');
  assert.equal(taper(['neg'], '12', true), '-12');
});
test('Les cartes du jeu vont de -2 à 12', () => assert.deepEqual([CARDS[0], CARDS[14], CARDS.length], [-2, 12, 15]));

const SKY = getGame('skyjo');
const NOMS = ['Ana', 'Bob', 'Cid'];
const partie = (scores = [null, null, null], closer = null) => ({ id: `g${Math.random()}`, gameId: 'skyjo', playerIds: [0, 1, 2], options: {}, rounds: [{ scores, closer }], cur: 0 });
const app = (g, said = []) => ({ said, game: () => g, names: () => NOMS, totals: () => [41, 18, 87], save() {}, render() {}, toast() {}, shake: id => said.push(id), finishRound: () => said.push('fini') });

test('Écran : une ligne pour qui a fermé, le bouton dit ce qui manque', () => {
  const bar = g => SKY.roundScreen(app(g), g).bar;
  assert.match(bar(partie()), /Score de Ana\u202f\?/);
  assert.match(bar(partie([1, 2, 3])), /Qui a fermé la manche\u202f\?/);
  assert.match(bar(partie([1, 2, 3], 0)), /Valider la manche/);
  const g = partie([12, 9, -3], 1), { body } = SKY.roundScreen(app(g), g);
  assert.equal(body.match(/role="group"/g).length, 1);
  assert.match(body, /Doublé : 9 → 18/);
  assert.doesNotMatch(SKY.roundScreen(app(partie()), partie([12, 9, null], 1)).body, /Doublé/);   // on attend tous les scores
});
test('Saisie au pavé, puis carte par carte, jusqu’à la validation', () => {
  const g = partie(), a = app(g), act = SKY.actions(a);
  act['sj.go']();
  assert.deepEqual(a.said, ['sj-go']);
  ['1', '2'].forEach(k => act['sj.key']({ k }));
  act['sj.go']();                                    // joueur suivant
  ['neg', '3'].forEach(k => act['sj.key']({ k }));
  act['sj.go']();
  act['sj.mode']();
  ['5', '12', '-2', '0'].forEach(v => act['sj.card']({ v }));
  assert.deepEqual(g.rounds[0].scores, [12, -3, 15]);
  act['sj.key']({ k: 'back' });                      // retire la dernière carte
  act['sj.key']({ k: 'back' });
  assert.deepEqual(g.rounds[0].scores, [12, -3, 17]);
  act['sj.mode']();
  act['sj.closer']({ p: 'sj', i: '1' });
  act['sj.go']();
  assert.equal(a.said[1], 'fini');
});
