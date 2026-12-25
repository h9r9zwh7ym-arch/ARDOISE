/* Le verre sous le doigt : de combien un bouton gonfle, et quel onglet est sous le doigt. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swell, rebound, tabAt } from '../src/core/glass.js';

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
test('un grand bouton gonfle de 8 px au plus, un petit de 10 % au plus, sans se déplacer', () => {
  const [sx, sy] = swell(350, 100);
  assert.ok(near((sx - 1) * 350, 8) && near((sy - 1) * 100, 6) && near(swell(20, 20)[0], 1.1));
  assert.deepEqual(swell(350, 56, 80, 80).slice(2), [0, 0]);
});
test('un rond s’étire vers le doigt, et résiste : jamais plus de 12 px', () => {
  const a = swell(44, 44, 20, 0, true), far = swell(44, 44, 5000, 0, true);
  assert.ok(a[2] > 0 && a[2] < far[2] && far[2] < 12 && far[0] > far[1]);
  assert.ok(swell(44, 44, -20, 0, true)[2] < 0);
});
test('le retour part de la forme du moment, sans à-coup, et finit au repos', () => {
  const peak = swell(48, 48);
  for (const [p, rise] of [[[1, 1, 0, 0], 110], [peak, 0], [[1.08, 1.02, 9, -4], 0]]) {
    const f = rebound(p, [0, 0, 0, 0], peak, rise), w = f.map(x => x.p[0] * 48);
    assert.deepEqual(f[0].p, p);
    assert.deepEqual(f[f.length - 1].p, [1, 1, 0, 0]);
    assert.ok(w.every((v, i) => !i || Math.abs(v - w[i - 1]) < 1.5), 'pas de saut');
    assert.ok(near(w[w.length - 2], 48, .1), 'déjà posé avant la dernière image');
  }
});
test('un toucher bref gonfle quand même', () => {
  assert.ok(Math.max(...rebound([1, 1, 0, 0], [0, 0, 0, 0], swell(48, 48), 110).map(f => f.p[0])) > 1.06);
});
test('la goutte suit le doigt entre le premier et le dernier onglet', () => {
  assert.deepEqual([0, 50, 100, 150, 900].map(x => tabAt(x, 0, 200, 2)), [0, 0, .5, 1, 1]);
});
