/* Le moteur des animations : ressorts et chiffres qui roulent (calcul seul, sans écran). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, clamp, lerp, rollCells, valueOf, still, scene, settle, Take, wiping } from '../src/core/motion.js';

test('Ressorts : chacun part de 0 et se pose exactement sur 1, en moins d’une seconde et demie', () => {
  for (const [nom, s] of Object.entries(S)) {
    assert.equal(s.at(0), 0, nom);
    assert.equal(s.at(1), 1, nom);
    assert.ok(s.ms > 200 && s.ms < 1500, `${nom} : ${s.ms} ms`);
  }
});

test('Ressorts : la couronne rebondit en se posant, un écran qui s’ouvre ne dépasse presque pas', () => {
  const haut = s => Math.max(...Array.from({ length: 101 }, (_, i) => s.at(i / 100)));
  assert.ok(haut(S.pose) > 1.1, 'la couronne dépasse puis revient');
  assert.ok(haut(S.ample) < 1.02, 'l’écran ne dépasse pas son cadre');
});

test('clamp et lerp', () => {
  assert.equal(clamp(1.4), 1);
  assert.equal(clamp(-3), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(lerp(10, 20, .25), 12.5);
});

test('Chiffres : 9 → 10, la dizaine arrive à gauche et les unités restent sous les unités', () => {
  assert.deepEqual(rollCells('9', '10', { up: true, short: true }),
    [{ a: ' ', b: '1', seq: [' ', '1'] }, { a: '9', b: '0', seq: ['9', '0'] }]);
});

test('Chiffres : 10 → 9, la dizaine s’en va', () => {
  assert.deepEqual(rollCells('10', '9', { up: false, short: true }),
    [{ a: '1', b: ' ', seq: ['1', ' '] }, { a: '0', b: '9', seq: ['0', '9'] }]);
});

test('Chiffres : un chiffre qui ne change pas ne bouge pas', () => {
  assert.deepEqual(rollCells('120', '130', { up: true }).map(c => c.seq.length), [1, 2, 1]);
});

test('Chiffres : un total roule en passant par les chiffres du milieu, dans le sens du changement', () => {
  assert.deepEqual(rollCells('7', '1', { up: true })[0].seq, ['7', '8', '9', '0', '1']);
  assert.deepEqual(rollCells('3', '1', { up: false })[0].seq, ['3', '2', '1']);
});

test('Chiffres : signes et virgules sont remplacés d’un coup', () => {
  assert.deepEqual(rollCells('+20', '−10', { up: false })[0].seq, ['+', '−']);
  assert.deepEqual(rollCells('5', '−5', { up: false }), [{ a: ' ', b: '−', seq: [' ', '−'] }, { a: '5', b: '5', seq: ['5'] }]);
});

test('Chiffres : une décimale en moins s’en va à droite, les unités ne se décalent pas', () => {
  assert.deepEqual(rollCells('37,5', '45', { up: true, short: true }).map(c => c.a + c.b), ['34', '75', ', ', '5 ']);
});

test('Chiffres : la valeur se lit avec le signe moins et la virgule français', () => {
  assert.equal(valueOf('−40'), -40);
  assert.equal(valueOf('+20'), 20);
  assert.equal(valueOf('1037,5'), 1037.5);
  assert.equal(valueOf('±0'), 0);
  assert.equal(valueOf('—'), null);
});

test('Sans écran (ou sans animations possibles) : aucune scène ne se joue, rien ne plante', () => {
  assert.equal(still(), true);
  let joue = false;
  assert.equal(scene(() => { joue = true; }), null);
  assert.equal(joue, false);
  settle();
});

test('Une prise terminée passe tout de suite à la fin : les étapes dans l’ordre, le ménage une seule fois', () => {
  const t = new Take(), vu = [];
  t.at(300, () => vu.push('b'));
  t.at(100, () => vu.push('a'));
  t.clean(() => vu.push('ménage'));
  t.finish();
  t.finish();
  assert.deepEqual(vu, ['a', 'b', 'ménage']);
});

test('Une prise coupée ne joue plus rien, mais fait son ménage', () => {
  const t = new Take(), vu = [];
  t.at(5, () => vu.push('a'));
  t.clean(() => vu.push('ménage'));
  t.stop();
  assert.deepEqual(vu, ['ménage']);
});

test('Coup d’éponge : un passage pour une ligne, deux pour une carte, quatre pour un écran, et jamais plus d’une seconde', () => {
  assert.deepEqual([62, 200, 568, 844, 1400].map(h => wiping(h).n), [1, 2, 4, 4, 4]);
  assert.ok(wiping(62).ms < wiping(200).ms && wiping(200).ms < wiping(844).ms);
  assert.ok(wiping(1400).ms < 1000);
});

test('un ménage qui échoue n’empêche pas les suivants : aucune copie ne reste à l’écran', () => {
  const said = [], log = console.error; console.error = (...a) => said.push(a);
  try {
    const left = new Set(['photo', 'calque']), t = new Take();
    t.clean(() => left.delete('photo'));
    t.clean(() => { throw new Error('raté'); });
    t.clean(() => left.delete('calque'));
    t.stop();
    assert.equal(left.size, 0);
    // pareil quand c'est la dernière étape d'une scène qui échoue
    const u = new Take(); let done = false, tidy = false;
    u.ends.push(() => { throw new Error('raté'); }, () => { done = true; });
    u.clean(() => { tidy = true; });
    u.finish();
    assert.deepEqual([done, tidy, u.live, said.length], [true, true, false, 2]);
  } finally { console.error = log; }
});

test('une étape qui échoue pendant qu’on passe à la fin : la scène se range, l’app ne se fige pas', t => {
  const said = t.mock.method(console, 'error', () => {}), take = new Take();
  let tidy = false, last = false, reads = 0, done = false;
  take.at(1000, () => { throw new Error('raté'); });
  take.at(2000, () => { last = true; });
  take.clean(() => { tidy = true; });
  // sans garde, la boucle relirait cette étape pour toujours
  Object.defineProperty(take.cues[1], 'done', { get() { if (++reads > 500) throw new Error('boucle sans fin'); return done; }, set(v) { done = v; } });
  take.finish();
  assert.deepEqual([take.live, tidy, last, said.mock.callCount()], [false, true, false, 1]);
});

test('un iPhone trop ancien pour placer les calques (avant iOS 14.5) garde l’affichage direct', async () => {
  const keep = ['window', 'matchMedia', 'Element', 'CSS'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const still = async (name, { reduced = false, animate = true, inset = true } = {}) => {
    const El = class {};
    if (animate) El.prototype.animate = () => {};
    Object.entries({ window: globalThis, matchMedia: () => ({ matches: reduced }), Element: El, CSS: { supports: p => p !== 'inset' || inset } })
      .forEach(([k, value]) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }));
    return (await import(`../src/core/motion.js?${name}`)).still();
  };
  try {
    assert.equal(await still('recent'), false);
    assert.equal(await still('calme', { reduced: true }), true);
    assert.equal(await still('sans', { animate: false }), true);
    assert.equal(await still('ios14', { inset: false }), true);
  } finally { keep.forEach(([k, d]) => (d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k])); }
});
