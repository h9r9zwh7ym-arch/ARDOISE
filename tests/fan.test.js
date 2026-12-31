/* La main de cartes de l'accueil remplace le bouton « Nouvelle partie » : elle doit tenir et se lire sur tous les iPhone,
   et chaque point touché doit désigner une carte. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, pose, cardAt, tossed, fanHtml, N, W, H } from '../src/core/fan.js';

const PHONES = [[320, 116], [320, 360], [375, 144], [390, 147], [390, 401], [430, 235], [430, 489], [844, 116]];   // largeur, place libre
const rad = Math.PI / 180;
/** Où tombe à l'écran un point (x, y) de la carte i, compté depuis le haut des cartes. */
const spot = (g, i, x, y) => { const p = pose(g, i), a = p.a * rad, dx = (x - W / 2) * p.s, dy = (y - H / 2) * p.s; return [p.x + dx * Math.cos(a) - dy * Math.sin(a), p.y + dx * Math.sin(a) + dy * Math.cos(a)]; };

test('« Nouvelle partie » se lit en entier sur la carte de devant, à toutes les tailles', () => {
  for (const [w, free] of PHONES) {
    const g = layout(w, free), low = { '': 169, mid: 137, low: 77 }[g.face];   // le bas des mots, selon la présentation
    const [right, bottom] = spot(g, N - 1, 112, low);
    assert.ok(g.top + bottom <= free, `${w} × ${free} : le nom finit à ${Math.round(g.top + bottom)}`);
    assert.ok(right <= w, `${w} × ${free} : le nom va jusqu'à ${Math.round(right)}`);
    assert.ok(g.top >= 0 && Math.min(...[0, 1, 2, 3, 4].map(i => spot(g, i, 0, 0)[1])) + g.top >= 0, 'rien ne dépasse sur la liste');
  }
});
test('les cartes gardent leur forme : entières au-dessus des onglets, ou sorties de l’écran, jamais arrêtées sous le verre', () => {
  for (const [w, free] of [...PHONES, ...Array.from({ length: 80 }, (_, k) => [320 + (k % 4) * 36, 116 + 5 * k])]) for (const below of [72, 86]) {
    const g = layout(w, free, below), at = [0, 1, 2, 3, 4].map(i => [spot(g, i, 0, H), spot(g, i, W, H)]);
    if (g.whole) {
      assert.ok(Math.max(...at.flat().map(p => p[1])) + g.top <= free - 12, `${w} × ${free} : elle touche les onglets`);
      assert.ok(spot(g, 0, 0, H)[0] > 0 && spot(g, 0, 0, 0)[0] >= 0 && spot(g, N - 1, W, 0)[0] <= w, `${w} × ${free} : elle dépasse sur les côtés`);
    } else assert.ok(pose(g, 2).y + H * g.z / 2 + g.top >= free + below, `${w} × ${free} : elle s’arrête sous les onglets`);
  }
  assert.doesNotMatch(readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8'), /\.fc-f \{[^}]*bottom: -/);
});
test('les cartes grandissent avec la place, sans jamais s’envoler', () => {
  assert.ok(layout(430, 489).z > layout(430, 235).z);
  assert.equal(layout(430, 2000).z, layout(430, 700).z);
  assert.ok(layout(320, 300).z < layout(430, 300).z);
});
test('la carte touchée est celle qu’on voit sous le doigt', () => {
  for (const [w, free] of PHONES) {
    const g = layout(w, free);
    for (let i = 0; i < N; i++) assert.equal(cardAt(g, ...spot(g, i, 18, 60)), i, `${w} × ${free}, carte ${i + 1}`);
    assert.equal(cardAt(g, 0, 40), 0);
    assert.equal(cardAt(g, w, 40), N - 1);
  }
});
test('un toucher ou une carte tirée vers le haut lance la partie ; glisser d’une carte à l’autre, non', () => {
  assert.equal(tossed(0, 0), 'tap');
  assert.equal(tossed(6, -8), 'tap');
  assert.equal(tossed(10, -90), 'pull');
  assert.equal(tossed(80, -20), null);
  assert.equal(tossed(80, -60), null);
  assert.equal(tossed(0, 60), null);
});
test('la main est un vrai bouton, avec un nom pour les lecteurs d’écran', () => {
  const html = fanHtml();
  assert.match(html, /<button[^>]*data-act="newGame"[^>]*aria-label="Nouvelle partie"/);
  assert.equal((html.match(/class="fc"/g) || []).length, N);
  assert.doesNotMatch(readFileSync(new URL('../src/app.js', import.meta.url), 'utf8'), /class="btn[^"]*" data-act="newGame"/);
});
