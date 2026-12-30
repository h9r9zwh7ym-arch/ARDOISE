import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valueOf, labelOf, volley, playAll, turnIn, throwDart, undoDart, checkRound, average, finish, advice } from '../src/games/flechettes/scoring.js';
import { totals, winners } from '../src/core/scoring.js';
import { getGame } from '../src/games/registry.js';
const FL = getGame('flechettes');
const start = (o = {}, n = 2) => FL.setup({ id: 'g', gameId: 'flechettes', status: 'playing', playerIds: ['a', 'b', 'c'].slice(0, n), options: { ...FL.defaultOptions(), start: '301', ...o } });
const play = (g, darts) => darts.split(' ').map(c => throwDart(g, c, +g.options.start, g.options.out === 'double'));

test('Valeur et nom d’une fléchette', () => {
  assert.deepEqual(['20', 'D20', 'T20', '25', 'D25', '0'].map(valueOf), [20, 40, 60, 25, 50, 0]);
  assert.deepEqual(['T20', 'D25', '0'].map(labelOf), ['T20', '50', 'Raté']);
});
test('Une volée : dépasser annule tout et arrête la volée ; zéro tout juste gagne', () => {
  assert.deepEqual(volley(501, ['8', '20', 'T20']), { pts: 88, left: 413, used: 3, bust: false, won: false, done: true });
  assert.equal(volley(501, ['8', '20']).done, false);
  assert.deepEqual(volley(30, ['20', 'T20']), { pts: 0, left: 30, used: 2, bust: true, won: false, done: true });
  assert.equal(volley(30, ['10', '20']).won, true);
  assert.equal(volley(30, ['10', '20'], true).bust, true);   // zéro sans double
  assert.equal(volley(30, ['10', 'D10'], true).won, true);
  assert.equal(volley(50, ['D25'], true).won, true);         // le plein centre est un double
  assert.equal(volley(30, ['9', '20'], true).bust, true);    // laisser 1 est perdu
});
test('Après trois fléchettes ou un dépassement, c’est au suivant ; après le dernier, manche suivante', () => {
  const g = start();
  play(g, '8 20');
  assert.equal(turnIn(g.rounds[0], [301, 301], false), 0);
  play(g, 'T20');
  assert.equal(turnIn(g.rounds[0], [301, 301], false), 1);
  play(g, 'T20 T20 T20');
  assert.equal(g.cur, 1);
  assert.deepEqual(totals(FL, g), [213, 121]);
  play(g, '1 1 1 T20 T20 20');                              // le deuxième dépasse à sa troisième fléchette
  assert.equal(g.cur, 2);
  assert.deepEqual(totals(FL, g), [210, 121]);
});
test('Flèche de retour : fléchette par fléchette, jusque chez le joueur et la manche d’avant', () => {
  const g = start();
  play(g, '1 2 3 4 5 6');
  assert.equal(g.cur, 1);
  assert.equal(undoDart(g), true);
  assert.equal(g.cur, 0);
  assert.deepEqual(g.rounds, [{ d: [['1', '2', '3'], ['4', '5']] }]);
  undoDart(g); undoDart(g); undoDart(g);
  assert.deepEqual(g.rounds, [{ d: [['1', '2'], []] }]);
  undoDart(g); undoDart(g);
  assert.equal(undoDart(g), false);
});
test('Partie entière : le premier à zéro gagne, la fléchette gagnante peut être annulée', () => {
  const g = start();
  play(g, 'T20 T20 T20 20 20 20 T20 T20');
  assert.equal(turnIn(g.rounds[1], [121, 241], false), 0);
  assert.equal(play(g, '1')[0].won, true);
  assert.equal(play(g, '20')[0], null);                     // plus personne ne lance
  undoDart(g);
  assert.equal(play(g, '1')[0].won, true);
  assert.equal(checkRound(g.rounds, 1, 301, false).ok, true);
  g.cur++; assert.equal(FL.isOver(g), true); g.status = 'done';
  assert.deepEqual(totals(FL, g), [0, 241]);
  assert.deepEqual(winners(FL, g), [0]);
  assert.deepEqual(FL.result(g), { v: 2, unit: 'volées' });
  assert.equal(average(g.rounds, playAll(g.rounds, 301, false, 2).pts, 0), 150.5);
});
test('Corriger : trois fléchettes chacun, moins après un dépassement', () => {
  assert.equal(checkRound([{ d: [['20', '20'], ['1', '1', '1']] }], 0, 301, false).msg, 'Il manque une fléchette');
  assert.equal(checkRound([{ d: [['T20'], ['1', '1', '1']] }], 0, 50, false).ok, true);
});
test('Pour finir : chaque suite proposée arrive bien à zéro, et il n’en manque aucune', () => {
  const dbl = [...Array.from({ length: 20 }, (_, k) => 2 * k + 2), 50], any = [...new Set([25, ...dbl, ...Array.from({ length: 20 }, (_, k) => [k + 1, 3 * k + 3]).flat()])];
  for (const double of [false, true]) {
    let can = [new Set(double ? dbl : any)];
    for (let k = 1; k < 3; k++) can.push(new Set([...can[k - 1], ...[...can[k - 1]].flatMap(v => any.map(a => a + v))]));
    for (let left = 1; left <= 181; left++) for (let n = 1; n <= 3; n++) {
      const f = finish(left, n, double);
      assert.equal(!!f, can[n - 1].has(left), `${left} en ${n}, double ${double}`);
      if (f) { const v = volley(left, f.darts, double); assert.ok(v.won && v.used === f.darts.length && f.darts.length <= n, `${left} : ${f.darts}`); }
    }
  }
});
test('Pour finir : les suites habituelles', () => {
  const to = (left, n = 3) => finish(left, n, true).darts.join(' ');
  assert.equal(to(170), 'T20 T20 D25');
  assert.equal(to(100), 'T20 D20');
  assert.equal(to(60), '20 D20');
  assert.equal(to(40), 'D20');
  assert.equal(to(32), 'D16');
  assert.deepEqual(finish(8, 3).darts, ['8']);
});
test('Conseil : préparer la fin sans jamais dépasser ; rien tant que c’est trop loin', () => {
  assert.equal(advice(501, 3), null);
  assert.deepEqual(advice(60, 1, true), { aim: '20', left: 40 });
  for (const double of [false, true]) for (let left = 2; left <= (double ? 170 : 180); left++) for (let n = 1; n <= 3; n++) {
    const a = advice(left, n, double);
    assert.ok(a, `${left} en ${n}`);
    if (a.aim) assert.ok(finish(a.left, 3, double) && a.left === left - valueOf(a.aim));
  }
});
test('« Qui gagne » : des victoires, le plus gros total gagne', () => {
  const g = start({ mode: 'wins', end: 'w3' });
  g.status = 'done'; g.rounds = [{ win: 1 }, { win: 0 }, { win: 1 }, { win: 1 }]; g.cur = 4;
  assert.equal(FL.isOver(g), true);
  assert.deepEqual(winners(FL, g), [1]);
  assert.equal(FL.result(g), null);
});
