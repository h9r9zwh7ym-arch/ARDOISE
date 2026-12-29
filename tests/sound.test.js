/* Les sons : un nom mal écrit ou un fichier absent ne se verrait pas, l'app se tairait simplement. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOUNDS, onset, play, cue } from '../src/core/sound.js';

const root = new URL('../', import.meta.url);

test('chaque son a son fichier, et chaque fichier sert', () => {
  assert.deepEqual(readdirSync(new URL('sons/', root)).filter(f => f.endsWith('.mp3')).sort(), SOUNDS.map(n => `${n}.mp3`).sort());
});
test('l’app ne demande que des sons qui existent, et les demande tous', () => {
  const src = readdirSync(new URL('src/', root), { recursive: true }).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(`src/${f}`, root), 'utf8')).filter(s => /sound\.js'/.test(s)).join('\n');
  const asked = [...src.matchAll(/(?<![.\w])(?:play|cue)\(([^;\n]*)/g)].flatMap(m => [...m[1].matchAll(/'([a-z]+)'/g)].map(x => x[1]));
  assert.deepEqual([...new Set(asked)].sort(), [...SOUNDS].sort());
});
test('le silence du début d’un MP3 est sauté, sans couper l’attaque', () => {
  const data = new Float32Array(4410);
  data.fill(.001, 0, 2205);          // le souffle de l'encodeur
  data.fill(-.5, 2205);
  assert.ok(Math.abs(onset(data, 44100) - .048) < .001);
  data.fill(.5);
  assert.equal(onset(data, 44100), 0);
  assert.equal(onset(new Float32Array(10), 44100), 0, 'un fichier muet se joue depuis le début');
});
test('sans audio, rien ne casse ; une scène passée emporte ses sons', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  play('trait');
  let clean = null;
  cue({ clean: fn => { clean = fn; } }, 100, 'trait');
  clean();
  t.mock.timers.tick(200);
});
