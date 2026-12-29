/* Hors ligne : chaque fichier de l'app est dans la copie locale (`sw.js`) et préchargé (`index.html`).
   Un fichier oublié ne se voit pas en ligne ; sans réseau, l'app ne s'ouvrirait plus. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const files = (dir, ends) => readdirSync(new URL(dir, root), { recursive: true }).map(f => dir + f.replaceAll('\\', '/')).filter(f => ends.some(e => f.endsWith(e))).sort();
const cached = [...read('sw.js').split('const CORE = [')[1].split('];')[0].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]);
const preloaded = [...read('index.html').matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]);

test('tout ce que l’app utilise est dans la copie hors ligne', () => {
  assert.deepEqual([...files('src/', ['.js', '.css']), ...files('fonts/', ['.woff2']), ...files('sons/', ['.mp3'])].filter(f => !cached.includes(f)), []);
});
test('la copie hors ligne ne demande rien qui n’existe pas : un seul fichier manquant l’annulerait en entier', () => {
  assert.deepEqual(cached.filter(f => !existsSync(new URL(f || 'index.html', root))), []);
  assert.equal(new Set(cached).size, cached.length);
});
test('chaque module est préchargé, et seulement ceux qui existent', () => {
  assert.deepEqual(preloaded.slice().sort(), files('src/', ['.js']));
});
