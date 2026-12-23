# Comparer deux joueurs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Depuis la fiche d'un joueur, « Comparer avec… » ouvre un écran Face-à-face : qui a fini devant
l'autre sur les parties jouées ensemble, puis leurs statistiques côte à côte.

**Architecture:** Un module pur `src/core/compare.js` (calcul seul, testé avec `node --test`) ; l'écran,
la feuille de choix de l'adversaire et la ligne d'entrée dans `src/app.js` ; quelques règles dans
`src/styles.css`. Rien n'est stocké : tout se recalcule depuis `db.games`, comme le championnat.

**Tech Stack:** JavaScript (modules ES, sans build), `node:test`, Playwright (vérifications navigateur,
scripts hors du dépôt comme pour les versions précédentes), PWA avec service worker « cache d'abord ».

**Spec:** `docs/superpowers/specs/2026-12-23-comparer-deux-joueurs-design.md`

## Global Constraints

- Ne pas changer le design : composants existants (`.win`, `.card.list`, `.row`, `.section`, `.label`,
  `.hint`, `.link`, `.opt-row`), aucune nouvelle couleur (seulement `--brand`, `--on-brand`,
  `--on-brand-2`, `--accent`, `--ink`, `--ink-2`, `--line`, `--surface`).
- Exclus : jeux à boire (`mod.kind === 'drink'`), Tournée (`mod.free`), parties en cours, parties sans
  manche, parties abîmées (le calcul lève une erreur : partie ignorée).
- Textes en français, apostrophe ’, passés par `esc()` / `fr()` comme ailleurs.
- iPhone SE (320 px) à iPhone 13, thème clair et sombre, sans débordement.
- Hors ligne : `./src/core/compare.js` dans `CORE` de `sw.js`, `modulepreload` dans `index.html`,
  cache `ardoise-v15` ; seules les caches `ardoise-` sont touchées (jamais Zeste ni ASCEN).
- Version affichée : `2.2`.

## Review Focus

1. Prénoms de 16 caractères sur iPhone SE : en-tête et tableau sans débordement (Task 2, `compare.cjs`).
2. Ouvrir une partie depuis « Parties ensemble » puis Retour : on revient au même face-à-face (Task 2).
3. Jass par équipes : deux coéquipiers ne comptent ni « devant » ni « égalité », mais en équipe ; et
   « devant » suit le classement officiel, départage Schieber compris (Task 1).
4. Joueur sans partie terminée : taux « – » et non « 0 % » ; jamais ensemble : message clair, sans
   score (Task 1 pour les chiffres, Task 2 pour l'affichage).
5. Thème sombre : l'en-tête (fond `--brand`) reste lisible, nom de tête souligné en ocre (Task 2,
   captures sombres relues).

---

### Task 1: Calcul du face-à-face

**Files:**
- Create: `src/core/compare.js`
- Test: `tests/compare.test.js`

**Interfaces:**
- Consumes: `ranking`, `winners`, `playerStats`, `recentPlayers` de `src/core/scoring.js`.
- Produces:
  - `compare(db, getMod, a, b)` →
    `{ together, ahead: [na, nb], ties, team, wins: [wa, wb], byGame, games, stats: [sa, sb] }`
    - `together` : parties comptées réunissant `a` et `b` (adversaires ou coéquipiers).
    - `ahead` : fois où chacun a fini strictement devant l'autre (rangs de `ranking`, par camp via
      `mod.sideOf`) ; `ties` : même rang, camps différents ; `team` : même camp.
    - `wins` : victoires de chacun dans ces parties (`winners`, ex æquo compris, équipe comprise).
    - `byGame` : `[{ key, label, played, ahead: [x, y], ties, team }]`, clé
      `mod.statKey ? mod.statKey(g) : g.gameId`, libellé `mod.title ? mod.title(g) : mod.name`,
      du plus joué au moins joué, puis par libellé.
    - `games` : les parties comptées, de la plus récente à la plus ancienne (`endedAt || startedAt`).
    - `stats` : `[playerStats(db, getMod, a), playerStats(db, getMod, b)]` (les chiffres de la fiche).
  - `opponents(db, getMod, a)` → `[{ id, together, at }]` : tous les autres joueurs de `db.players`,
    plus de parties comptées ensemble d'abord, puis partie ensemble la plus récente (`at`), puis
    l'ordre de `recentPlayers(db)`.

