import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreEntry, totals, checkTricks, makeRound, newEntry, bonusOf,
  cardsFor, deckSize, maxDestroyed
} from '../src/games/skull-king/scoring.js';

const SK = { scoring: 'sk', cannonball: false, wager: false, loot: false, kraken: false, whale: false };
const RASCAL = { ...SK, scoring: 'rascal' };
const e = o => ({ ...newEntry(), ...o });
const pts = (o, cards, opts = SK) => scoreEntry(e(o), cards, opts).pts;

test('Skull King — exemples du livret officiel', () => {
  assert.equal(pts({ bid: 3, tricks: 3 }, 5), 60);        // Calvin : 20 × 3
  assert.equal(pts({ bid: 2, tricks: 4 }, 5), -20);       // Angela : −10 × 2
  assert.equal(pts({ bid: 0, tricks: 0 }, 7), 70);        // Kate : 10 × 7
  assert.equal(pts({ bid: 0, tricks: 2 }, 9), -90);       // Johnny : −10 × 9
});

test('Skull King — bonus uniquement si la mise est exacte', () => {
  // Exemple du livret : sirène prend le Skull King + jaune 14 → +50
  assert.equal(pts({ bid: 1, tricks: 1, sk14: 1, c14: 1 }, 3), 20 + 50);
  assert.equal(pts({ bid: 2, tricks: 1, sk14: 1, c14: 1 }, 3), -10);
  assert.equal(pts({ bid: 2, tricks: 2, sk: 2, mer: 1, b14: 1 }, 5), 40 + 60 + 20 + 20);
});

test("Butin compté seulement si l'option est active", () => {
  assert.equal(bonusOf(e({ loot: 1 }), SK), 0);
  assert.equal(bonusOf(e({ loot: 1 }), { ...SK, loot: true }), 20);
});

test('Rascal — coup direct / frappe à revers / échec (PDF officiel)', () => {
  // Exemple B : 4 cartes, potentiel 40
  assert.equal(pts({ bid: 1, tricks: 1 }, 4, RASCAL), 40);
  assert.equal(pts({ bid: 0, tricks: 1 }, 4, RASCAL), 20);
  assert.equal(pts({ bid: 4, tricks: 2 }, 4, RASCAL), 0);
  // Bonus : tous / moitié / aucun
  assert.equal(pts({ bid: 2, tricks: 2, sk: 1 }, 4, RASCAL), 40 + 30);
  assert.equal(pts({ bid: 2, tricks: 1, sk: 1 }, 4, RASCAL), 20 + 15);
  assert.equal(pts({ bid: 3, tricks: 1, sk: 1 }, 4, RASCAL), 0);
});

test('Rascal — boulet de canon', () => {
  const C = { ...RASCAL, cannonball: true };
  assert.equal(pts({ bid: 2, tricks: 2, shot: 'boul' }, 4, C), 60);
  assert.equal(pts({ bid: 2, tricks: 1, shot: 'boul' }, 4, C), 0);
  assert.equal(pts({ bid: 2, tricks: 1, shot: 'chev' }, 4, C), 20);
});

test('Pari de Rascal le Flambeur : gagné si exact, perdu sinon', () => {
  const W = { ...SK, wager: true };
  assert.equal(pts({ bid: 1, tricks: 1, wager: 20 }, 3, W), 40);
  assert.equal(pts({ bid: 1, tricks: 2, wager: 10 }, 3, W), -20);
  assert.equal(pts({ bid: 1, tricks: 2, wager: 10 }, 3, { ...RASCAL, wager: true }), 15 - 10);
});

test("Bug 3 — les totaux n'incluent que les manches jouées", () => {
  const rounds = [1, 2, 3, 4, 5].map(c => makeRound(c, 3));
  rounds[0].e[0].bid = 1; rounds[0].e[0].tricks = 1;   // A : +20 ; B, C : mise 0 réussie → +10
  assert.deepEqual(totals(rounds, SK, 3, 1), [20, 10, 10]);
  assert.deepEqual(totals(rounds, SK, 3, 0), [0, 0, 0]);
  // Le total = somme des points manche par manche (ce qu'affiche la feuille de score)
  const sheet = [0, 1, 2].map(i => scoreEntry(rounds[0].e[i], 1, SK).pts);
  assert.deepEqual(totals(rounds, SK, 3, 1), sheet);
});

