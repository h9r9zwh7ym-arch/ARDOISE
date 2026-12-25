/* Les copies de passage (ce qui vole, s'efface ou glisse par-dessus un écran) ont leur propre style : si l'une d'elles
   porte le nom d'une classe déjà utilisée par un écran, c'est cet écran qui se déforme. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const MOTION = ['core/motion.js', 'core/live.js', 'core/board.js', 'core/scenes.js', 'core/deck.js', 'core/fan.js'];
const games = readdirSync(new URL('../src/games/', import.meta.url), { recursive: true }).filter(f => f.endsWith('.js')).map(f => `games/${f}`);
const words = s => s.match(/[a-zA-Z_][\w-]*/g) || [];

test('une copie de passage ne porte jamais le nom d’une classe des écrans', () => {
  const passing = new Set(MOTION.map(read).flatMap(s => [...s.matchAll(/(?:pane\(|className = |new Pack\(\w+, )'([^']+)'/g)].flatMap(m => words(m[1]))));
  const screens = new Set(['app.js', 'core/ui.js', 'core/charts.js', 'core/tally.js', 'core/fan.js', ...games].map(read)
    .flatMap(s => [...s.matchAll(/class="((?:\$\{[^}]*\}|[^"])*)"/g)].flatMap(m => words(m[1]))));
  assert.ok(['shot', 'under', 'raise'].every(c => passing.has(c)) && screens.has('rank-n'), 'les deux listes sont bien lues');
  assert.deepEqual([...passing].filter(c => screens.has(c)), []);
});
