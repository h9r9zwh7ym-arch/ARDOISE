import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streak, checkRound } from '../src/games/shared/winner.js';
import { HANDS, rankHand } from '../src/games/poker/hands.js';
import { totals, winners, ranking } from '../src/core/scoring.js';
import { getGame } from '../src/games/registry.js';

const play = (id, wins, options = {}) => {
  const mod = getGame(id), g = mod.setup({ id: 'g', gameId: id, status: 'playing', playerIds: ['a', 'b', 'c'], options: { ...mod.defaultOptions(), ...options } });
  wins.forEach(w => { g.rounds[g.cur].win = w; g.cur++; if (!mod.isOver(g)) mod.prepareRound(g); });
  return { mod, g };
};

test('Uno et Poker : une victoire par manche gagnée, le premier au nombre choisi gagne', () => {
  for (const id of ['uno', 'poker']) {
    const { mod, g } = play(id, [0, 1, 1, 2, 1], { end: 'w3' });
    assert.equal(mod.isOver(g), true);
    assert.deepEqual(totals(mod, g), [1, 3, 1]);
    g.status = 'done';
    assert.deepEqual(winners(mod, g), [1]);
    assert.equal(ranking(mod, g)[0].total, 3);
  }
});
test('Sans fin prévue, la partie ne s’arrête qu’à la main', () => {
  const { mod, g } = play('uno', Array(20).fill(0));
  assert.equal(mod.isOver(g), false);
  assert.equal(mod.manualEnd(g), true);
  assert.equal(mod.manualEnd(play('uno', [], { end: 'w5' }).g), false);
});
test('Il faut un gagnant pour valider ; plus longue série', () => {
  assert.equal(checkRound({ win: null }, 3).ok, false);
  assert.equal(checkRound({ win: 3 }, 3).ok, false);
  assert.equal(checkRound({ win: 0 }, 3).ok, true);
  assert.deepEqual(streak([0, 1, 1, 0, 0, 0]), { v: 3, i: 0 });
  assert.equal(streak([]), null);
});
test('Poker : chaque exemple montre bien sa main, sans carte en double, dans l’ordre', () => {
  HANDS.forEach((h, k) => {
    assert.equal(h.cards.length, 5);
    assert.equal(new Set(h.cards).size, 5);
    assert.equal(rankHand(h.cards), k, h.name);
  });
  assert.equal(rankHand(['14S', '2H', '3C', '4D', '5S']), 5);   // l'As commence aussi une quinte
});
