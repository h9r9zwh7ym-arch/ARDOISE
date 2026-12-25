/* L'app ne se comporte pas comme une page web : ni zoom, ni texte sélectionnable, et des barres que le défilement
   ne peut pas déplacer (Safari les laissait parfois au milieu de l'écran). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/styles.css'), rule = s => (css.match(new RegExp(`(?:^|\\n)${s.replace(/[.*]/g, '\\$&')} \\{[^}]*\\}`)) || [''])[0];

test('Seul le contenu défile : les barres sont posées par-dessus, jamais collantes', () => {
  ['.topbar', '.bar', '.tabs'].forEach(s => { assert.match(rule(s), /position: absolute/, s); assert.doesNotMatch(rule(s), /sticky/, s); });
  assert.match(rule('.view'), /overflow-y: auto/);
  ['src/app.js', 'src/core/scenes.js', 'src/core/film.js', 'src/core/deck.js', 'src/core/live.js', 'src/games/tournee/index.js', 'src/games/libre/index.js']
    .forEach(f => assert.doesNotMatch(read(f), /\bscrollY\b|(?<!page\(\)\.)\bscrollBy\(|window\.scroll/, f));
});
test('Pas de zoom, et le texte ne se sélectionne que dans les champs', () => {
  assert.match(read('index.html'), /maximum-scale=1/);
  assert.match(rule('html, body'), /touch-action: pan-x pan-y/);
  assert.doesNotMatch(css, /pinch-zoom|manipulation/);
  assert.match(rule('body'), /-webkit-user-select: none; user-select: none/);
  assert.match(rule('input, textarea'), /-webkit-user-select: text; user-select: text/);
  assert.match(read('src/core/ui.js'), /gesturestart/);
});
