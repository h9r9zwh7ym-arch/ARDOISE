import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleOf, roundPoints, checkRound, exchanges, answer, answered } from '../src/games/president/scoring.js';
import president from '../src/games/president/index.js';

test('Rôles selon l’arrivée : 4 joueurs, 5 joueurs, 3 joueurs', () => {
  assert.deepEqual([0, 1, 2, 3].map(k => roleOf(k, 4)), ['p', 'vp', 'vtdc', 'tdc']);
  assert.deepEqual([0, 1, 2, 3, 4].map(k => roleOf(k, 5)), ['p', 'vp', 'n', 'vtdc', 'tdc']);
  assert.deepEqual([0, 1, 2].map(k => roleOf(k, 3)), ['p', 'n', 'tdc']);
});

test('Points : n−1 pour le Président … 0 pour le Trou du cul (Wikipédia)', () => {
  // ordre d'arrivée : joueur 2, puis 0, puis 3, puis 1
  assert.deepEqual(roundPoints({ order: [2, 0, 3, 1], putsch: null }, 4), [2, 0, 3, 1]);
});

test('Putsch : réussi = n points, raté = −1', () => {
  const o = { putsch: true };
  assert.deepEqual(roundPoints({ order: [1, 0, 2, 3], putsch: 1 }, 4, o), [2, 4, 1, 0]);
  assert.deepEqual(roundPoints({ order: [0, 2, 3, 1], putsch: 1 }, 4, o), [3, -1, 2, 1]);
  assert.deepEqual(roundPoints({ order: [1, 0, 2, 3], putsch: 1 }, 4), [2, 3, 1, 0]);   // option désactivée
});

test('Saisie : tout le monde doit être classé', () => {
  assert.equal(checkRound({ order: [0, 1], putsch: null }, 3).ok, false);
  assert.equal(checkRound({ order: [0, 1, 2], putsch: null }, 3).ok, true);
});

test('Échanges d’après la manche précédente', () => {
  const ex = exchanges({ order: [2, 0, 3, 1] }, 4, ['Ana', 'Bob', 'Cid', 'Dom']);
  assert.equal(ex.length, 2);
  assert.match(ex[0], /^Bob donne ses 2 meilleures cartes à Cid/);
  assert.match(ex[1], /^Dom donne sa meilleure carte à Ana/);
  assert.deepEqual(exchanges(null, 4, []), []);
});

test('À 2 joueurs : Président et Trou du cul, échange d’une seule carte', () => {
  assert.deepEqual([0, 1].map(k => roleOf(k, 2)), ['p', 'tdc']);
  assert.deepEqual(roundPoints({ order: [1, 0], putsch: null }, 2), [0, 1]);
  const ex = exchanges({ order: [1, 0] }, 2, ['Ana', 'Bob']);
  assert.deepEqual(ex, ['Ana donne sa meilleure carte à Bob, qui lui en rend 1 de son choix']);
});

test('À 3 joueurs : pas de Vice, échange d’une seule carte ; dès 4 joueurs, 2 cartes puis 1', () => {
  const ex3 = exchanges({ order: [2, 0, 1] }, 3, ['Ana', 'Bob', 'Cid']);
  assert.deepEqual(ex3, ['Bob donne sa meilleure carte à Cid, qui lui en rend 1 de son choix']);
  const ex5 = exchanges({ order: [4, 3, 2, 1, 0] }, 5, ['Ana', 'Bob', 'Cid', 'Dom', 'Eve']);
  assert.deepEqual(ex5, ['Ana donne ses 2 meilleures cartes à Eve, qui lui en rend 2 de son choix',
    'Bob donne sa meilleure carte à Dom, qui lui en rend 1 de son choix']);
});

const partie = (options = {}, rounds = [{ order: [0, 2, 4, 3, 1], putsch: null }]) => ({ playerIds: [0, 1, 2, 3, 4], options: { ...president.defaultOptions(), ...options }, rounds: [...rounds, { order: [], putsch: null }], cur: rounds.length });
const NOMS = ['Ana', 'Bob', 'Cid', 'Dom', 'Eve'];