- [ ] **Step 1: Write the failing tests** in `tests/compare.test.js`, with fake modules as in
  `tests/championship.test.js` (`high`, `low`, `team` à 2 camps `i % 2`, `drink`, `free`, `broken`,
  `named` avec `statKey`/`title`, `schieber` = `team` + `decideWinners: () => [1]`) :
  - `compare : seules les parties terminées, avec une manche et un gagnant, réunissant les deux` —
    en cours, sans manche, à boire, Tournée, abîmée, un seul des deux : exclues ; `together` exact.
  - `compare : devant l'autre et égalités, dans les deux sens de classement` — `high` [10, 5] → a
    devant ; `low` [10, 5] → b devant ; [7, 7] → égalité ; 4 joueurs, a 2e et b 4e → a devant.
  - `compare : en équipe à part, adversaires comptés` — `team` avec a et b aux places 0 et 2 →
    `team` 1, ni `ahead` ni `ties` ; places 0 et 1 → `ahead` selon le camp gagnant.
  - `compare : le départage du jeu décide (Schieber)` — `schieber`, a camp 0 avec plus de points,
    b camp 1 désigné gagnant par `decideWinners` → b devant.
  - `compare : victoires ensemble, par jeu, dernières parties` — égalité en tête : les deux gagnent ;
    `byGame` groupé par `statKey` (« Tarot ») et trié ; `games` du plus récent au plus ancien.
  - `compare : symétrique` — `compare(db, m, b, a).ahead` est l'inverse, `ties`/`team` identiques.
  - `compare : côte à côte = fiche joueur ; joueur sans partie` — `stats` égal à `playerStats` ;
    un joueur sans partie : `stats[1].played === 0`, `together === 0`.
  - `opponents : partenaires fréquents, puis récents, puis les autres` — ordre exact, sans `a`.
- [ ] **Step 2: Run to verify they fail** — `node --test tests/compare.test.js` → échec
  « Cannot find module ».
- [ ] **Step 3: Implement** `compare` et `opponents` dans `src/core/compare.js` (en-tête de fichier
  expliquant la règle de comptage, comme `championship.js`) ; un seul passage sur `db.games`, calcul de
  chaque partie dans un `try/catch`.
- [ ] **Step 4: Run to verify they pass** — `node --test tests/compare.test.js` puis `npm test` :
  tout passe.
- [ ] **Step 5: Commit** — `git add src/core/compare.js tests/compare.test.js` ;
  message « Comparer deux joueurs : calcul du face-à-face, testé ».

### Task 2: Écran Face-à-face, choix de l'adversaire, entrée depuis la fiche

**Files:**
- Modify: `src/app.js`, `src/styles.css`
- Test: `compare.cjs` (Playwright, dans le dossier de travail, comme `champ.cjs`)

**Interfaces:**
- Consumes: `compare`, `opponents` (Task 1).
- Produces: route `compare`, paramètres `{ a, b, all }` ; variable `cmpPair` qui garde la dernière paire
  quand l'écran est rouvert sans paramètres (retour depuis une partie).

Décisions :
- Fiche joueur : dans la liste de « Voir ses parties », si le joueur a des parties et qu'il existe un
  autre joueur, une ligne icône `duo`, « Comparer avec… », sous-titre « Face-à-face et statistiques »,
  action `cmpOpen` (`data-id`). Un seul autre joueur : écran direct ; sinon feuille de choix.
- Feuille de choix `comparePicker(fixed, current, side)` : titre « Comparer {nom} avec… », lignes
  `opt-row` (radio) avec le nom et « N parties ensemble » ou « Jamais ensemble », action `cmpSet`
  (`data-f`, `data-side`, `data-v`) ; la feuille s'ouvre défilée en haut.
