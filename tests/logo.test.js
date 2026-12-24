/* Le logo (quatre traits de craie, le cinquième en travers) est dessiné à plusieurs endroits :
   l'icône, l'ouverture, l'accueil et le dos des cartes. Ce sont toujours les mêmes traits. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const strokes = [...read('icons/logo.svg').matchAll(/ d="([^"]+)"/g)].flatMap(m => m[1].split(/ (?=M)/));
const css = read('src/styles.css');
const rule = sel => (css.split('\n').join(' ').match(new RegExp(`${sel.replace(/[.>]/g, '\\$&')} \\{([^}]*)\\}`)) || [])[1] || '';

test('le logo a cinq traits, les mêmes partout', () => {
  assert.equal(strokes.length, 5);
  ['index.html', 'src/core/ui.js', 'src/core/tally.js', 'src/styles.css'].forEach(f => assert.deepEqual(strokes.filter(s => !read(f).includes(s)), [], f));
});

test('le dos des cartes porte le logo, dans tous les jeux', () => {
  ['.pc.back', '.backs > i'].forEach(sel => assert.match(rule(sel), /var\(--pc-logo\)/, sel));
  assert.doesNotMatch(css, /repeating-linear-gradient/);
});
