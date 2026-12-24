/* Le film de la partie : son rythme, ses images et sa réglette. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FROM, beat, frames, nearest } from '../src/core/film.js';
import { MAX, wide, wideHtml } from '../src/core/tally.js';
import { ranking } from '../src/core/scoring.js';

test('Le rythme : 0,56 s par manche, puis six secondes en tout, sans jamais aller trop vite pour être lu', () => {
  assert.equal(FROM, 3);
  assert.equal(beat(3), 560);
  assert.equal(beat(10), 560);
  assert.equal(beat(12), 500);
  assert.equal(beat(30), 200);
  assert.equal(beat(50), 180);
  for (let n = 11; n <= 33; n++) assert.ok(Math.abs(beat(n) * n - 6000) < 1e-6, `${n} manches : six secondes`);
});

const mod = { winner: 'highest', roundPoints: (g, r) => g.rounds[r] };
const game = { playerIds: ['a', 'b', 'c'], rounds: [[10, 0, 5], [0, 30, 5], [40, -10, 5]], cur: 3, status: 'done' };

test('Les images : la partie avant la première manche, puis après chacune', () => {
  const f = frames(mod, game);
  assert.equal(f.length, 4);
  assert.deepEqual(f[0].map(r => [r.i, r.total, r.rank]), [[0, 0, 1], [1, 0, 1], [2, 0, 1]]);
  assert.deepEqual(f[1].map(r => [r.i, r.total]), [[0, 10], [2, 5], [1, 0]]);
  assert.deepEqual(f[2].map(r => [r.i, r.total]), [[1, 30], [0, 10], [2, 10]]);
  assert.deepEqual(f[3], ranking(mod, game));
  assert.equal(game.status, 'done');   // la partie n'est pas touchée
});

test('La dernière image est le classement final, départage compris', () => {
  const tied = { ...mod, decideWinners: () => [2] }, f = frames(tied, game);
  assert.equal(f[3][0].i, 2);
  assert.equal(f[2][0].i, 1);          // le départage ne se voit pas avant la fin
});

test('Le doigt vise le bâton le plus proche', () => {
  const xs = [20, 60, 100, 140, 175];
  assert.equal(nearest(xs, -50), 0);
  assert.equal(nearest(xs, 39), 0);
  assert.equal(nearest(xs, 41), 1);
  assert.equal(nearest(xs, 156), 3);
  assert.equal(nearest(xs, 160), 4);
  assert.equal(nearest(xs, 900), 4);
});

test('La réglette : un bâton par manche, régulièrement espacés, dans la largeur de l’écran', () => {
  for (let n = FROM; n <= MAX; n++) {
    const w = wide(n);
    assert.equal(w.bundles.reduce((s, b) => s + b.d.length, 0), n);
    const full = w.bundles.reduce((s, b) => s + b.w, 0) + w.gap * (w.bundles.length - 1);
    assert.ok(full <= 350.01, `${n} manches : ${full}`);
    assert.ok(w.step >= 5.5 && w.step <= 38, `${n} manches : un bâton tous les ${w.step} px`);
    assert.ok(w.stroke <= w.step * .62, `${n} manches : traits de ${w.stroke} pour ${w.step}`);
  }
  assert.equal(wide(10).bundles.length, 2);
  assert.ok(Math.abs(wide(10).bundles[0].w - 168) < 3);
  assert.ok(wide(3).bundles[0].w < 140);     // peu de manches : ils ne s'écartent pas
});

test('La réglette se lit et se règle sans la voir', () => {
  const h = wideHtml(7, 'Manche');
  assert.equal((h.match(/class="mark"/g) || []).length, 6);
  assert.equal((h.match(/class="mark x"/g) || []).length, 1);
  assert.equal((h.match(/class="todo/g) || []).length, 7);
  for (const a of ['role="slider"', 'tabindex="0"', 'aria-valuemin="1"', 'aria-valuemax="7"', 'aria-valuenow="7"', 'aria-valuetext="Manche 7"']) assert.ok(h.includes(a), a);
});