test('Bug 1 — Kraken / Baleine blanche : plis détruits acceptés', () => {
  const R = makeRound(5, 3);
  R.e[0].tricks = 2; R.e[1].tricks = 2; R.e[2].tricks = 0;
  const K = { ...SK, kraken: true };
  assert.equal(checkTricks(R, SK, 3).ok, false);           // sans Kraken : 4/5 refusé
  R.destroyed = 1;
  assert.equal(checkTricks(R, K, 3).ok, true);             // 4 + 1 détruit = 5
  assert.equal(checkTricks(R, SK, 3).ok, false);           // détruit sans Kraken en jeu
  R.e[2].tricks = 1;
  assert.equal(checkTricks(R, K, 3).ok, false);            // 5 + 1 = trop
  R.e[2].tricks = 0; R.e[1].tricks = 1; R.destroyed = 2;
  assert.equal(checkTricks(R, { ...K, whale: true }, 3).ok, true);
  assert.equal(maxDestroyed({ kraken: true, whale: true }), 2);
});

test('Partie à 2 : Barbe Grise prend les plis restants', () => {
  const R = makeRound(5, 2);
  R.e[0].tricks = 2; R.e[1].tricks = 1;
  const c = checkTricks(R, SK, 2);
  assert.equal(c.ok, true); assert.equal(c.rest, 2);
  R.e[1].tricks = 4;
  assert.equal(checkTricks(R, SK, 2).ok, false);
});

test('Nombre de cartes ajusté au paquet', () => {
  assert.equal(cardsFor(10, SK, 8), 8);     // livret : 8 joueurs → 8 cartes max
  assert.equal(cardsFor(10, SK, 7), 10);
  assert.equal(deckSize({ loot: true, kraken: true, whale: true }, 4), 74);
  assert.equal(deckSize({ loot: true }, 2), 70);  // pas de Butin à 2
});

test('Tigresse jouée en Pirate : jusqu’à 6 captures par le Skull King (+30 chacune)', async () => {
  const { BONUSES } = await import('../src/games/skull-king/scoring.js');
  assert.equal(BONUSES.find(b => b.key === 'sk').max, 6);
  assert.equal(pts({ bid: 1, tricks: 1, sk: 6 }, 10), 20 + 180);
});

test('Boulet de canon : bonus complets si exact, aucun sinon', () => {
  const C = { ...RASCAL, cannonball: true };
  assert.equal(pts({ bid: 2, tricks: 2, shot: 'boul', b14: 1 }, 6), 40 + 20); // SK scoring unaffected
  assert.equal(pts({ bid: 3, tricks: 3, shot: 'boul', b14: 1 }, 6, C), 90 + 20);
  assert.equal(pts({ bid: 3, tricks: 2, shot: 'boul', b14: 1 }, 6, C), 0);
});

test('À 2 joueurs, Barbe Grise est optionnel', async () => {
  const { checkTricks, makeRound, cardsFor, hasGhost } = await import('../src/games/skull-king/scoring.js');
  const R = makeRound(5, 2); R.e[0].tricks = 2; R.e[1].tricks = 1;
  assert.equal(hasGhost(SK, 2), true);
  assert.equal(checkTricks(R, SK, 2).ok, true);                        // 2 plis pour Barbe Grise
  const NoGhost = { ...SK, greybeard: false };
  assert.equal(checkTricks(R, NoGhost, 2).ok, false);                  // sans lui, les 5 plis sont aux joueurs
  R.e[1].tricks = 3;
  assert.equal(checkTricks(R, NoGhost, 2).ok, true);
  assert.equal(cardsFor(10, NoGhost, 2), 10);
});

test('Livret français : feuille de score (p. 17) et exemples de Rascal (p. 19 et 20)', () => {
  // p. 17, manche 1 puis manche 2
  assert.equal(pts({ bid: 0, tricks: 0 }, 1), 10);
  assert.equal(pts({ bid: 1, tricks: 1, c14: 1 }, 1), 30);
  assert.equal(pts({ bid: 1, tricks: 1, sk: 1 }, 2), 50);
  assert.equal(pts({ bid: 2, tricks: 0 }, 2), -20);
  assert.equal(pts({ bid: 0, tricks: 1 }, 2), -20);
  // p. 19, exemple A : 3 cartes, mises 0, 1 et 2 réussies
  for (const b of [0, 1, 2]) assert.equal(pts({ bid: b, tricks: b }, 3, RASCAL), 30);
  // p. 20 : 6 cartes, mise sur 3
  const C = { ...RASCAL, cannonball: true };
  assert.deepEqual([['chev', 3], ['chev', 2], ['boul', 3], ['boul', 2]].map(([shot, tricks]) => pts({ bid: 3, tricks, shot }, 6, C)), [60, 30, 90, 0]);
});

