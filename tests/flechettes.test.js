import { test } from 'node:test';
import assert from 'node:assert/strict';
import { possible, doubleOut, throwAt, playAll, checkRound, average } from '../src/games/flechettes/scoring.js';
import { totals, winners } from '../src/core/scoring.js';
import { getGame } from '../src/games/registry.js';
const FL = getGame('flechettes');

test('Totaux possibles : comparés à toutes les volées de trois fléchettes', () => {
  const n = Array.from({ length: 20 }, (_, k) => k + 1), doubles = [...n.map(x => 2 * x), 50];
  const darts = [0, 25, ...n, ...doubles, ...n.map(x => 3 * x)], all = new Set(), out = new Set();
  darts.forEach(a => darts.forEach(b => { darts.forEach(c => all.add(a + b + c)); doubles.forEach(c => out.add(a + b + c)); }));
  for (let v = 0; v <= 181; v++) { assert.equal(possible(v), all.has(v), `total ${v}`); assert.equal(doubleOut(v), out.has(v), `fin ${v}`); }
});
test('Une volée : on soustrait, dépasser annule tout, zéro tout juste gagne', () => {
  assert.deepEqual(throwAt(501, 60), { pts: 60, left: 441, bust: false, won: false });
  assert.deepEqual(throwAt(40, 41), { pts: 0, left: 40, bust: true, won: false });
  assert.equal(throwAt(40, 40).won, true);
  assert.equal(throwAt(40, 39).bust, false);
  assert.equal(throwAt(40, 39, true).bust, true);    // avec un double à faire, laisser 1 est perdu
  assert.equal(throwAt(40, null).left, 40);
});
test('Le premier à zéro gagne : ceux qui passent après lui n’ont pas à jouer', () => {
  const rounds = [{ v: [180, 100, 60] }, { v: [100, 180, null] }, { v: [1, 21, null] }], r = playAll(rounds, 301, false, 3);
  assert.deepEqual(r.won, { r: 2, i: 1 });
  assert.deepEqual(r.left, [20, 0, 241]);
  assert.equal(checkRound(rounds, 2, 301, false).ok, true);
  assert.equal(checkRound([{ v: [180, null, 60] }], 0, 301, false).ok, false);
  assert.equal(checkRound([{ v: [179, 0, 60] }], 0, 301, false).ok, false);
  assert.equal(average(rounds, r.pts, 1), 301 / 3);
});
test('Partie entière : le total est ce qu’il reste, le résultat est en volées', () => {
  const g = FL.setup({ id: 'g', gameId: 'flechettes', status: 'playing', playerIds: ['a', 'b'], options: { ...FL.defaultOptions(), start: '301' } });
  [[180, 60], [100, 60], [30, 60], [21, null]].forEach(v => { g.rounds[g.cur].v = v; g.cur++; if (!FL.isOver(g)) FL.prepareRound(g); });
  assert.equal(FL.isOver(g), true);
  g.status = 'done';
  assert.deepEqual(totals(FL, g), [0, 121]);          // la troisième volée d'Ana (30) dépassait : annulée
  assert.deepEqual(winners(FL, g), [0]);
  assert.deepEqual(FL.result(g), { v: 4, unit: 'volées' });
});
test('« Qui gagne » : des victoires, le plus gros total gagne', () => {
  const g = FL.setup({ id: 'g', gameId: 'flechettes', status: 'done', playerIds: ['a', 'b'], options: { ...FL.defaultOptions(), mode: 'wins', end: 'w3' } });
  g.rounds = [{ win: 1 }, { win: 0 }, { win: 1 }, { win: 1 }]; g.cur = 4;
  assert.equal(FL.isOver(g), true);
  assert.deepEqual(winners(FL, g), [1]);
  assert.equal(FL.result(g), null);
});
