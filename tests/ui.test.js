/* Les touchers : celui qui a déjà servi (passer une scène, tirer une carte) ne déclenche rien d'autre en se levant. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { on, installDispatcher, noClick } from '../src/core/ui.js';

/** Un écran réduit à un bouton, et une horloge qu'on avance à la main. */
function screen(t) {
  const list = [], btn = { disabled: false, dataset: { act: 'test.go' } }, s = { n: 0, now: 1000 };
  t.mock.method(performance, 'now', () => s.now);
  globalThis.document = { getElementById: () => null, querySelectorAll: () => [] };
  t.after(() => { delete globalThis.document; });
  on({ 'test.go': () => { s.n++; } });
  installDispatcher({ addEventListener: (type, fn, capture) => list.push({ type, fn, capture: capture === true }) });
  s.fire = (type, after = 0) => {
    s.now += after;
    let stop = false;
    const e = { type, preventDefault() {}, stopPropagation() { stop = true; }, target: { closest: q => (q === '[data-act]' ? btn : null) } };
    list.filter(l => l.type === type && l.capture).forEach(l => l.fn(e));
    if (!stop) list.filter(l => l.type === type && !l.capture).forEach(l => l.fn(e));
  };
  s.tap = () => { s.fire('pointerdown', 200); s.fire('pointerup', 60); s.fire('click', 4); };
  return s;
}

test('passer une scène d’un appui long ne déclenche pas le bouton caché dessous', t => {
  const s = screen(t);
  s.fire('pointerdown');
  noClick(true);   // la scène se termine dès que le doigt se pose
  s.fire('pointerup', 1200);
  s.fire('click', 4);
  assert.equal(s.n, 0);
  s.tap();
  assert.equal(s.n, 1, 'le toucher suivant compte');
});

test('un appui interrompu ne retient pas le clavier', t => {
  const s = screen(t);
  s.fire('pointerdown');
  noClick(true);
  s.fire('pointercancel', 1200);   // la page défile : il n'y aura pas de « clic »
  s.fire('click', 400);            // Entrée sur le bouton
  assert.equal(s.n, 1);
});

test('après un geste, le « clic » qui suit est ignoré, une seule fois', t => {
  const s = screen(t);
  s.fire('pointerdown');
  s.fire('pointerup', 300);
  noClick();   // la carte est partie
  s.fire('click', 4);
  assert.equal(s.n, 0);
  s.tap();
  assert.equal(s.n, 1);
});
