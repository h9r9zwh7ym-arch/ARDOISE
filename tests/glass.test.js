/* Le verre sous le doigt : de combien un bouton gonfle, et quel onglet est sous le doigt. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swell, rebound, tabAt, dropShape, give, spring1, dropBox, lensStrips } from '../src/core/glass.js';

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
test('la goutte soulevée déborde de la barre ; lancée, elle s’allonge et s’amincit', () => {
  assert.deepEqual(dropShape(0, 0), [1, 1]);
  const [w, h] = dropShape(1, 0), [w2, h2] = dropShape(1, .25);
  assert.ok(h * 54 > 62 && w > 1 && w2 > w && h2 < h);
  assert.ok(give(5000) < 5 && give(-40) < 0);
});
test('la goutte dépasse un peu l’onglet, revient, et se pose', () => {
  const s = { p: 0, v: 0 }, path = [];
  for (let i = 0; i < 90; i++) { spring1(s, 1, 300, 23, 1000 / 60); path.push(s.p); }
  assert.ok(Math.max(...path) > 1.02 && Math.max(...path) < 1.12);
  assert.ok(Math.abs(s.p - 1) < .001);
});
test('la goutte ne dépasse jamais les bouts de la barre : elle s’écrase contre le bord', () => {
  for (const x of [-.2, 0, .5, 1, 1.2]) for (const pull of [-.1, 0, .3]) {
    const [L, R] = dropBox(x, 1, pull, 378, 2);
    assert.ok(L >= 0 && R <= 378 && R - L > 120);
  }
  assert.ok(dropBox(-.1, 1, 0, 378, 2)[2] > dropBox(.5, 1, 0, 378, 2)[2]);
});
test('le verre : aucune fente entre les tranches, grossi au centre, tassé au bord, et invisible une fois posé', () => {
  const s = lensStrips(100, 290, 1), out = (z, v) => z.sx * v + z.tx;
  assert.ok(near(out(s[0], s[0].s0), 100, 1e-6) && near(out(s.at(-1), s.at(-1).s1), 290, 1e-6));
  s.slice(1).forEach((z, i) => assert.ok(near(z.s0, s[i].s1, 1e-6) && near(out(z, z.s0), out(s[i], s[i].s1), 1e-6)));
  assert.ok(s[6].sx > 1.1 && s[0].sx < .7 && s[0].s0 < 100 + 95 * .14);
  lensStrips(100, 290, 0).forEach(z => assert.ok(near(z.sx, 1, 1e-6) && near(z.tx, 0, 1e-6) && z.sy === 1));
});
