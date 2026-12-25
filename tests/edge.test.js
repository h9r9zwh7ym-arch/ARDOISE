/* Revenir en glissant depuis le bord : quand le geste compte. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goesBack } from '../src/core/edge.js';

test('lâché assez loin ou assez vite, on revient', () => {
  assert.equal(goesBack(200, 0, 390), true);
  assert.equal(goesBack(60, .8, 390), true);
});
test('trop court, trop lent, ou ramené vers le bord : on reste', () => {
  assert.equal(goesBack(100, 0, 390), false);
  assert.equal(goesBack(20, 2, 390), false);
  assert.equal(goesBack(250, -.6, 390), false);
});
