import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowOf, rowSizes, pyramidSize, maxPlayers, gives, deal, cardRound, claim, applyDrinkRow, memoryRound, memoryResult, stats } from '../src/games/pyramide/logic.js';

test('Forme de la pyramide et ordre de retournement (la base d’abord)', () => {
  assert.deepEqual(rowSizes(4), [4, 3, 2, 1]);
  assert.equal(pyramidSize(4), 10);
  assert.equal(pyramidSize(5), 15);
  assert.deepEqual(Array.from({ length: 10 }, (_, r) => rowOf(r, 4)), [1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
  assert.equal(maxPlayers(4), 10);
  assert.equal(maxPlayers(5), 9);
});

test('Distribution : 4 cartes par joueur, toutes différentes', () => {
  const { hands, pyr } = deal(10, 4);
  assert.equal(hands.length, 10);
  assert.ok(hands.every(h => h.length === 4));
  assert.equal(pyr.length, 10);
  assert.equal(new Set([...hands.flat(), ...pyr]).size, 50);
});

test('Lignes à boire (variante) : la base boit, la suivante donne…', () => {
  assert.deepEqual([1, 2, 3, 4].map(r => gives(r, true)), [false, true, false, true]);
  assert.deepEqual([1, 2, 3, 4].map(r => gives(r, false)), [true, true, true, true]);
});

const st = { hands: [['7H', '2S', '9D', '7C'], ['3H', '4S', '5D', '6C'], ['8H', '8S', '12D', '13C']], pyr: ['7S', '3S', '4S', '5S', '6S', '9S', '10S', '11S', '12S', '13S'] };

test('Annonce acceptée : le visé boit la valeur de la ligne', () => {
  const R = cardRound(st, 5, 4, false);           // ligne 2, un 9
  assert.equal(R.row, 2);
  const c = claim(R, st.hands, 0, 1, false);
  assert.deepEqual([c.res, c.truth], ['drink', true]);
  assert.deepEqual(R.sips, [0, 2, 0]);
});

test('« Menteur ! » : vrai → le visé boit double ; bluff → l’annonceur boit double', () => {
  const R = cardRound(st, 5, 4, false);
  claim(R, st.hands, 0, 1, true);                 // Ana a bien un 9
  assert.deepEqual(R.sips, [0, 4, 0]);
  claim(R, st.hands, 2, 0, true);                 // Cid n'a pas de 9 : il boit le double
  assert.deepEqual(R.sips, [0, 4, 4]);
  const s = stats([R], 3);
  assert.deepEqual([s.given, s.caught, s.sneaky], [[4, 0, 0], 1, 0]);
});

test('Ligne à boire : chaque carte du rang en main coûte la valeur de la ligne', () => {
  const R = cardRound(st, 0, 4, true);            // ligne 1 à boire, un 7
  assert.equal(R.give, false);
  applyDrinkRow(R, st.hands);
  assert.deepEqual(R.sips, [2, 0, 0]);            // Ana a deux 7
  assert.deepEqual(R.auto, [{ i: 0, k: 2 }]);
});

test('Test de mémoire : 2 gorgées par erreur', () => {
  const R = memoryRound(3);
  memoryResult(R, 1, 3);
  assert.deepEqual(R.sips, [0, 6, 0]);
});

test('Bluff passé inaperçu compté dans les statistiques', () => {
  const R = cardRound(st, 5, 4, false);
  claim(R, st.hands, 1, 2, false);
  assert.equal(stats([R], 3).sneaky, 1);
});
