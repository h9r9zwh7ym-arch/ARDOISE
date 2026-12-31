/* « Juste les gorgées » (Purple, Pyramide), et le retour d'une feuille à celle d'avant. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getGame } from '../src/games/registry.js';
import { sipStats, checkRound, drunk } from '../src/games/shared/sips.js';
import { gameStats } from '../src/games/stats.js';
import { trailTo } from '../src/core/ui.js';

const start = (id, mode, n = 3) => { const mod = getGame(id); return [mod, mod.setup({ id: 'g', gameId: id, status: 'playing', dealer: 0, playerIds: Array.from({ length: n }, (_, i) => `p${i}`), options: { ...mod.defaultOptions(), ...(mode ? { mode } : {}) } })]; };

for (const id of ['purple', 'pyramide']) {
  test(`${id}, juste les gorgées : aucune carte tirée, on arrête quand on veut`, () => {
    const [mod, g] = start(id, 'scores', 12);
    assert.equal(g.st, undefined);
    assert.deepEqual(g.rounds, [{ sips: Array(12).fill(0) }]);
    assert.equal(mod.manualEnd(g), true);
    assert.equal(mod.players(g.options).max, 12);
    g.rounds[0].sips[2] = 4; g.rounds.push({ sips: Array(12).fill(0) }); g.cur = 1;
    assert.equal(mod.isOver(g), false);
    assert.equal(mod.roundPoints(g, 0)[2], 4);
    assert.equal(mod.progress(g).label, 'Tour 2');
    assert.equal(mod.roundsLabel(2, g), '2 tours');
    assert.deepEqual(mod.visibleOptions(g.options, 12).map(o => o.key), ['mode']);
  });
  test(`${id} : sans ce choix (les anciennes parties), les cartes de l’app`, () => {
    const [mod, g] = start(id);
    delete g.options.mode;
    assert.ok(g.st);
    assert.equal(mod.isOver(g), false);
    assert.doesNotMatch(mod.progress(g).label, /undefined/);
    assert.ok(mod.visibleOptions(g.options, 3).length > 1);
    assert.equal(mod.manualEnd(g), id === 'purple');
  });
}
test('Un tour où personne n’a bu ne se valide pas ; les totaux et le plus gros tour', () => {
  assert.equal(checkRound({ sips: [0, 0] }).ok, false);
  assert.equal(checkRound({ sips: [0, 1] }).ok, true);
  const rounds = [{ sips: [2, 0] }, { sips: [1, 5] }];
  assert.deepEqual(drunk(rounds, 2), [3, 5]);
  assert.deepEqual(sipStats(rounds, ['Ana', 'Bob']).map(x => x.v), [2, 8, 5]);
});
test('Statistiques d’un joueur : gorgées par tour, tours sans boire', () => {
  const [mod, g] = start('purple', 'scores', 2);
  g.rounds = [{ sips: [2, 0] }, { sips: [0, 3] }]; g.status = 'done';
  assert.deepEqual(gameStats([{ g, mod, i: 0, side: 0 }]).tiles.map(t => t.v).slice(0, 2), [1, 2]);
});
test('Feuilles : on revient à celle d’avant, la même redessinée ne compte pas deux fois', () => {
  const a = { title: 'Camille' }, b = { title: 'Camille · Skyjo' };
  assert.deepEqual(trailTo([], null, 'Camille'), []);
  assert.deepEqual(trailTo([], a, 'Camille'), []);
  assert.deepEqual(trailTo([], a, b.title), [a]);
  assert.deepEqual(trailTo([a], b, b.title), [a]);
  assert.deepEqual(trailTo([a], b, 'Camille'), []);
  assert.deepEqual(trailTo([], { title: 'Qui a un 7 ?' }, 'Ana donne…', true), []);
});
test('Tournée : aucune transition ne ralentit la carte qu’on tire', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const rule = css.split('\n').find(l => l.startsWith('.tc:active'));
  assert.match(rule, /:not\([^)]*\.fx-hand/);
});
