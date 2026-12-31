import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gamesOf, gameStats } from '../src/games/stats.js';
import { playerStats } from '../src/core/scoring.js';
import { getGame, GAMES } from '../src/games/registry.js';

const partie = (gameId, rounds, options = {}, n = 4, k = 1) => ({ id: `${gameId}${k}`, gameId, status: 'done', startedAt: k, endedAt: k, cur: rounds.length,
  playerIds: Array.from({ length: n }, (_, i) => `p${i}`), options: { ...getGame(gameId).defaultOptions(), ...options }, rounds });
const vu = (games, id = 'p0', key = games[0].gameId) => { const list = gamesOf({ games }, getGame, id, key); return { list, ...gameStats(list) }; };
const tile = (s, mot) => s.tiles.find(t => t.l.includes(mot))?.v;
const barres = s => Object.fromEntries(s.bars.rows.map(b => [b.l, b.n]));

test('Skull King : mises exactes, à zéro, trop ou pas assez de plis', () => {
  const e = (bid, tricks) => ({ bid, tricks });
  const s = vu([partie('skull-king', [
    { cards: 1, e: [e(0, 0), e(1, 1)] }, { cards: 2, e: [e(0, 1), e(1, 1)] }, { cards: 3, e: [e(3, 1), e(1, 2)] }, { cards: 4, e: [e(2, 2), e(2, 2)] }], {}, 2)]);
  assert.equal(tile(s, 'exactes'), '50\u202f%');
  assert.equal(tile(s, 'zéro'), '50\u202f%');
  assert.equal(tile(s, 'meilleure manche'), 40);
  assert.deepEqual(barres(s), { Exacte: 2, 'Trop de plis': 1, 'Pas assez de plis': 1 });
});
test('Président : combien de fois chaque rôle, neutre seulement s’il existait', () => {
  const o = (...order) => ({ order, putsch: null });
  assert.deepEqual(barres(vu([partie('president', [o(0, 1, 2, 3, 4), o(1, 2, 0, 3, 4), o(1, 2, 3, 4, 0), o(0, 2, 3, 4, 1)], {}, 5)])),
    { Président: 2, 'Vice-président': 0, Neutre: 1, 'Vice-trou du cul': 0, 'Trou du cul': 1 });
  assert.ok(!('Neutre' in barres(vu([partie('president', [o(0, 1, 2, 3)])]))));
});
test('Skyjo : 2 sur 3, et ses manches', () => {
  const m = (...scores) => ({ scores, closer: 0 }), g = [partie('skyjo', [m(5, 20), m(-2, 30)], {}, 2, 1), partie('skyjo', [m(9, 9)], {}, 2, 2), partie('skyjo', [m(1, 40)], {}, 2, 3)];
  const s = vu(g), all = playerStats({ games: g }, getGame, 'p0').byGame.skyjo;
  assert.deepEqual([s.list.filter(t => t.won).length, s.list.length], [all.wins, all.played]);
  assert.deepEqual([all.wins, all.played], [2, 3]);
  assert.deepEqual(s.list.map(t => t.g.id), ['skyjo3', 'skyjo2', 'skyjo1']);
  assert.equal(tile(s, 'manches gagnées'), '75\u202f%');
  assert.equal(tile(s, 'moyenne'), 5.5);   // 5, −2, 18 (doublé), 1
  assert.equal(tile(s, 'doublé'), 1);
});
test('Uno : manches gagnées et série ; une série ne passe pas d’une partie à l’autre', () => {
  const w = (...l) => l.map(win => ({ win })), s = vu([partie('uno', w(1, 0, 0), {}, 3, 1), partie('uno', w(0, 0, 1), {}, 3, 2)]);
  assert.equal(tile(s, 'manches gagnées ·'), '67\u202f%');
  assert.equal(tile(s, 'affilée'), 2);
});
test('Jass : les Matchs de son équipe ; Différenzler : annonces exactes', () => {
  const sch = match => ({ trump: 'spade', pts: 100, match, weis: [20, 50], stoeck: null });
  const s = vu([partie('jass', [sch(0), sch(1), sch(null)])], 'p1');
  assert.equal(tile(s, 'Match'), 1);
  assert.equal(tile(s, 'Weis'), 150);
  const d = vu([partie('jass', [{ pred: [50, 50, 57], pts: [50, 40, 67] }, { pred: [10, 50, 57], pts: [30, 60, 67] }], { variant: 'diff' }, 3)]);
  assert.equal(tile(d, 'exactes'), '50\u202f%');
  assert.equal(tile(d, 'écart'), 10);
});
test('Fléchettes : moyenne, meilleure volée, triples et ratées', () => {
  const s = vu([partie('flechettes', [{ d: [['T20', 'T20', 'T20'], ['1', '1', '1']] }, { d: [['20', '0', '1'], ['1', '1', '1']] }], { start: '301' }, 2)]);
  assert.deepEqual(s.tiles.map(t => t.v), [100.5, 180, 3, 1]);
});
test('Blackjack et Menteur', () => {
  const h = (...r) => ({ hands: r.map(result => ({ bet: 10, result, doubled: false })), insurance: false });
  const b = vu([partie('blackjack', [{ e: [h('win', 'lose')], dealerBJ: false }, { e: [h('bj')], dealerBJ: false }], {}, 1)]);
  assert.deepEqual(barres(b), { Gagnées: 1, Blackjacks: 1, Égalités: 0, Perdues: 1 });
  assert.equal(tile(b, 'meilleure'), 15);
  const m = vu([partie('menteur', [{ left: [0, 5] }, { left: [7, 0] }], {}, 2)]);
  assert.equal(tile(m, 'gagnées'), '50\u202f%');
  assert.equal(tile(m, 'moyenne'), 3.5);
});
test('Jeux à boire : comptés par jeu, sans victoire', () => {
  const g = [partie('purple', [{ sips: [3, 0], loser: 0, size: 3, ok: [3, 2], purple: [1, 0], best: [2, 2] }], {}, 2)];
  assert.deepEqual(playerStats({ games: g }, getGame, 'p0').byDrink.purple, { played: 1, sips: 3, label: 'Purple' });
  assert.equal(tile(vu(g), 'bonnes réponses ·'), '75\u202f%');
  const py = vu([partie('pyramide', [{ sips: [0, 2], claims: [{ from: 0, to: 1, truth: false, res: 'drink', sips: 2 }, { from: 0, to: 1, truth: false, res: 'bluff', sips: 4 }] }], {}, 2)]);
  assert.deepEqual(py.tiles.map(t => t.v), [2, '50\u202f%']);
});
test('Aucun jeu ne casse sur une partie vide ou en cours', () => {
  GAMES.forEach(m => {
    if (m.free) return;
    assert.ok(gameStats([]).tiles);
    const g = { ...partie(m.id, []), status: 'playing' };
    assert.equal(gamesOf({ games: [g] }, getGame, 'p0', m.id).length, 0);
    assert.ok(!gameStats([{ g: { ...g, status: 'done' }, mod: m, i: 0, side: 0 }]).tiles.some(t => /NaN|Infinity/.test(String(t.v))), m.id);
  });
});
