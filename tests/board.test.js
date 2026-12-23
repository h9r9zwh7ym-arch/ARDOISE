import test from 'node:test';
import assert from 'node:assert/strict';
import { moves } from '../src/core/board.js';
import { ranking } from '../src/core/scoring.js';

/** Un jeu minuscule : des points par manche, le plus haut ou le plus bas gagne. */
const mod = winner => ({ winner, roundPoints: (g, r) => g.rounds[r] });
const at = (winner, rounds, n) => ranking(mod(winner), { status: 'playing', playerIds: [0, 1, 2], rounds, cur: n });
const between = (winner, rounds, opts) => moves(at(winner, rounds, rounds.length - 1), at(winner, rounds, rounds.length), opts);

test('Dépassement : le troisième passe premier, la couronne change de tête', () => {
  const m = between('highest', [[30, 20, 10], [0, 0, 40]]);
  assert.deepEqual(m.rows.map(r => [r.i, r.from, r.to]), [[2, 2, 0], [0, 0, 1], [1, 1, 2]]);
  assert.deepEqual(m.rows[0], { i: 2, from: 2, to: 0, rank: [3, 1], lead: [false, true], total: [10, 50], delta: 40 });
  assert.deepEqual(m.crown, { from: 0, to: 2 });
  assert.equal(m.moved, true);
});

test('Égalité en tête : une couronne de plus, aucune ne voyage', () => {
  const m = between('highest', [[30, 20, 10], [0, 10, 0]]);
  assert.equal(m.crown, null);
  assert.deepEqual(m.rows.map(r => r.lead), [[true, true], [false, true], [false, false]]);
  assert.equal(m.moved, false);
});

test('Plus petit score gagnant : celui qui a le moins de points double', () => {
  const m = between('lowest', [[5, 9, 12], [20, 3, 1]]);
  assert.deepEqual(m.rows.map(r => r.i), [1, 2, 0]);
  assert.deepEqual(m.crown, { from: 0, to: 1 });
  assert.deepEqual(m.rows[2], { i: 0, from: 0, to: 2, rank: [1, 3], lead: [true, false], total: [5, 25], delta: 20 });
});

test('Personne ne bouge : seuls les totaux changent', () => {
  const m = between('highest', [[30, 20, 10], [10, 10, 10]]);
  assert.equal(m.moved, false);
  assert.equal(m.crown, null);
  assert.deepEqual(m.rows.map(r => r.total), [[30, 40], [20, 30], [10, 20]]);
});

test('Première manche : personne n’avait la couronne, elle arrive', () => {
  const m = between('highest', [[5, 20, 10]], { first: true });
  assert.equal(m.crown, null);
  assert.deepEqual(m.rows.map(r => [r.i, ...r.lead]), [[1, false, true], [2, false, false], [0, false, false]]);
});

test('Jeux à boire : pas de couronne', () => {
  const m = between('highest', [[3, 2, 1], [0, 0, 9]], { crown: false });
  assert.equal(m.crown, null);
  assert.ok(m.rows.every(r => !r.lead[0] && !r.lead[1]));
  assert.equal(m.moved, true);
});
