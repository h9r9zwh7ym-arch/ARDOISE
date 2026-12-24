/* Le duel final : qui s'affronte, et ce que montrent les deux scores pendant qu'ils montent. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { duelOf, duelScore } from '../src/core/scenes.js';
import { ranking, winnerMode } from '../src/core/scoring.js';

const HIGH = { winner: 'highest', roundPoints: (g, r) => g.rounds[r] }, LOW = { ...HIGH, winner: 'lowest' };
const game = (...totals) => ({ status: 'done', playerIds: totals.map((_, i) => `p${i}`), rounds: [totals], cur: 1 });
const duel = (mod, g) => { const d = duelOf(ranking(mod, g), { lowest: winnerMode(mod, g) === 'lowest' }); return d && [d.win.i, d.lose.i]; };

test('duel : les deux premiers, quel que soit le nombre de joueurs', () => {
  assert.deepEqual(duel(HIGH, game(40, 250, 210, 90)), [1, 2]);
  assert.deepEqual(duel(HIGH, game(12, 30)), [1, 0]);
});
test('duel : au plus petit score, le gagnant est le plus bas', () => {
  assert.deepEqual(duel(LOW, game(40, 25, 90)), [1, 0]);
});
test('duel : pas de duel à égalité en tête, ni tout seul', () => {
  assert.equal(duel(HIGH, game(50, 50, 10)), null);
  assert.equal(duel(LOW, game(10, 10, 50)), null);
  assert.equal(duel(HIGH, game(50)), null);
});
test('duel : à égalité pour la deuxième place, il a lieu', () => {
  assert.deepEqual(duel(HIGH, game(80, 50, 50)), [0, 1]);
});
test('duel : un vainqueur désigné par un départage ne se joue pas aux points', () => {
  const schieber = { ...HIGH, decideWinners: () => [1] };
  assert.equal(duel(schieber, game(1020, 1005)), null);   // il gagne avec moins de points
  assert.equal(duel(schieber, game(1005, 1005)), null);
  assert.deepEqual(duel(schieber, game(900, 1005)), [1, 0]);
});
test('duel : chaque score part de zéro, dans son sens, et s’arrête à son total', () => {
  assert.equal(duelScore(210, 0), 0);
  assert.equal(duelScore(210, 100), 100);
  assert.equal(duelScore(210, 250), 210);
  assert.equal(duelScore(-40, 25), -25);
  assert.equal(duelScore(-40, 90), -40);
  assert.ok(Object.is(duelScore(-40, 0), 0), 'jamais « -0 »');
});