- Écran `SCREENS.compare(p)` : `DEPTH.compare = 1`, titre « Face-à-face », retour vers Joueurs ; paire
  inconnue ou identique → onglet Joueurs. Ajouté à la liste des écrans dont on garde le défilement.
  - En-tête `.win` : « Face-à-face · N parties ensemble » ; ligne des deux noms en boutons `.duel-p`
    (action `cmpPick`, `data-side` `a`/`b`, icône `caret` 16), nom de tête passé par `underline()` ;
    ligne du score `<b>na</b><i>–</i><b>nb</b>` (chiffre de tête en `.lead`) ; sous-titre
    « fois devant l’autre » + « · N égalité(s) » + « · N en équipe ». Jamais ensemble : « Pas encore de
    partie ensemble » à la place du score, sans sous-titre. Seulement en équipe : « 0 – 0 » et
    « N parties dans la même équipe ».
  - « Côte à côte » : carte `.vs` (grille `minmax(0, 1fr) 4.6em 4.6em`), en-tête des deux noms
    (points de suspension), groupe « Ensemble » (« Victoires », si `together`), groupe « Toutes leurs
    parties » (« Parties », « Victoires », « Taux de victoire », « – » sans partie). Le plus grand
    chiffre en gras pour les victoires et le taux, jamais pour « Parties » ni à égalité.
  - « Par jeu, ensemble » : liste, libellé, « N parties » + égalités + « en équipe », score « x – y ».
  - « Parties ensemble · N » : 5 dernières via `gameRow`, lien « Tout voir » (`cmpAll`) au-delà.
  - Note finale : « Parties terminées jouées ensemble, sauf jeux à boire et Tournée. »
- Action `open` : `compare` rejoint `history` et `champ` comme origine ; `backFrom` renvoie
  `{ to: 'compare', label: 'Face-à-face' }`.

- [ ] **Step 1: Write the failing browser check** `compare.cjs` (clair/sombre, iPhone 13/SE) :
  données préparées (5 joueurs dont un prénom de 16 caractères, parties de plusieurs jeux dont un Jass
  par équipes où les deux sont coéquipiers, une partie à boire, une Tournée, un joueur sans partie) ;
  la fiche montre « Comparer avec… » (pas pour le joueur sans partie) ; la feuille liste les autres
  dans l'ordre d'`opponents` avec leurs nombres ; l'écran affiche les chiffres de `compare()`
  (importé dans la page) ; toucher le 2e nom change d'adversaire ; ouvrir une partie de la liste puis
  Retour ramène au même face-à-face ; « – » pour un joueur sans partie ; aucun débordement à 320 px ;
  aucune erreur console.
- [ ] **Step 2: Run to verify it fails** — `node compare.cjs light` → ÉCHECS (pas de ligne
  « Comparer avec… »).
- [ ] **Step 3: Implement** l'entrée, la feuille, l'écran et les actions dans `src/app.js`.
- [ ] **Step 4: Style** `.duel`, `.duel-p`, `.duel-sc`, `.vs` dans `src/styles.css` (grille
  `1fr auto 1fr` ; noms qui passent à la ligne ; chiffres en `var(--display)` comme `.win-n` ;
  chiffre de l'autre en `--on-brand-2` ; tableau en chiffres tabulaires).
- [ ] **Step 5: Run to verify it passes** — `node compare.cjs light`, `dark`, `dark se`, `light se` →
  TOUT OK ; relire les captures (clair, sombre, SE).
- [ ] **Step 6: Commit** — `git add src/app.js src/styles.css` ; message « Comparer deux joueurs :
  écran Face-à-face ».

### Task 3: Version 2.2, hors ligne, vérification complète, mise en ligne

**Files:**
- Modify: `sw.js`, `index.html`, `src/app.js` (`VERSION`), `PLAN.md`

- [ ] **Step 1:** `VERSION = '2.2'` ; `CACHE = 'ardoise-v15'` ; `./src/core/compare.js` dans `CORE` et en
  `modulepreload` ; `PLAN.md` : ligne `compare.js` dans la structure, phase 14 dans la feuille de route.
- [ ] **Step 2:** Vérifier que chaque module importé est en cache et préchargé (script de couverture
  utilisé pour la 2.1) → « absents du cache : aucun | sans préchargement : aucun ».
- [ ] **Step 3:** `npm test` → tout passe ; navigateur : `v2.cjs` (clair, sombre, SE), `small.cjs`
  (SE, 8, 13), `battery.cjs`, `compare.cjs` → TOUT OK.
- [ ] **Step 4:** Commit, push, demande de fusion, fusion, branche réalignée sur `main`.
- [ ] **Step 5:** Attendre que le site serve `2.2` et `ardoise-v15`, puis `live20.cjs` (attentes 2.2)
  → TOUT OK.
