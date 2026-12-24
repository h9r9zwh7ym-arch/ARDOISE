/* Le paquet de cartes : ce que décide le doigt, et la place des cartes les unes sous les autres. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { depth, legible, edge, follow, verdict, speed } from '../src/core/deck.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} ≠ ${b}`);

test('Au repos, les bords dessinés par la feuille de style sont ceux d’où part le mouvement', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const rule = s => { const m = new RegExp(`\\.deck::${s} \\{ transform: translateY\\((\\d+)px\\) scale\\(([.\\d]+)\\);(?: z-index: -2; opacity: ([.\\d]+);)?`).exec(css); assert.ok(m, s); return m.slice(1).map(v => (v === undefined ? 1 : +v)); };
  [['after', 1], ['before', 2]].forEach(([s, rank]) => {
    const [y, k, o] = rule(s), d = depth(rank);
    near(d.y, y, s); near(d.k, k, s); near(edge(rank, 0, 2, 2), o, s);
  });
});

test('Tirer la carte du dessus fait monter toutes les autres, sans à-coup', () => {
  assert.deepEqual(depth(0), { y: 0, k: 1 });
  near(depth(.5).y, 3.5); near(depth(.5).k, .9775);
  assert.deepEqual(depth(-1), depth(0));
  assert.deepEqual(depth(9), depth(3));
  for (let s = 0; s < 3; s += .1) assert.ok(depth(s + .1).y > depth(s).y && depth(s + .1).k < depth(s).k, s);
});

test('Le texte de la suivante ne se lit qu’une fois la carte bien tirée', () => {
  assert.equal(legible(0), 0);
  assert.equal(legible(.15), 0);
  assert.ok(legible(.42) > .3 && legible(.42) < .5);   // au moment où l'on peut lâcher
  assert.equal(legible(1), 1);
});

test('Le paquet s’amincit : on ne voit pas plus de bords qu’il ne reste de cartes', () => {
  // beaucoup de cartes : deux bords avant, deux bords après, et un nouveau qui sort de derrière
  assert.deepEqual([1, 2, 3].map(i => edge(i, 0, 2, 2)), [1, .75, 0]);
  assert.deepEqual([1, 2, 3].map(i => edge(i, 1, 2, 2)), [1, 1, .75]);
  // l'avant-dernière : la dernière monte, plus rien dessous
  assert.deepEqual([1, 2, 3].map(i => edge(i, 0, 1, 0)), [1, 0, 0]);
  assert.deepEqual([1, 2, 3].map(i => edge(i, 1, 1, 0)), [1, 0, 0]);
  // une fin de règle, seule à l'écran : le paquet s'efface sous elle, et revient quand on la tire
  assert.deepEqual([1, 2, 3].map(i => edge(i, 1, 2, 0)), [1, 0, 0]);
  assert.deepEqual([1, 2, 3].map(i => edge(i, 0, 0, 2)), [0, 0, 0]);
  assert.equal(edge(1, .5, 0, 2), 1);
});

test('Du côté où rien ne part, la carte résiste', () => {
  assert.equal(follow(-80), -80);
  assert.equal(follow(80), 20);
});

test('Lâchée à plus du quart, ou d’un geste vif : la carte part ; sinon elle revient', () => {
  const w = 350;   // le quart et un peu : 91 px
  assert.equal(verdict(-92, 0, w), 'l');
  assert.equal(verdict(-90, 0, w), '');
  assert.equal(verdict(-20, -361, w), 'l');
  assert.equal(verdict(-20, -359, w), '');
  assert.equal(verdict(92, 0, w), 'r');
  assert.equal(verdict(20, 361, w), 'r');
  assert.equal(verdict(20, 0, w), '');
  // le doigt repart dans l'autre sens : on a changé d'avis
  assert.equal(verdict(-120, 400, w), '');
  assert.equal(verdict(120, -400, w), '');
  assert.equal(verdict(-120, 200, w), 'l');
});

test('L’élan est celui du dernier instant, pas de tout le geste', () => {
  const pts = [[0, 0], [16, -8], [32, -16]].map(([t, x]) => ({ t, x }));
  near(speed(pts, 40), -500);
  assert.equal(speed(pts, 200), 0);          // le doigt s'est arrêté avant de se lever
  assert.equal(speed(pts.slice(0, 1), 10), 0);
  assert.equal(speed([], 10), 0);
});
