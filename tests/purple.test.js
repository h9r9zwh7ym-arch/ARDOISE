import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge, missSips, play, makeState, makeRound, canPass, pass, nextPile, draw } from '../src/games/purple/logic.js';

test('Paris : rouge, noir, purple (une rouge et une noire, dans un ordre ou l’autre)', () => {
  assert.equal(judge('red', ['5H']), true);
  assert.equal(judge('red', ['5S']), false);
  assert.equal(judge('black', ['12C']), true);
  assert.equal(judge('purple', ['5H', '9S']), true);
  assert.equal(judge('purple', ['5S', '9D']), true);
  assert.equal(judge('purple', ['5H', '9D']), false);
});

test('Plus ou moins : As le plus fort, égalité perdue', () => {
  assert.equal(judge('plus', ['14S'], '13H'), true);
  assert.equal(judge('minus', ['2S'], '3H'), true);
  assert.equal(judge('plus', ['7S'], '7H'), false);
  assert.equal(judge('minus', ['7S'], '7H'), false);
});

test('Raté : une gorgée par carte de la pile + les cartes du pari, plafond en option', () => {
  assert.equal(missSips(5, 1), 6);
  assert.equal(missSips(5, 2), 7);
  assert.equal(missSips(12, 1, { cap: '10' }), 10);
});

test('Un tour complet : 2 bonnes réponses puis un raté', () => {
  const st = makeState(() => 0.5), R = makeRound(3);
  st.deck = ['9S', '4D', '3S', '8H'];          // tirées depuis la fin : 8H, 3S, 4D, 9S
  assert.equal(play(st, R, 'red', {}).ok, true);       // 8♥
  assert.equal(play(st, R, 'purple', {}).ok, true);    // 3♠ 4♦
  assert.equal(st.pile.length, 3);
  assert.equal(canPass(st, { pass: '3' }), false);
  assert.equal(canPass(st, { pass: '2' }), true);
  const miss = play(st, R, 'red', {});                 // 9♠
  assert.equal(miss.ok, false);
  assert.equal(miss.sips, 4);
  assert.deepEqual(R.sips, [4, 0, 0]);
  assert.equal(R.purple[0], 1);
  assert.equal(R.best[0], 2);
  nextPile(st, 3);
  assert.deepEqual([st.pile.length, st.player, st.streak], [0, 1, 0]);
});

test('Passer la main garde la pile', () => {
  const st = makeState(), R = makeRound(2);
  st.pile = ['2H', '3H', '4H']; st.streak = 3;
  pass(st, 2);
  assert.deepEqual([st.player, st.streak, st.pile.length], [1, 0, 3]);
  assert.equal(R.sips[1], 0);
});

test('Paquet vide : on remélange sans reprendre les cartes de la pile', () => {
  const st = makeState(); st.deck = []; st.pile = ['2H', '3H'];
  const got = draw(st, 2);
  assert.equal(got.length, 2);
  assert.ok(!got.includes('2H') && !got.includes('3H'));
  assert.equal(st.deck.length, 48);
});
