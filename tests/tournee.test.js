import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, TYPES } from '../src/games/tournee/cards.js';
import { slotsOf, makeOrder, pickPlayers, resolve, rollSips, makeState, next, back, playedCount, MAX_ACTIVE } from '../src/games/tournee/logic.js';

const byId = id => CARDS.find(c => c.id === id);

test('Paquet : identifiants uniques, types connus, chaque règle a sa fin', () => {
  assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length);
  assert.ok(CARDS.length >= 150);
  CARDS.forEach(c => {
    assert.ok(TYPES[c.t], c.id);
    if (c.t === 'virus') assert.ok(c.end, c.id);
    assert.ok(!/\{[^ABCsS]\}/.test(c.x), c.id);
  });
});

test('Joueurs cités : les moins cités d’abord, toujours différents', () => {
  assert.equal(slotsOf({ x: '{A} contre {B} : {C} arbitre' }), 3);
  const p = pickPlayers(2, [3, 0, 2, 0]);
  assert.deepEqual(p.slice().sort(), [1, 3]);
});

test('Texte : prénoms en gras (échappés), gorgées accordées', () => {
  const h = resolve('{A} offre {s} à {B}, ou boit {S}.', ['Ana', 'Bob<'], [1, 0], 1);
  assert.equal(h, '<b>Bob&lt;</b> offre 1 gorgée à <b>Ana</b>, ou boit 2 gorgées.');
  for (let k = 0; k < 50; k++) { const v = rollSips('soft'); assert.ok(v >= 1 && v <= 2); }
  for (let k = 0; k < 50; k++) { const v = rollSips('strong'); assert.ok(v >= 2 && v <= 4); }
});

test('Ordre : les cartes déjà vues passent en dernier, pas deux types identiques à la suite', () => {
  const seen = CARDS.slice(0, 100).map(c => c.id);
  const o = makeOrder(CARDS, seen);
  assert.equal(o.length, CARDS.length);
  assert.ok(o.slice(0, CARDS.length - 100).every(id => !seen.includes(id)));
  let same = 0;
  for (let i = 1; i < o.length; i++) if (byId(o[i]).t === byId(o[i - 1]).t) same++;
  assert.ok(same <= 2, `${same} paires identiques`);
});

test('Partie : règles limitées, fin de règle automatique, retour en arrière', () => {
  const names = ['Ana', 'Bob'];
  const st = makeState(makeOrder(CARDS), 2);
  let ends = 0;
  for (let k = 0; k < 120; k++) {
    const c = next(st, { byId, names, refill: () => makeOrder(CARDS) });
    assert.ok(c);
    assert.ok(st.active.length <= MAX_ACTIVE);
    assert.ok(!/\{/.test(c.html));
    assert.ok(!/Cid|\?<\/b>/.test(c.html));
    if (c.t === 'end') ends++;
  }
  assert.ok(ends > 0);
  // à 2 joueurs, aucune carte à 3 joueurs
  assert.ok(st.shown.every(c => c.t === 'end' || slotsOf(byId(c.id)) <= 2));
  const before = st.shown.length, cur = st.cur;
  back(st); back(st);
  assert.equal(st.cur, cur - 2);
  next(st, { byId, names }); next(st, { byId, names });
  assert.equal(st.shown.length, before);          // on rejoue les cartes déjà tirées
  assert.equal(playedCount(st), st.shown.filter(c => c.t !== 'end').length);
});

test('Options : un type désactivé n’apparaît jamais', () => {
  const st = makeState(makeOrder(CARDS), 3);
  for (let k = 0; k < 80; k++) next(st, { byId, names: ['A', 'B', 'C'], allow: c => c.t !== 'virus', refill: () => makeOrder(CARDS) });
  assert.ok(st.shown.every(c => c.t !== 'virus' && c.t !== 'end'));
});
