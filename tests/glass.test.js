/* Le verre sous le doigt : de combien un bouton gonfle, et quel onglet est sous le doigt. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swell, tabAt } from '../src/core/glass.js';

test('un grand bouton gonfle de 8 px au plus, un petit de 14 % au plus, sans se déplacer', () => {
  const s = swell(350, 56);
  assert.ok(Math.abs((s.sx - 1) * 350 - 8) < 1e-9 && Math.abs((s.sy - 1) * 56 - 6) < 1e-9);
  assert.ok(Math.abs(swell(20, 20).sx - 1.14) < 1e-9);
  assert.deepEqual([swell(350, 56, 80, 80).x, swell(350, 56, 80, 80).y], [0, 0]);
});
test('un rond s’étire vers le doigt, et résiste : jamais plus de 12 px', () => {
  const near = swell(44, 44, 20, 0, true), far = swell(44, 44, 5000, 0, true);
  assert.ok(near.x > 0 && near.x < far.x && far.x < 12 && far.sx > far.sy);
  assert.ok(swell(44, 44, -20, 0, true).x < 0);
});
test('la goutte suit le doigt entre le premier et le dernier onglet', () => {
  assert.deepEqual([0, 50, 100, 150, 900].map(x => tabAt(x, 0, 200, 2)), [0, 0, .5, 1, 1]);
});
