import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, bundles, progressParts, marksHtml } from '../src/core/tally.js';

test('Bâtons : des paquets de cinq, le dernier incomplet', () => {
  assert.deepEqual(bundles(7, 12), [{ from: 0, n: 5, done: 5 }, { from: 5, n: 5, done: 2 }, { from: 10, n: 2, done: 0 }]);
  assert.deepEqual(bundles(0, 0), []);
  assert.deepEqual(bundles(5, 5), [{ from: 0, n: 5, done: 5 }]);
});

test('Avancement : nombre de manches connu → un bâton par manche, jouée ou non', () => {
  assert.deepEqual(progressParts({ total: 10 }, 4), { marks: { done: 4, total: 10 }, track: null });
  assert.deepEqual(progressParts({ total: 10 }, 0), { marks: { done: 0, total: 10 }, track: null });
  assert.deepEqual(progressParts({ total: 10 }, 11), { marks: { done: 10, total: 10 }, track: null });
});

test('Avancement : au-delà de 50 manches, une barre', () => {
  assert.equal(MAX, 50);
  assert.deepEqual(progressParts({ total: 50 }, 4).marks, { done: 4, total: 50 });
  assert.deepEqual(progressParts({ total: 60 }, 15), { marks: null, track: .25 });
});

test('Avancement : pas de fin prévue → un bâton par manche jouée', () => {
  const open = { total: null, ratio: null };
  assert.deepEqual(progressParts(open, 0), { marks: null, track: null });
  assert.deepEqual(progressParts(open, 7), { marks: { done: 7, total: 7 }, track: null });
  assert.deepEqual(progressParts(open, 51), { marks: null, track: null });
});

test('Avancement : score à atteindre → la barre mesure les points, les bâtons comptent les manches', () => {
  assert.deepEqual(progressParts({ total: 100, ratio: .62 }, 5), { marks: { done: 5, total: 5 }, track: .62 });
  assert.deepEqual(progressParts({ total: 100, ratio: 0 }, 0), { marks: null, track: 0 });
  assert.deepEqual(progressParts({ total: 100, ratio: .62 }, 16), { marks: null, track: .62 });
});

test('Bâtons dessinés : un trait plein par manche jouée, le cinquième barre, les autres à peine marqués', () => {
  const h = marksHtml({ done: 6, total: 10 });
  assert.equal(h.match(/class="mark"/g).length, 5);        // quatre dans le premier paquet, un dans le second
  assert.equal(h.match(/class="mark x"/g).length, 1);
  assert.equal(h.match(/class="todo"/g).length, 8);
  assert.equal(h.match(/class="todo x"/g).length, 2);
  assert.equal(h.match(/<svg/g).length, 2);
  // sans fin prévue, rien n'annonce les manches à venir
  assert.doesNotMatch(marksHtml({ done: 6, total: 6 }), /todo/);
});

test('Bâtons : lus par un lecteur d’écran seulement quand on leur donne un nom', () => {
  assert.match(marksHtml({ done: 4, total: 10 }, { label: 'Progression de la partie' }), /role="progressbar" aria-label="Progression de la partie" aria-valuemin="0" aria-valuemax="10" aria-valuenow="4"/);
  assert.match(marksHtml({ done: 4, total: 10 }), /aria-hidden="true"/);
  assert.doesNotMatch(marksHtml({ done: 4, total: 10 }), /progressbar/);
});