test('Mise à zéro : 10 par carte réellement distribuée, peu importe les plis pris', () => {
  for (let c = 1; c <= 10; c++) {
    assert.equal(pts({ bid: 0, tricks: 0 }, c), 10 * c);
    for (let t = 1; t <= c; t++) assert.equal(pts({ bid: 0, tricks: t }, c), -10 * c);
  }
  assert.equal(pts({ bid: 0, tricks: 0 }, cardsFor(10, SK, 8)), 80);   // manche 10 à 8 joueurs : 8 cartes
});

const { default: SKG } = await import('../src/games/skull-king/index.js');
const SKL = await import('../src/games/skull-king/scoring.js');
const NOMS = ['Ana', 'Bob', 'Cid', 'Dom'];
const nouvelle = (n = 4, options = {}, format = 'eclair') => SKG.setup({ id: `g${Math.random()}`, gameId: 'skull-king', format, dealer: 1, playerIds: [...Array(n).keys()], options: { ...SKG.defaultOptions(), ...options } });
const app = (g, said = []) => ({ said, game: () => g, names: g2 => NOMS.slice(0, g2.playerIds.length), totals: g2 => g2.playerIds.map(() => 0), save() {}, render() {}, toast() {}, sheet: s => said.push(s), shake: id => said.push(id), finishRound: () => said.push('fini') });
const mises = R => R.e.map(e => e.bid), plis = R => R.e.map(e => e.tricks);
const taper = (act, ...vs) => vs.forEach(v => act['sk.key']({ v: String(v) }));

