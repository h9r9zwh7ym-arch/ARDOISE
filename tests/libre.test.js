import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanOptions, evalExpr, isCalc, showExpr, press, roundPoints, makeRound, checkRound, balanceFor, isOver, stats, MODELS } from '../src/games/libre/logic.js';
import { getGame } from '../src/games/registry.js';
import { totals, winners, playerStats } from '../src/core/scoring.js';

const LI = getGame('libre');
const typeAll = (keys, expr = '', fresh = false) => keys.reduce((e, k, i) => press(e, k, fresh && i === 0), expr);

test('Saisie : calcul, négatif, effacer, changer le signe', () => {
  assert.equal(evalExpr('12+5-3'), 14);
  assert.equal(evalExpr('-8'), -8);
  assert.equal(evalExpr('10+'), 10);         // opérateur final ignoré
  assert.equal(evalExpr(''), null);
  assert.equal(evalExpr('-'), null);
  assert.equal(typeAll(['1', '0', '+', '1', '0', '+', '5']), '10+10+5');
  assert.equal(typeAll(['-', '5']), '-5');                 // « − » au début : négatif
  assert.equal(typeAll(['5', '+', '-', '2']), '5-2');      // un opérateur remplace le précédent
  assert.equal(typeAll(['0', '7']), '7');                  // pas de zéro inutile
  assert.equal(typeAll(['1', '2', 'back']), '1');
  assert.equal(typeAll(['1', '2', 'neg']), '-12');
  assert.equal(typeAll(['5', '+', '3', 'neg']), '-8');     // ± s'applique au résultat
  assert.equal(typeAll(['neg', '4']), '-4');
  assert.equal(typeAll(Array(9).fill('9')), '999999');    // 6 chiffres au plus
  assert.ok(isCalc('10+5') && !isCalc('-5') && !isCalc('10+'));
  assert.equal(showExpr('10+5-3'), '10 + 5 − 3');
});

test('Saisie : une case choisie est remplacée par un chiffre, prolongée par un opérateur', () => {
  assert.equal(press('42', '7', true), '7');
  assert.equal(press('42', '+', true), '42+');
  assert.equal(typeAll(['+', '8'], '42', true), '42+8');
});

test('Manche : au moins un score, somme nulle vérifiée, score qui équilibre', () => {
  const R = makeRound(3);
  assert.equal(checkRound(R).ok, false);
  R.pts[0] = 30;
  assert.deepEqual(roundPoints(R), [30, 0, 0]);       // case vide = 0
  assert.equal(checkRound(R).ok, true);
  assert.equal(checkRound(R, { zeroSum: true }).ok, false);
  assert.match(checkRound(R, { zeroSum: true }).msg, /\+30/);
  R.pts[1] = -10;
  assert.equal(balanceFor(R, 2), -20);
  R.pts[2] = -20;
  assert.equal(checkRound(R, { zeroSum: true }).ok, true);
  assert.equal(balanceFor(makeRound(2), 0), null);
});

test('Fin de partie et statistiques', () => {
  assert.equal(isOver({ end: 'free' }, [999], 5), false);
  assert.equal(isOver({ end: 'rounds', rounds: 3 }, [0], 2), false);
  assert.equal(isOver({ end: 'rounds', rounds: 3 }, [0], 3), true);
  assert.equal(isOver({ end: 'score', target: 100 }, [40, 100], 4), true);
  assert.equal(isOver({ end: 'score', target: 100 }, [40, 99], 4), false);
  const rounds = [{ pts: [10, 5] }, { pts: [3, 3] }, { pts: [1, 20] }, { pts: [8, 2] }];
  const s = stats(rounds, 2, false);
  assert.deepEqual(s.best, { v: 20, i: 1 });
  assert.deepEqual(s.won, [2, 1]);                       // manche à égalité : personne
  assert.equal(s.most, 0);
  assert.deepEqual(stats(rounds, 2, true).best, { v: 1, i: 0 });
});

