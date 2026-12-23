# Ardoise en mouvement — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Les dix animations validées dans l'app, sur une base commune que les futurs jeux reprennent
sans rien écrire.

**Architecture:** `motion.js` tient les ressorts et les cinq gestes ; `live.js` met l'écran à jour sur
place au lieu de le remplacer et joue ce qui a changé (chiffres, pastilles, mises, bouton, coche). Les
grands moments (classement, carte, duel, éponge, film, paquet) sont des fichiers à part, appelés par
`app.js`. Un écran est toujours posé dans son état final avant qu'une animation commence.

**Tech Stack:** JavaScript (modules ES, sans build), Web Animations, SVG, CSS ; `node:test` pour les
calculs ; Playwright pour les vérifications à l'écran (scripts hors du dépôt, comme les versions
précédentes) ; service worker « cache d'abord ».

**Spec:** `docs/superpowers/specs/2026-12-23-ardoise-en-mouvement-design.md`

## Global Constraints

- Aucune bibliothèque, aucune étape de build. Tout nouveau fichier : `CORE` de `sw.js` et
  `modulepreload` de `index.html`. Cache `ardoise-v17` ; seuls les caches `ardoise-` sont touchés.
- Aucune nouvelle couleur : `--brand`, `--on-brand`, `--accent`, `--ink`, `--line`, `--surface`…
  Seuls ajouts : `--lift`, `--lift-sh` (ligne soulevée) et `--wet` (trace d'éponge), clair et sombre.
- `still()` vrai (« Réduire les animations », ou navigateur sans `Element.animate`) : état final direct,
  aucune copie posée à l'écran.
- Au repos : aucune animation en cours, aucune minuterie, aucune image demandée.
- Les copies qui voyagent portent `aria-hidden="true"` et `pointer-events: none` ; le vrai texte reste.
- Seulement `transform`, `opacity`, `clip-path`, `stroke-dashoffset` et la couleur du texte sont animés.
- 320 à 430 px de large, clair et sombre, sans débordement ; cibles tactiles de 44 px.
- Textes en français avec ’, passés par `esc()` / `fr()` ; l'app vouvoie, les jeux à boire tutoient.
- Version affichée : `2.3`.

## Review Focus

1. Taper vite sur « + » pendant que les chiffres roulent ou que les mises volent : la valeur finale est
   juste, aucune copie ne reste (Task 2 et 3, `live.cjs`).
2. Quitter l'écran en plein duel, éponge, film ou ouverture de carte : rien ne reste, rien ne continue
   (Task 6, 8, 9 et 12, `leave.cjs`).
3. Huit joueurs, prénoms de 16 lettres, équipes du Jass (« Ana et Cléo ») sur iPhone SE : ni débordement
   ni texte coupé pendant le mouvement (Task 5 et 8).
4. Plus petit score gagnant, totaux négatifs ou à virgule, égalités, partage des places : places, sens
   des chiffres et vainqueur justes (Task 5, 8 et 12, tests `node`).
5. Redessiner l'écran pendant une animation (« Annuler » une suppression, modifier une manche) :
   l'écran reflète les données, l'animation se termine proprement (Task 2 et 5).

---

### Task 1: Les ressorts et les cinq gestes

**Files:** Create `src/core/motion.js` · Test `tests/motion.test.js`

**Interfaces — Produces:**
- `clamp(v, a = 0, b = 1)`, `lerp(a, b, p)`, `EASE`, `still(): boolean`
- `S = { net, souple, ample, pose }`, chacun `{ ms, at(p) }` ; `spring(k, c)`
- `class Take` : `play(el, frames, opts)`, `spring(el, sp, frame, delay = 0, fill = 'backwards')`,
  `at(ms, fn)`, `tick(delay, ms, fn)`, `clean(fn)` (toujours exécuté, fini ou coupé), `over(ms)`,
  `finish()`
- `scene(build: Take => void): Take | null` : null si `still()` ; une erreur est notée, jamais propagée.
  `settle()` termine toutes les scènes en cours.
- `class Body` : `to(goal, k, c, v)`, `snap(goal)`, `hold()`, `x`, `rest`
- `rollCells(from, to, { up, short }): [{ a, b, seq }]` (pur, de gauche à droite, aligné à droite)
- `roll(el, to, { from, up, ms, delay, step, short })`, `rolled(el): string` (texte logique)
- `stroke(take, path, { ms, delay, ease })`, `textRect(el): { x, y, w, h }`,
  `flight(layer, from, to, text): { el, tint, frame(p, arc) }`

- [ ] Tests d'abord, dans `tests/motion.test.js` :

```js
test('un ressort part de 0, dépasse un peu, se pose exactement sur 1', () => {
  for (const s of Object.values(S)) { assert.equal(s.at(0), 0); assert.equal(s.at(1), 1); assert.ok(s.ms > 200 && s.ms < 1200); }
  assert.ok(Math.max(...Array.from({ length: 50 }, (_, i) => S.pose.at(i / 50))) > 1.1);
});
test('chiffres : un chiffre de plus arrive à gauche, les unités restent sous les unités', () => {
  assert.deepEqual(rollCells('9', '10', { up: true, short: true }), [{ a: ' ', b: '1', seq: [' ', '1'] }, { a: '9', b: '0', seq: ['9', '0'] }]);
});
test('chiffres : dans le long rouleau, on passe par les chiffres du milieu, dans le bon sens', () => {
  assert.deepEqual(rollCells('7', '1', { up: true })[0].seq, ['7', '8', '9', '0', '1']);
  assert.deepEqual(rollCells('3', '1', { up: false })[0].seq, ['3', '2', '1']);
});
test('chiffres : signe et virgule remplacés d’un coup', () => {
  assert.deepEqual(rollCells('+20', '−10', { up: false })[0].seq, ['+', '−']);
});
```

- [ ] `node --test tests/motion.test.js` : échec (fichier absent), puis succès une fois écrit.
- [ ] Commit `Mouvement : les ressorts et les cinq gestes`.

### Task 2: L'écran se met à jour sur place

**Files:** Create `src/core/live.js` · Modify `src/app.js` (`paint`, suppression de `applyTick`),
`src/core/ui.js` (`stepper` : `data-roll` ; `openSheet` : mise à jour si même titre ; `setTally(el, st)`),
`src/styles.css`, `src/games/{skyjo,jass}/index.js` (`setTally`), `index.html`, `sw.js`

**Interfaces:**
- Consumes: tout `motion.js`.
- Produces: `update(root, html)` ; attributs lus : `data-roll`, `data-fly="clé"`, `data-swap="étape"`,
  `data-key` (rapproche deux éléments), `data-fx` (copie de passage : jamais comparée ni effacée).
- Règles : même balise, même `id`, même première classe et même `data-key` → l'élément est gardé.
  Sinon il est inséré ou retiré. Dans `#bar`, le bouton principal est gardé d'un écran à l'autre.
- Jeux à boire (`s.live === false`) : la vue est remplacée comme avant, pour que les cartes se redonnent.

- [ ] Vérification navigateur `live.cjs` (écrite d'abord, elle échoue) : après 12 appuis en 600 ms sur
      « + », l'affichage vaut 12, une seconde plus tard aucun `[data-fx]` ni `.roll` ne reste ; le bouton
      touché est toujours le même élément ; le champ « Nom d'un joueur » se vide après un ajout ;
      l'interrupteur des variantes glisse ; la coche se trace une fois, pas à chaque appui.
- [ ] Écrire `live.js`, brancher `paint` et `openSheet`.
- [ ] `npm test`, `live.cjs`, puis parcours de tous les écrans (`tour.cjs`) sans erreur de console.
- [ ] Commit.

### Task 3: La mise qui se range

**Files:** Modify `src/games/skull-king/index.js`, `src/games/blackjack/index.js`,
`src/games/jass/index.js`, `src/core/live.js`, `src/styles.css`

- [ ] Skull King : compteur des mises et « Misé N » portent `data-fly="b<i>"` ; `.prow-s` porte
      `data-swap="<étape>"` ; les points d'une ligne portent `data-roll` ; `sk.step` appelle
      `api.render()`. Blackjack : même chose avec « Mise N ». Différenzler : champ d'annonce → « Annonce N ».
- [ ] Durées : vol `S.souple`, 50 ms d'écart par ligne, arc 20 px (compteur) ou 14 px ; ancien texte parti
      en 170 ms, nouveau en 280 ms à 130 ms ; les lignes glissent à leur nouvelle hauteur.
- [ ] Bandes d'images à temps contrôlé dans les deux sens, 320 et 390 px, 2 et 8 joueurs.
- [ ] Commit.

### Task 4: Les bâtons

**Files:** Create `src/core/tally.js` · Modify `src/app.js` (`progressOf`, accueil, écran de jeu),
`src/games/{skull-king,pyramide}/index.js` (plus de `ratio` : leur avancement se compte en manches),
`src/styles.css` · Test `tests/tally.test.js`

**Interfaces — Produces:**
- `bundles(done, total): [{ from, n, done }]`, `MAX = 50`
- `progressParts(progress, done): { marks: { done, total } | null, track: number | null }`
  - `ratio` absent : manches connues → bâtons `{ done, total }` ; plus de 50 → barre `done / total` ;
  - `ratio: null` : pas de fin → bâtons `{ done, total: done }`, rien si `done` vaut 0 ou dépasse 50 ;
  - `ratio` chiffré : barre ; bâtons en plus si `1 <= done <= 15`.
- `marksHtml({ done, total }, { cls, label })`, `drawMark(take, root, k)`

- [ ] Tests : `progressParts({ total: 10 }, 4)`, `({ total: 60, }, 4)`, `({ total: null, ratio: null }, 0 | 7 | 51)`,
      `({ total: 100, ratio: .62 }, 5 | 16)`, `bundles(7, 12)` → 3 paquets de 5, 5, 2.
- [ ] Captures 320 et 390 px, clair et sombre : 5, 10, 16 et 30 manches ; accueil et écran de jeu.
- [ ] Commit.

### Task 5: Le dépassement

**Files:** Create `src/core/board.js` · Modify `src/app.js` (`rankCard`), `src/styles.css` ·
Test `tests/board.test.js`

**Interfaces — Produces:**
- `moves(before, after): { rows: [{ i, from, to, rank: [a, b], lead: [a, b], total: [a, b] }], crown: { from, to } | null, moved: boolean }`
  où `before` / `after` sont des résultats de `ranking()` ; `crown` seulement s'il y a un seul leader
  avant et un seul après, différents.
- `playBoard(take, card, before, after, { crown: boolean, fmt })` et `jumpBoard(take, card, before, after, opts)`
  (version courte : manche modifiée).

- [ ] Tests : dépassement simple, égalité en tête (pas de `crown`), plus petit score, personne ne bouge,
      première manche (personne n'avait la couronne).
- [ ] Durées de la démo (`Board.next`) ; départ 160 ms après l'arrivée de l'écran.
- [ ] Bandes d'images : 4 et 8 joueurs, Skyjo, Jass par équipes, égalité ; toucher « Manche 6 » à 300 ms.
- [ ] Commit.

### Task 6: La carte qui s'ouvre

**Files:** Create `src/core/scenes.js` · Modify `src/app.js` (`go`), `src/styles.css`

**Interfaces — Produces:** `openCard({ ghost, back })` ; `shot(): HTMLElement` (copie muette de l'écran
affiché, à la même place, sans `id`, inerte).

- [ ] Accueil → partie (carte « Partie en cours » seulement) et retour ; toucher la flèche pendant
      l'ouverture repart de là où l'on en est.
- [ ] Ce qui voyage existe des deux côtés avec le même texte ; sinon il s'efface (Tournée, première manche).
- [ ] `leave.cjs` : quitter pendant l'ouverture, 40 fois au hasard : aucune copie, aucune minuterie.
- [ ] Commit.

### Task 7: L'ouverture, et « Partie en cours » lisible en sombre

**Files:** Modify `index.html` (cinq traits séparés), `src/styles.css`, `src/app.js`, `src/core/scenes.js`

**Interfaces — Produces:** `opening(splash): void`

- [ ] Les traits se tracent en CSS, avant même le chargement des modules ; le repli part à 700 ms.
- [ ] Le filet de sécurité du démarrage marche toujours (`bootguard.cjs`) ; « Ardoise est à jour » et le
      deuxième affichage de la session : pas d'ouverture.
- [ ] `.resume-k` en sombre : contraste d'au moins 4,5:1 sur la carte claire (mesuré).
- [ ] Commit.

### Task 8: Le duel final

**Files:** Modify `src/core/scenes.js`, `src/app.js` (`end`), `src/styles.css` · Test `tests/duel.test.js`

**Interfaces — Produces:** `duelOf(rows, { lowest }): { win, lose } | null` (pur ; null si égalité en
tête, un seul joueur, ou vainqueur désigné par départage) ; `duelScore(total, s)` =
`signe(total) × min(|total|, s)` ; `duel(view, data)`.

- [ ] Tests : plus grand et plus petit score, négatifs (`duelScore(-40, 25) === -25`), égalité → null,
      départage du Schieber → null, deux joueurs.
- [ ] Une seule fois, juste après la partie ; un toucher passe à la fin ; ce qui suit (tuiles, graphiques,
      feuille) attend la révélation sans changer de hauteur.
- [ ] Bandes d'images : Skull King 4 joueurs, Skyjo, Jass (équipes), 2 et 8 joueurs, 320 px.
- [ ] Commit.

### Task 9: Le coup d'éponge

**Files:** Modify `src/core/scenes.js`, `src/app.js` (`rematch`, `deleteGame`), `src/styles.css`

**Interfaces — Produces:** `sponge(ghost)` (plein écran), `wipe(row)` (une ligne effacée, puis la liste
se resserre).

- [ ] Revanche et Rejouer ; un toucher pendant l'éponge la termine sans toucher l'écran dessous.
- [ ] Supprimer une partie : sa ligne (ou la carte « Partie en cours ») est essuyée à son ancienne place.
- [ ] Commit.

### Task 10: Le paquet vivant

**Files:** Create `src/core/deck.js` · Modify `src/core/ui.js` (retrait de `installSwipe` et `flyOut`),
`src/games/tournee/index.js`, `src/styles.css`

**Interfaces — Produces:** `installDeck(root, run)`, `throwCard(el, dir)`, `shuffle(deck)`

- [ ] Seuils : 26 % de la largeur ou 360 px/s ; résistance x/4 sans action de ce côté.
- [ ] Mélange au tout début d'une tournée seulement (pas en la reprenant).
- [ ] `fitall.cjs` (toutes les cartes tiennent), chrono et question secrète toujours utilisables.
- [ ] Commit.

### Task 11: Menteur !

**Files:** Modify `src/games/pyramide/index.js`, `src/styles.css`

- [ ] La décision est calculée et enregistrée tout de suite ; la feuille reste ouverte pour la montrer.
      Bluff : la valeur annoncée, pâle et barrée à l'encre ; vrai : la carte. Rien d'autre de la main.
- [ ] Fermer la feuille à tout instant : le verdict est déjà dans la liste de l'écran.
- [ ] Commit.

### Task 12: Le film de la partie

**Files:** Create `src/core/film.js` · Modify `src/app.js` (`end`), `src/styles.css` · Test `tests/film.test.js`

**Interfaces — Produces:** `frames(rankAt, n): ranking[]`, `beat(n): ms` (560 ms jusqu'à 10 manches, puis
6 s au total, 180 ms au moins) ; `film(card, { frames, word, fmt, crown })`.

- [ ] Dès 3 manches, pour les jeux avec classement ; bâtons larges = curseur (doigt, flèches,
      `role="slider"`) ; « Manche N » suit le mot du jeu (`roundWord`).
- [ ] Quitter pendant le film : tout s'arrête.
- [ ] Commit.

### Task 13: Vérifier toute l'app et livrer 2.3

**Files:** Modify `src/app.js` (`VERSION`), `sw.js`, `index.html`, `PLAN.md`

- [ ] `npm test` ; tous les jeux joués de bout en bout à 320, 360 et 390 px, clair et sombre ;
      « Réduire les animations » ; appuis en rafale ; `battery.cjs` ; `perf` au processeur ralenti ×4 ;
      hors ligne ; mise à jour depuis la 2.2.1.
- [ ] `PLAN.md` : feuille de route (15), structure, contrat (`data-roll`, `data-fly`, `data-swap`,
      `progress`), principes de mouvement, gestes.
- [ ] Commit, envoi de `claude/gifted-mendel-ly3rcy`.