test('Une mise pas encore dite reste vide, et bloque le passage aux plis', () => {
  const g = nouvelle(), a = app(g), act = SKG.actions(a);
  assert.deepEqual(mises(g.rounds[0]), [null, null, null, null]);
  taper(act, 2, 1, 0);                               // de haut en bas, quel que soit le donneur
  assert.deepEqual(mises(g.rounds[0]), [2, 1, 0, null]);
  assert.match(SKG.roundScreen(a, g).bar, /Mise de Dom\u202f\?/);
  act['sk.step']({ v: 'tricks' });
  assert.equal(g.step, 'bid');
  assert.deepEqual(a.said, ['sk-go']);
  taper(act, 3);
  act['sk.step']({ v: 'tricks' });
  assert.equal(g.step, 'tricks');
});
test('Plis : le dernier joueur se déduit, et se recalcule si on corrige', () => {
  const R = SKL.makeRound(5, 4), o = {};
  SKL.setTricks(R, 2, 2, o); SKL.setTricks(R, 3, 1, o);
  assert.deepEqual(plis(R), [null, null, 2, 1]);
  SKL.setTricks(R, 0, 1, o);
  assert.deepEqual(plis(R), [1, 1, 2, 1]);
  SKL.setTricks(R, 2, 1, o);
  assert.deepEqual(plis(R), [1, 2, 1, 1]);
  SKL.setTricks(R, 1, 2, o);                         // confirmé à la main : on n'y touche plus
  SKL.setTricks(R, 0, 0, o);
  assert.deepEqual(plis(R), [0, 2, 1, 1]);
  assert.equal(SKL.checkTricks(R, o, 4).ok, false);
});
test('Plis : quand tous sont pris, les autres ont 0', () => {
  const R = SKL.makeRound(1, 4);
  SKL.setTricks(R, 2, 1, {});
  assert.deepEqual(plis(R), [0, 0, 1, 0]);
  SKL.setTricks(R, 2, 0, {});
  assert.deepEqual(plis(R), [null, null, 0, null]);
});
test('Plis : rien ne se déduit si un pli a pu être détruit, ou revenir à Barbe Grise', () => {
  const K = SKL.makeRound(5, 3), o = { kraken: true };
  SKL.setTricks(K, 0, 2, o); SKL.setTricks(K, 1, 1, o);
  assert.equal(K.e[2].tricks, null);
  const B = SKL.makeRound(5, 2);
  SKL.setTricks(B, 0, 2, {});
  assert.equal(B.e[1].tricks, null);
  SKL.setTricks(B, 1, 2, {});
  assert.equal(SKL.checkTricks(B, {}, 2).ok, true);
  const F = SKL.makeRound(5, 2);                     // face à face : on déduit
  SKL.setTricks(F, 0, 2, { greybeard: false });
  assert.equal(F.e[1].tricks, 3);
});
test('Une partie commencée avant : les zéros jamais touchés redeviennent vides, le reste est gardé', () => {
  const vieux = (...b) => ({ cards: 5, destroyed: 0, e: b.map(bid => ({ ...SKL.newEntry(), bid, tricks: 0 })) });
  const R = vieux(0, 0, 0), S = vieux(0, 2, 0);
  SKL.openRound(R); SKL.openRound(S);
  assert.deepEqual([mises(R), plis(R)], [[null, null, null], [null, null, null]]);
  assert.deepEqual([mises(S), plis(S)], [[0, 2, 0], [null, null, null]]);
  R.e.forEach(e => { e.bid = 0; e.tricks = 0; });
  SKL.openRound(R);                                  // une seule fois
  assert.deepEqual(mises(R), [0, 0, 0]);
});
test('Le bonus n’est proposé que s’il compte', () => {
  const e = (bid, tricks, shot = 'chev') => ({ ...SKL.newEntry(), bid, tricks, shot }), sk = { scoring: 'sk' }, ra = { scoring: 'rascal', cannonball: true };
  assert.deepEqual([e(2, 2), e(2, 1), e(2, null)].map(x => SKL.bonusCounts(x, sk)), [true, false, false]);
  assert.deepEqual([e(2, 1), e(3, 1), e(2, 1, 'boul')].map(x => SKL.bonusCounts(x, ra)), [true, false, false]);
});
test('Une manche entière à l’écran : bonus en tuiles, puis validation', () => {
  const g = nouvelle(3), a = app(g), act = SKG.actions(a), R = g.rounds[0];
  taper(act, 2, 1, 1);
  act['sk.step']({ v: 'tricks' });
  act['sk.go']();
  assert.equal(a.said[0], 'sk-go');
  taper(act, 2, 1);
  assert.deepEqual(plis(R), [2, 1, 2]);
  assert.deepEqual((SKG.roundScreen(a, g).body.match(/data-act="sk.bonusOpen" data-i="\d"/g) || []).map(x => x.slice(-2, -1)), ['0', '1']);
  act['sk.bonus']({ i: '0', k: 'mer' }); act['sk.bonus']({ i: '0', k: 'mer' });
  assert.equal(R.e[0].mer, 2);
  act['sk.bonus']({ i: '0', k: 'mer' });             // au-delà du maximum, on revient à zéro
  assert.equal(R.e[0].mer, 0);
  act['sk.go']();
  assert.equal(a.said.at(-1), 'fini');
});
test('Les bonus : seulement ceux qu’on peut gagner, et pas deux fois la même carte à la table', () => {
  const o = { scoring: 'sk' }, R = SKL.makeRound(5, 3), keys = i => SKL.bonusesFor(R.e[i], o).map(b => b.key);
  [[2, 2], [3, 3], [0, 0]].forEach(([bid, tricks], i) => Object.assign(R.e[i], { bid, tricks }));
  assert.deepEqual(keys(0), ['c14', 'b14', 'mer', 'sk', 'sk14']);
  assert.deepEqual(keys(2), []);                                   // aucun pli : rien à capturer
  assert.deepEqual(SKL.bonusesFor(R.e[2], { ...o, loot: true }).map(b => b.key), ['loot']);
  SKL.addBonus(R, 0, 'b14', o);
  assert.deepEqual(SKL.bonusRoom(R, 1, 'b14', o), { max: 0, by: 0 });
  SKL.addBonus(R, 1, 'b14', o);
  assert.equal(R.e[1].b14, 0);
  SKL.addBonus(R, 0, 'c14', o); SKL.addBonus(R, 0, 'c14', o);
  assert.equal(SKL.bonusRoom(R, 1, 'c14', o).max, 1);
  SKL.addBonus(R, 0, 'sk', o);
  assert.equal(SKL.bonusRoom(R, 1, 'sk14', o).max, 0);              // il n'y a qu'un Skull King
  SKL.addBonus(R, 0, 'sk14', o);
  assert.deepEqual([R.e[0].sk, R.e[0].sk14], [0, 1]);
  R.e[0].tricks = 1;                                               // mise ratée : ses bonus ne comptent plus, ils se libèrent
  assert.equal(SKL.bonusRoom(R, 1, 'b14', o).max, 1);
});