test('Réglages nettoyés : nom court sans balise, nombres valides', () => {
  const o = cleanOptions({ name: '  <b>Tarot</b>   du   dimanche soir ', target: '-5', rounds: 500, end: 'x', winner: 'low' });
  assert.equal(o.name, 'bTarot/b du dimanche');
  assert.equal(o.target, 100);
  assert.equal(o.rounds, 99);
  assert.equal(o.end, 'free');
  assert.equal(o.winner, 'low');
});

test('Partie complète : gagnant selon le réglage, fin au score, stats par nom de jeu', () => {
  const g = LI.setup({ id: 'g1', gameId: 'libre', playerIds: ['a', 'b'], options: { name: 'Mölkky', winner: 'high', end: 'score', target: 50 } });
  assert.equal(LI.title(g), 'Mölkky');
  assert.equal(LI.statKey(g), 'libre:mölkky');
  g.rounds[0].pts = [30, 12]; g.cur = 1; LI.prepareRound(g);
  assert.equal(LI.isOver(g), false);
  g.rounds[1].pts = [25, null]; g.cur = 2;
  assert.equal(LI.isOver(g), true);
  assert.deepEqual(totals(LI, g), [55, 12]);
  assert.deepEqual(winners(LI, g), [0]);
  const low = { ...g, options: { ...g.options, winner: 'low' } };
  assert.deepEqual(winners(LI, low), [1]);
  assert.equal(LI.describe({ winner: 'low', end: 'rounds', rounds: 5, zeroSum: true }), 'Le moins de points gagne · 5 manches · somme nulle');
  // les statistiques d'un joueur séparent les jeux par leur nom
  const db = { players: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bob' }], games: [{ ...g, status: 'done' }, { ...g, id: 'g2', status: 'done', options: { ...g.options, name: 'Tarot' } }] };
  const ps = playerStats(db, getGame, 'a');
  assert.deepEqual(Object.keys(ps.byGame).sort(), ['libre:mölkky', 'libre:tarot']);
  assert.equal(ps.byGame['libre:tarot'].label, 'Tarot');
});
test('Score exact (Mölkky) : dépasser fait retomber à la moitié', () => {
  const g = LI.setup({ id: 'g', gameId: 'libre', playerIds: ['a', 'b'], options: { name: 'Mölkky', end: 'score', target: 50, exact: true } });
  [[45, 10], [8, 10], [25, 5]].forEach(pts => { g.rounds[g.cur].pts = pts; g.cur++; LI.prepareRound(g); });
  assert.deepEqual(totals(LI, g, 2), [25, 20]);
  assert.deepEqual(LI.roundPoints(g, 1), [-20, 10]);
  assert.deepEqual(totals(LI, g), [50, 25]);
  assert.equal(LI.isOver(g), true);
});
test('« Qui gagne » : une victoire par manche, fin au nombre de victoires', () => {
  const g = LI.setup({ id: 'g', gameId: 'libre', playerIds: ['a', 'b'], options: { name: 'Billard', count: 'wins', end: 'score', goal: 2, winner: 'low' } });
  [0, 1, 1].forEach(w => { g.rounds[g.cur].win = w; g.cur++; LI.prepareRound(g); });
  assert.deepEqual(totals(LI, g), [1, 2]);
  assert.equal(LI.isOver(g), true);
  assert.deepEqual(winners(LI, g), [1]);
  assert.equal(LI.describe(g.options), 'On note qui gagne · premier à 2');
});
test('Jeux déjà réglés : leurs réglages restent valides ; une ancienne partie se compte en points', () => {
  for (const m of MODELS) {
    const o = cleanOptions({ name: m.name, ...m.options });
    assert.equal(o.name, m.name);
    for (const [k, v] of Object.entries(m.options)) assert.equal(o[k], v, `${m.name} : ${k}`);
  }
  const old = { gameId: 'libre', status: 'done', playerIds: ['a', 'b'], options: { name: 'Uno', winner: 'low', end: 'free' }, rounds: [{ pts: [5, null] }], cur: 1 };
  assert.deepEqual(totals(LI, old), [5, 0]);
  assert.deepEqual(winners(LI, old), [1]);
});
