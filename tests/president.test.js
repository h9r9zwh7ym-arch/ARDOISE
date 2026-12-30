import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleOf, roleSlots, assign, missing, roundPoints, checkRound, exchanges, answer, answered } from '../src/games/president/scoring.js';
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

test('Échanges d’après la manche précédente : qui donne à qui, et combien de cartes', () => {
  assert.deepEqual(exchanges({ order: [2, 0, 3, 1] }, 4), [{ from: 1, to: 2, cards: 2 }, { from: 3, to: 0, cards: 1 }]);
  assert.deepEqual(exchanges({ order: [4, 3, 2, 1, 0] }, 5), [{ from: 0, to: 4, cards: 2 }, { from: 1, to: 3, cards: 1 }]);
  assert.deepEqual(exchanges({ order: [2, 0, 1] }, 3), [{ from: 1, to: 2, cards: 1 }]);   // pas de Vice : une seule carte
  assert.deepEqual(exchanges(null, 4), []);
  assert.deepEqual(exchanges({ order: [2, null, null, 1] }, 4), []);
});

test('À 2 joueurs : Président et Trou du cul, échange d’une seule carte', () => {
  assert.deepEqual([0, 1].map(k => roleOf(k, 2)), ['p', 'tdc']);
  assert.deepEqual(roundPoints({ order: [1, 0], putsch: null }, 2), [0, 1]);
  assert.deepEqual(exchanges({ order: [1, 0] }, 2), [{ from: 0, to: 1, cards: 1 }]);
});

/** Une manche saisie en touchant des couples [place, joueur]. */
const saisir = (n, picks, R = { order: [], putsch: null }) => { picks.forEach(([k, i]) => assign(R, k, i, n)); return R; };

test('On ne désigne que les rôles : une ligne chacun, jamais le Neutre', () => {
  assert.deepEqual([2, 3, 4, 5, 6].map(roleSlots), [[0, 1], [0, 2], [0, 1, 2, 3], [0, 1, 3, 4], [0, 1, 4, 5]]);
});

test('Le reste se déduit : le Neutre à 3, le dernier rôle à 2 et à 4', () => {
  assert.deepEqual(saisir(3, [[0, 1], [2, 0]]).order, [1, 2, 0]);
  assert.deepEqual(saisir(2, [[0, 1]]).order, [1, 0]);
  assert.deepEqual(saisir(4, [[0, 1], [3, 0], [1, 2]]).order, [1, 2, 3, 0]);
  assert.deepEqual(saisir(4, [[2, 3], [1, 2], [3, 0]]).order, [1, 2, 3, 0]);   // dans n'importe quel ordre
  assert.deepEqual(saisir(5, [[0, 1], [4, 0], [1, 2], [3, 4]]).order, [1, 2, 3, 4, 0]);
});

test('Il manque un rôle : on dit lequel, et la manche ne se valide pas', () => {
  const R = saisir(4, [[0, 1]]);
  assert.equal(missing(R, 4), 3);
  assert.deepEqual(checkRound(R, 4), { ok: false, msg: 'Qui est Trou du cul\u202f?' });
  assert.equal(missing(saisir(3, [[2, 0]]), 3), 0);
  assert.equal(missing(saisir(3, [[0, 1], [2, 0]]), 3), undefined);
});

test('Toucher un nom qui a déjà un rôle échange les deux joueurs ; retoucher le même le retire', () => {
  assert.deepEqual(saisir(4, [[0, 1], [3, 0], [1, 2], [0, 0]]).order, [0, 2, 3, 1]);
  assert.deepEqual(saisir(3, [[0, 1], [0, 0]]).order, [0, null, null]);          // on s'était trompé
  assert.deepEqual(saisir(3, [[0, 1], [2, 0], [0, 2]]).order, [2, 1, 0]);        // l'ancien Président devient neutre
  const R = saisir(3, [[0, 1], [2, 0], [0, 1]]);
  assert.deepEqual(R.order, [null, null, 0]);
  assert.equal(checkRound(R, 3).ok, false);
});

test('Dès 6 joueurs, les Neutres ne sont pas départagés : mêmes points', () => {
  const R = saisir(6, [[0, 1], [5, 0], [1, 2], [4, 3]]);
  assert.deepEqual(R.order, [1, 2, 4, 5, 3, 0]);
  assert.deepEqual(roundPoints(R, 6), [0, 5, 4, 1, 3, 3]);
  const S = saisir(7, [[0, 0], [6, 6], [1, 1], [5, 5]]);
  assert.deepEqual(roundPoints(S, 7), [6, 5, 3, 3, 3, 1, 0]);
  assert.equal(saisir(5, [[0, 1], [4, 0], [1, 2], [3, 4]]).tied, undefined);     // un seul Neutre : rien à départager
});