test('Répondre au Trou du cul : on échange les places, les points et les cartes suivent', () => {
  const R = { order: [0, 2, 4, 3, 1], putsch: null };
  assert.deepEqual(roundPoints(R, 5), [4, 0, 3, 1, 2]);
  answer(R, 4);
  assert.deepEqual(R.order, [0, 2, 1, 3, 4]);
  assert.deepEqual(roundPoints(R, 5), [4, 2, 3, 1, 0]);
  assert.match(exchanges(R, 5, NOMS)[0], /^Eve donne ses 2 meilleures cartes à Ana/);
  assert.equal(answered(R), true);
});

test('Plusieurs réponses de suite ; revenir à l’ordre saisi efface la marque', () => {
  const R = { order: [0, 1, 2], putsch: null };
  answer(R, 0); answer(R, 1);
  assert.deepEqual(R.order, [2, 0, 1]);
  assert.equal(answered(R), true);
  const S = { order: [0, 1, 2], putsch: null };
  answer(S, 0); answer(S, 2);
  assert.deepEqual(S.order, [0, 1, 2]);
  assert.equal(answered(S), false);
});

test('Répondre : ni le Trou du cul lui-même, ni un inconnu, ni une manche incomplète', () => {
  for (const [order, who] of [[[0, 1, 2], 2], [[0, 1, 2], 7], [[], 0]]) {
    const R = { order: [...order], putsch: null };
    assert.equal(answer(R, who), false);
    assert.deepEqual(R.order, order);
  }
});

test('La ligne sous le classement : après une manche, au nom du Trou du cul, et l’option la retire', () => {
  assert.match(president.rankNote(partie(), NOMS), /Bob est Trou du cul/);
  assert.equal(president.rankNote(partie({}, []), NOMS), '');
  assert.equal(president.rankNote(partie({ answer: false }), NOMS), '');
  const old = partie(); delete old.options.answer;   // partie commencée avant la règle
  assert.match(president.rankNote(old, NOMS), /Bob/);
  assert.match(president.rankNote(partie(), ['Ana', '<b>', 'Cid', 'Dom', 'Eve']), /&lt;b&gt;/);
});

/** Les actions du jeu, avec une fausse app qui note ce qu'on lui demande. */
function jouer(game) {
  const log = [];
  const act = president.actions({ game: () => game, names: () => NOMS, draft: () => ({ round: game.rounds[0] }), sheet: s => log.push(s), closeSheet() {}, save() {}, render() {}, editorRefresh() {}, roundEdited: (g, msg, o) => log.push({ msg, ...o }) });
  return { act, log };
}
test('Le choix échange la dernière manche, « Annuler » remet tout', () => {
  const g = partie({ putsch: true }), { act, log } = jouer(g);
  g.rounds[1].putsch = 1;   // Bob annonçait un putsch en tant que Trou du cul
  const before = JSON.stringify(g.rounds);
  act['pr.answer']({});
  assert.match(log[0].title, /répondu à Bob/);
  assert.doesNotMatch(log[0].body, /data-i="1"/);
  act['pr.swap']({ i: '4' });
  assert.deepEqual(g.rounds[0].order, [0, 2, 1, 3, 4]);
  assert.equal(g.rounds[1].putsch, null);
  assert.equal(log[1].msg, 'Eve devient Trou du cul');
  assert.equal(president.roundHead(g, 0).sub, '⇄');
  log[1].undo();
  assert.equal(JSON.stringify(g.rounds), before);
});
test('Refaire l’ordre à la main efface la marque', () => {
  const g = partie(), { act } = jouer(g);
  act['pr.swap']({ i: '4' });
  act['pr.clear']({ p: 'ed' });
  assert.equal(president.roundHead(g, 0).sub, '');
});