test('Une ancienne manche garde ses points, même corrigée', () => {
  const R = { order: [0, 1, 2, 3, 4, 5], putsch: null };
  assert.deepEqual(roundPoints(R, 6), [5, 4, 3, 2, 1, 0]);
  assign(R, 0, 5, 6);
  assert.deepEqual(R.order, [5, 1, 2, 3, 4, 0]);
  assert.deepEqual(roundPoints(R, 6), [0, 4, 3, 2, 1, 5]);
});

test('Une manche commencée avec l’ancienne saisie se termine avec la nouvelle', () => {
  assert.deepEqual(saisir(5, [[4, 0]], { order: [4, 1, 2], putsch: null }).order, [4, 1, null, null, 0]);
});

const partie = (options = {}, rounds = [{ order: [0, 2, 4, 3, 1], putsch: null }]) => ({ playerIds: [0, 1, 2, 3, 4], options: { ...president.defaultOptions(), ...options }, rounds: [...rounds, { order: [], putsch: null }], cur: rounds.length });
const NOMS = ['Ana', 'Bob', 'Cid', 'Dom', 'Eve'];

test('Répondre au Trou du cul : on échange les places, les points et les cartes suivent', () => {
  const R = { order: [0, 2, 4, 3, 1], putsch: null };
  assert.deepEqual(roundPoints(R, 5), [4, 0, 3, 1, 2]);
  answer(R, 4);
  assert.deepEqual(R.order, [0, 2, 1, 3, 4]);
  assert.deepEqual(roundPoints(R, 5), [4, 2, 3, 1, 0]);
  assert.deepEqual(exchanges(R, 5)[0], { from: 4, to: 0, cards: 2 });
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
test('Changer un rôle à la main efface la marque', () => {
  const g = partie(), { act } = jouer(g);
  act['pr.swap']({ i: '4' });
  act['pr.role']({ p: 'ed', k: '0', i: '2' });
  assert.equal(president.roundHead(g, 0).sub, '');
});

/** L'écran d'une manche, avec une fausse app. */
const ecran = (g, noms) => president.roundScreen({ names: () => noms }, g);
const partieDe = (n, order = [], options = {}) => ({ playerIds: [...Array(n).keys()], options: { ...president.defaultOptions(), ...options }, rounds: [{ order: [...Array(n).keys()], putsch: null }, { order, putsch: null }], cur: 1 });
const lignes = html => [...html.matchAll(/role="group" aria-label="([^"]+)"/g)].map(m => m[1]);

test('Écran : une ligne par rôle, le bouton dit ce qui manque, puis valide', () => {
  assert.deepEqual(lignes(ecran(partieDe(3), NOMS.slice(0, 3)).body), ['Président', 'Trou du cul']);
  assert.deepEqual(lignes(ecran(partieDe(4), NOMS.slice(0, 4)).body), ['Président', 'Vice-président', 'Vice-trou du cul', 'Trou du cul']);
  assert.match(ecran(partieDe(3), NOMS.slice(0, 3)).bar, /Qui est Président/);
  const fini = ecran(partieDe(3, [1, 2, 0]), NOMS.slice(0, 3)).bar;
  assert.match(fini, /Valider la manche/);
  assert.match(fini, /Cid est neutre/);
  assert.match(ecran(partieDe(6, [1, 2, 4, 5, 3, 0]), [...NOMS, 'Fan']).bar, /Eve et Fan sont neutres/);
});

test('Écran : les noms sont échappés partout', () => {
  const s = ecran(partieDe(3, [1, 2, 0]), ['<i>', '<b>', '<u>']);
  assert.doesNotMatch(s.body + s.bar, /<i>|<u>|<b><b>/);
  assert.match(s.bar, /&lt;u&gt; est neutre/);
});

test('Valider : refusé tant qu’il manque un rôle', () => {
  const g = partieDe(3), said = [];
  const act = president.actions({ game: () => g, save() {}, render() {}, toast: m => said.push(m), shake: id => said.push(id), finishRound: () => said.push('fini') });
  act['pr.validate']();
  assert.deepEqual(said, ['pr-go']);
  act['pr.role']({ p: 'pr', k: '0', i: '1' });
  act['pr.role']({ p: 'pr', k: '2', i: '0' });
  act['pr.validate']();
  assert.equal(said[1], 'fini');
});
