# Ardoise — plan du projet

Ardoise est un carnet de scores pour jeux de cartes. C'est une web app installable sur iPhone
(PWA), entièrement en français. Elle fonctionne hors ligne et garde ses données sur l'appareil
(`localStorage`).

## Principes techniques

- **Aucune étape de build.** On utilise du HTML, du CSS et du JavaScript natif en modules ES.
  Le site s'héberge tel quel, par exemple sur GitHub Pages. Pour développer en local :
  `npm start`, qui lance un serveur sur <http://localhost:8080>.
  Les modules ES ne marchent pas en ouvrant le fichier directement (`file://`), d'où le serveur.
- **Logique de score pure.** Elle vit dans des fichiers sans DOM, testés avec `node --test`
  (`npm test`) et sans aucune dépendance.
- **Un jeu = un dossier** dans `src/games/<jeu>/`. Ajouter un jeu ne touche pas au reste.

## Structure

```
index.html              coquille : barre du haut, vue, barre d'action, onglets, feuille modale
manifest.webmanifest    manifest PWA
sw.js                   service worker : hors ligne + mise à jour automatique (comme Zeste et ASCEN)
icons/                  logo.svg + icônes PNG générées
fonts/                  Fraunces et Manrope (hébergées, hors ligne)
src/
  styles.css            thème clair/sombre et composants
  app.js                navigation, écrans communs, modification des manches
  core/
    store.js            persistance (localStorage « ardoise.v1 ») + reprise de « skullking.v3 »
    scoring.js          totaux, classement (ex æquo), gagnants, statistiques joueurs
    ui.js               composants : compteur, interrupteur, choix segmenté, feuille, toast, icônes
    motion.js           le mouvement : ressorts, vitesses et gestes, réglés ici pour toute l'app
    live.js             met l'écran à jour sur place et anime ce qui a changé
    tally.js            les bâtons : un trait de craie par manche
    board.js            le classement : dépassement, couronne, totaux qui roulent
    scenes.js           d'un écran à l'autre : ouverture, carte qui s'ouvre, duel final, coup d'éponge
    deck.js             le paquet de cartes : lancer, reprendre, mélanger
    glass.js            le verre sous le doigt : boutons qui gonflent, goutte des onglets à tirer
    edge.js             revenir en glissant depuis le bord gauche (fait ce que fait la flèche du haut)
    fan.js              la main de cartes de l'accueil (« Nouvelle partie ») : sa place, le doigt, la carte qu'on lance
    film.js             le film de la partie, sur l'écran de fin
    championship.js     championnat : un groupe suivi sur une année civile, tous jeux confondus (pur, testé)
    compare.js          face-à-face de deux joueurs : qui finit devant l'autre quand ils jouent ensemble (pur, testé)
  games/
    registry.js         liste des jeux disponibles
    skull-king/
      index.js          module : formats, options, points, écran de saisie, éditeur de manche
      scoring.js        calcul des points (pur, testé)
      rules-fr.js       règles affichées dans l'app
      RULES.md          règles retenues, variantes, sources, décisions
    skyjo/ jass/ president/ menteur/ blackjack/   même organisation (index.js, scoring.js, rules-fr.js, RULES.md)
    libre/              « Autre jeu » : compteur libre (pavé calculateur, jeux enregistrés)
    purple/ pyramide/ tournee/   jeux à boire (logic.js testé ; tournee/cards.js + packs.js + talk.js + mini.js
                        + couple.js : 1795 cartes, 19 jeux)
tests/                  npm test (node --test, sans dépendance) ; offline.test.js échoue si un fichier manque dans
                        sw.js ou index.html
```

## Contrat d'un module de jeu

C'est le contrat appliqué par `src/games/skull-king/index.js`. Les jeux suivants le compléteront,
par exemple avec les équipes pour le Jass ou une fin de partie à score cible pour le Skyjo.

```js
export default {
  id, name, tagline,
  players: { min, max } | (opts) => ({ min, max }),
  startBlock?(opts, n),                    // raison de bloquer « Commencer », ou null (Tournée : aucun jeu pour n joueurs)
  winner: 'highest' | 'lowest',
  formats, defaultFormat,                  // ex. Classique, Éclair…
  options,                                 // variantes : { key, label, type, def, when?, desc, prominent? }
                                           //   type : 'toggle' | 'choice' | 'text' (nom) | 'number' (presets, max)
                                           //        | 'multi' (choices { id, name, desc, icon, hot?, group? } ; group : intertitre) ; prominent : sur l'écran principal
  defaultOptions(), visibleOptions(opts, n), optionsSummary(opts, n), formatSummary(game, n),
  setup(game),                             // prépare les manches
  isOver(game),
  roundPoints(game, r),                    // points de chaque joueur pour la manche r
  prepareRound?(game),                     // manche suivante quand leur nombre n'est pas fixé (Skyjo)
  finalize?(game, totals, upto),           // ajustement global des totaux (inutilisé pour l'instant)
  firstPlayerLabel?,                       // « Donne en premier » (Skull King) : ordre des joueurs modifiable
  validateRound(game, round),              // { ok, msg }
  roundHead(game, r), nextLabel(game), endStats(game, names),
  progress(game, totals),                  // { label, total, ratio } : l'avancement, montré en bâtons
                                           //   sans ratio : `total` manches prévues, un bâton pour chacune
                                           //   ratio null : pas de fin prévue, un bâton par manche jouée
                                           //   ratio 0 à 1 : un score à atteindre, les bâtons et une barre
  roundScreen(api, game),                  // écran de saisie de la manche en cours
  editorBody(api, game, draft),            // contenu de « Modifier la manche »
  actions(api),                            // gestionnaires des boutons du module
  rulesHtml,
  // jeux à boire
  kind?: 'drink',                          // section « Jeux à boire », scores en gorgées, pas de victoire
  free?: true,                             // pas de score : l'écran de jeu est tout le jeu (Tournée)
  summary?(game, names),                   // écran de fin d'un jeu « free »
  manualEnd?, roundChart?: false, optionsSub?, roundsLabel?(n, game), unit?(v),
  // jeux nommés par les joueurs (« Autre jeu »)
  title?(game),                            // nom affiché de la partie (« Tarot ») au lieu de name
  statKey?(game),                          // clé des statistiques et des filtres (« libre:tarot »)
  describe?(options)                       // résumé d'un jeu enregistré dans « Nouvelle partie »
};
```

Les jeux à boire utilisent un paquet virtuel commun (`src/games/shared/cards.js`) : l'app tire
et affiche les cartes, et compte les gorgées toute seule.

Un module n'anime rien lui-même. Les compteurs, les choix, le bouton principal, le classement, les
bâtons, la fin de partie et son film bougent déjà. Pour le reste, il marque dans son écran ce qui
peut bouger, et le noyau s'en charge (`src/core/live.js`) :

| Attribut | Effet |
|---|---|
| `data-roll` | ce nombre roule quand il change |
| `data-fly="clé"` | ce nombre voyage jusqu'à l'élément qui porte ensuite la même clé (la mise, du compteur au nom) |
| `data-swap="étape"` | ce texte est remplacé en douceur quand l'étape change |
| `data-key="…"` | retrouve un élément d'un affichage à l'autre, même s'il a changé de place : à mettre sur les lignes qui peuvent apparaître, partir ou changer d'ordre |
| `data-wipe="300"` | s'il s'en va, ce bloc est d'abord essuyé sur place (ici, au bout de 300 ms) |
| `data-self` | ce bloc s'anime lui-même (un paquet de cartes) |

Un jeu qui a un paquet de cartes suit le modèle décrit en tête de `src/core/deck.js` ; pour retourner
une carte devant tout le monde, `suspense()` est dans `src/games/shared/cards.js`.

Le noyau gère tout ce qui est commun aux jeux, et un module ne contient que ce qui est propre au
jeu. Le noyau s'occupe de :

- la création d'une partie et le choix des joueurs ;
- la reprise d'une partie en cours ;
- l'historique et les statistiques ;
- le classement, avec le total affiché une seule fois ;
- la feuille de score ;
- la modification de n'importe quelle manche après coup, avec recalcul automatique.

## Modèle de données

```js
// localStorage['ardoise.v1']
{
  schema: 1,
  players: [ { id, name, createdAt } ],                     // réutilisables d'une partie à l'autre
  games: [                                                  // historique (parties terminées et en cours)
    {
      id, gameId: 'skull-king', status: 'playing' | 'done',
      startedAt, endedAt,
      playerIds: [...],
      options: { scoring: 'sk', loot: true, kraken: true, ... },   // variantes choisies
      rounds: [ { /* données propres au jeu */ }, ... ],            // jamais de total stocké
      format: 'classique', cur: 2, step: 'bid', dealer: 0
    }
  ],
  championships: [                                         // championnats annuels ; le classement n'est
    { id, name, year: 2027, playerIds: [...], all: false, createdAt }   // pas stocké, il se recalcule
  ],
  current: '<id de la partie en cours>' | null,
  prefs: { theme: 'auto' | 'light' | 'dark', adult, deck,
           customGames: [ { name, options, at } ] },        // jeux « Autre jeu » enregistrés (12 au plus)
  legacyImported: true
}
```

On ne stocke **jamais de total**. Les totaux se recalculent toujours à partir des manches,
c'est ce qui garantit que modifier une manche met tout à jour.

Les statistiques par joueur se calculent depuis `games` : parties jouées, victoires, meilleur
score, et des statistiques propres à chaque jeu (pour Skull King, le taux de mises exactes).

La partie de l'ancienne app (`skullking.v3`) est reprise au premier lancement. L'ancienne clé
est conservée intacte, par sécurité.

## Feuille de route

| Phase | Contenu | État |
|---|---|---|
| 0 | Plan, extraction du calcul Skull King + tests, 4 bugs corrigés, manifest PWA | ✅ fait |
| 1 | Noyau Ardoise : accueil, joueurs réutilisables, historique, stats, reprise de l'ancienne sauvegarde ; Skull King devient le 1er module ; nouveau design | ✅ fait |
| 2 | Skyjo et Skyjo Action : saisie du total de chaque grille, doublement automatique, fin à 100 points (RULES.md + tests) | ✅ fait |
| 3 | Jass : Schieber, Coiffeur, Différenzler | ✅ fait (à valider) |
| 4 | Président / Trou du cul | ✅ fait (à valider) |
| 5 | Menteur | ✅ fait (version à valider) |
| 6 | Blackjack (jetons et gains) | ✅ fait (à valider) |
| 7 | Graphiques (fin de partie, joueurs), optimisation, animations | ✅ fait |
| 8 | Thème sombre noir ; section « Jeux à boire » : Purple, Pyramide, Tournée (façon Picolo, 184 cartes originales) | ✅ fait (à valider) |
| 9 | « Autre jeu » : compteur pour tous les autres jeux (pavé calculateur, score cible ou manches, somme nulle, jeux enregistrés) ; Tournée en 5 catégories dont Coquin (538 cartes) ; historique filtrable par jeu et par joueur, avec statistiques | ✅ fait (à valider) |
| 10 | Tournée : plus de cartes « bateau » ; 11 jeux en 3 groupes (Classiques, Pour débattre, 18+) dont Débat, Sans filtre, Tu préfères, C'est un 10, Paranoïa (question secrète à maintenir appuyé) et 7 secondes (chrono sur la carte) ; 740 cartes | ✅ fait (à valider) |
| 11 | Président : une seule carte échangée à 2 et 3 joueurs ; plus aucun avertissement (alcool, 18+) ; Tournée : 19 jeux en 5 groupes (Classiques, Pour débattre, Drama, Hot, Couple), dont L'intrus (mots secrets), Red flag, Oui ou non, Balance et Podium, et une section Couple (Nous deux, Qui de nous deux ?, Sous la couette) ; environ 230 cartes trop sages remplacées, Coquin plus osé ; 1177 cartes | ✅ fait (à valider) |
| 12 | Version 2.0 « Ultime » : sauvegarde et restauration des données (fichier), parties abîmées mises de côté au lieu de bloquer l'app, « Annuler » après chaque suppression, filet de sécurité au démarrage ; gestes (glisser les cartes Tournée, fermer les feuilles vers le bas) ; animations douces (paquet de cartes, titre et onglets qui glissent, écran du vainqueur dessiné à la craie), sans confettis ; historique plus rapide ; Tournée : 1505 cartes | ✅ fait (à valider) |
| 13 | Version 2.1 : économie de batterie (écran gardé allumé tant qu'on s'en sert, libéré après 2 minutes sans toucher ; plus aucune animation qui tourne en continu ; minuteries arrêtées en arrière-plan) ; championnat annuel d'un groupe de joueurs (onglet Joueurs : classement, séries, course aux victoires, détail par jeu, partage) ; Tournée : jeux rangés dans des groupes repliables, durée Court / Moyen / Long (30, 60 ou 100 cartes), 290 cartes sur de nouveaux terrains (famille, argent, travail, la bande elle-même) ; 1795 cartes | ✅ fait (à valider) |
| 14 | Version 2.2 : comparer deux joueurs depuis leur fiche (« Comparer avec… ») : face-à-face sur les parties jouées ensemble (qui finit devant l'autre, égalités, parties en équipe), victoires et taux de chacun côte à côte, détail par jeu, parties communes ; 2.2.1 : un message avec bouton (« Annuler », « Recharger ») ne capte plus les touchers une fois disparu (le bouton Retour, juste dessous, répondait mal) | ✅ fait |
| 15 | Version 2.3 : l'ardoise en mouvement. Une base commune (cinq gestes, vitesses réglées à un seul endroit) et dix animations : l'ouverture qui se replie dans le logo, la carte qui s'ouvre, la mise qui se range sous le nom, les bâtons à la place de la barre, le dépassement au classement, le duel final, le coup d'éponge de la revanche, le paquet de cartes lancé du doigt, la carte retournée au Menteur de la Pyramide, le film de la partie ; le logo au dos des cartes ; « Partie en cours » lisible en thème sombre | ✅ fait (à valider) |
| 16 | Version 2.4 : un « toc » sous le doigt sur iPhone (iOS 17.4 et plus) pour les boutons + et −, le pavé de chiffres, l'ordre d'arrivée du Président, « Valider » et les interrupteurs | ✅ fait (à valider sur iPhone) |
| 17 | Version 2.5 : le verre. Barre d'onglets flottante, boutons ronds, feuilles et messages translucides, boutons qui réagissent sous le doigt | ✅ fait (à valider sur iPhone) |
| 18 | Version 2.6 : verre plus transparent, retour en glissant depuis le bord gauche, accueil sur une seule page | ✅ fait (à valider sur iPhone) |
| 19 | Version 2.6.1 : les boutons gonflent sans à-coup (un seul ressort continu, calculé d'avance au lâcher) | ✅ fait (à valider sur iPhone) |
| 20 | Version 2.7 : Président, « On lui a répondu ? » sous le classement échange le Trou du cul de la dernière manche (option, annulable) | ✅ fait (à valider) |
| 21 | Version 2.8 : seul le contenu défile, les barres ne bougent plus ; ni zoom ni sélection de texte ; Tournée : « Coquin » dans « Classiques » | ✅ fait (à valider sur iPhone) |
| 22 | Version 2.9 : accueil, une main de cinq cartes remplace le bouton « Nouvelle partie » ; la carte touchée se lance, se retourne et montre le choix du jeu | ✅ fait (à valider sur iPhone) |

Pour chaque jeu, on suit les mêmes étapes :

1. Lire les règles officielles (éditeur ou fédération).
2. Écrire le `RULES.md` : règles retenues, variantes et sources.
3. Te poser les questions sur les points ambigus.
4. Écrire les tests de calcul.
5. Coder le module.

## Bugs Skull King corrigés (phase 0)

1. **Kraken / Baleine blanche.** Deux options ont été ajoutées à la création de la partie. Pendant
   la saisie des plis, un compteur « Plis détruits » est disponible. La validation exige
   « plis remportés + plis détruits = cartes distribuées », avec au plus 1 pli détruit par carte
   activée. À 2 joueurs, Barbe Grise prend les plis restants.
2. **Modifications après coup.** Chaque manche validée peut être modifiée : mises, plis, bonus,
   paris, boulet ou chevrotine, plis détruits. Les modifications se font dans une feuille dédiée,
   sur une copie de la manche, avec un aperçu des nouveaux points et totaux. « Annuler » ne change
   rien, et les totaux sont recalculés à l'enregistrement. On y accède par :
   - le bouton « Modifier » du détail de la manche ;
   - les en-têtes de colonne de la feuille de score ;
   - l'historique ;
   - les pastilles de progression ;
   - l'écran de fin de partie.
3. **Total affiché en double.** Les deux valeurs **n'étaient pas identiques**. Le classement du
   haut additionnait aussi les manches pas encore jouées, que le calcul voyait comme des
   « mises à 0 réussies » (+10 × cartes chacune). Par exemple, après la manche 1 : 560 en haut
   contre 20 en bas. Maintenant :
   - le total n'est compté que sur les manches jouées ;
   - il n'est affiché qu'une fois par écran (dans le classement) ;
   - la feuille de score montre les points de chaque manche ;
   - un test garantit que le total est égal à la somme des manches.
4. **Lisibilité.**
   - Classement en tête d'écran, avec les totaux en grand et un bouton « manche suivante » visible
     sans défiler.
   - Contraste du texte secondaire relevé (au moins 4,5:1).
   - Tailles de police augmentées (minimum ~12 px).
   - Zones tactiles agrandies : 44 à 48 px.
   - Aperçu des points de chaque joueur pendant la saisie.
   - Bandeau de validation vert ou rouge.
   - La saisie rapide n'est plus bloquée : l'ancien anti-double-tap avalait les appuis rapides
     sur « + » ; il est remplacé par `touch-action: manipulation`.

## Principes d'ergonomie

- **Loi de Hick : peu de choix par écran.** Un seul bouton principal, en bas, dans la zone du
  pouce. Les variantes sont repliées dans « Règles et variantes », avec des valeurs par défaut
  (règles de base). Pour une nouvelle partie, les joueurs et réglages de la dernière partie sont
  repris. Avec un seul jeu disponible, l'écran de choix du jeu est sauté.
- **Saisie d'une manche en 2 étapes** (mises, puis plis). Les bonus s'ouvrent à la demande,
  dans une feuille dédiée.
- **Peu de couleurs.**
  - Des neutres ardoise et craie.
  - Un seul accent, l'ocre, réservé au leader et à la progression.
  - Le vert et le rouge uniquement pour les points gagnés ou perdus.
  - Aucune couleur par joueur ni par jeu.
- **Confort sur iPhone.**
  - Zones tactiles de 44 px minimum (compteurs de 48 px).
  - Contraste du texte d'au moins 4,5:1.
  - Chiffres tabulaires, pour que les scores restent alignés.
  - Thème clair, sombre ou automatique.
  - Animations courtes, désactivées si l'iPhone demande de réduire les animations.
  - Lisible dès 320 px de large : rien ne déborde, les choix passent à la ligne au besoin.
- **Rien n'est perdu par erreur.** Chaque suppression (partie, joueur, toutes les données)
  propose « Annuler » pendant quelques secondes ; « Tout effacer » et la restauration d'une
  sauvegarde demandent en plus une confirmation. Les Réglages permettent de télécharger une
  sauvegarde et de la restaurer. Une partie abîmée est mise de côté (les Réglages proposent de
  l'effacer) au lieu de bloquer l'app.
- **Gestes.** Les feuilles se ferment en les glissant vers le bas ; dans Tournée, on glisse la
  carte vers la gauche pour la suivante, vers la droite pour revenir en arrière. Sur l'écran de fin,
  glisser le doigt sur les bâtons remonte le temps.
- **Le « toc » de l'iPhone.** Safari ne vibre que si le doigt touche lui-même un interrupteur natif :
  `tic()` (`src/core/ui.js`) en cache un dans le bouton, sans rien changer à l'écran. Réservé à la
  saisie répétée, à « Valider » et aux interrupteurs ; ni navigation, ni révélation. Si Apple retire
  cet effet, les boutons marchent toujours, sans vibrer.
- **Le total n'est affiché qu'à un endroit**, dans le classement. La feuille de score montre les
  points de chaque manche, et toucher une manche permet de la modifier.

## Le mouvement

Une animation montre ce qui vient de changer, puis laisse la place au jeu. La conception complète est
dans `docs/superpowers/specs/2026-12-23-ardoise-en-mouvement-design.md`.

- **Cinq gestes, pas un de plus** : tracer (un bâton, une coche), rouler (un nombre), voyager (une
  mise, un titre), retourner (une carte), effacer (l'éponge). Ils sont dans `src/core/motion.js`,
  avec les vitesses de toute l'app.
- **L'écran d'abord.** Il est tout de suite complet, à jour, et répond au doigt. L'animation part de
  l'ancien état : la couper à n'importe quel moment laisse le bon écran, et une animation qui échoue
  ne casse rien.
- **Rien ne tourne au repos** : ni animation, ni minuterie, ni image demandée. Aucun effet en boucle. Seule la main de cartes de l'accueil respire, neuf secondes, puis s'arrête d'elle-même.
- **Tout ce qui passe est une copie** (`data-fx`, classes `fx-…`), muette pour les lecteurs d'écran,
  insensible au doigt, retirée à la fin. Son ménage (`t.clean`) se prévoit avant de la poser : si le
  navigateur refuse une animation en route, il ne reste rien à l'écran.
- **Un toucher passe une scène** (`skippable`) sans rien déclencher dessous, même si le doigt reste
  posé.
- **« Réduire les animations » coupe tout** et montre directement le résultat ; un iPhone
  d'avant iOS 14.5 aussi.
- **On n'anime que** la position, l'opacité, la découpe, le tracé et la couleur d'un texte, pour
  rester fluide sur un vieil iPhone. Deux exceptions : la hauteur des fonds de carte, qui sont vides,
  et celle d'une feuille qui change de contenu.
- **Un bouton touché gonfle** (`src/core/glass.js`), s'éclaire sous le doigt et revient avec un rebond.

## Mise à jour de l'app

Le fonctionnement est le même que dans Zeste et ASCEN :

1. L'app s'ouvre depuis la copie enregistrée sur l'iPhone, donc instantanément et même hors
   ligne.
2. La dernière version est téléchargée en arrière-plan.
3. Si une nouvelle version arrive pendant le lancement, avant le premier toucher, l'app se
   recharge d'elle-même et affiche « Ardoise est à jour ».
4. Si l'écran a déjà été touché, un message « Nouvelle version d'Ardoise prête · Recharger »
   s'affiche. Sans rien toucher, la nouvelle version s'applique au lancement suivant.
5. Quand l'app revient au premier plan, elle revérifie s'il y a une mise à jour, au plus toutes
   les 30 minutes.
6. Si une mise à jour a été interrompue et que l'app reste bloquée sur l'écran d'ouverture, elle
   se recharge une fois d'elle-même, puis propose « Réessayer ». Ce bouton ne vide que le cache
   d'Ardoise (`ardoise-…`), jamais ceux de Zeste ou d'ASCEN.

Il n'y a rien à faire à chaque mise en ligne. Les fichiers modifiés sont détectés par leur
empreinte (ETag). Le nom du cache dans `sw.js` ne change que si la liste des fichiers change.

## Identité visuelle

Le design de référence est sur le canevas « Ardoise — design ». Il contient le logo, les
couleurs, la typographie et les écrans iPhone (ouverture, accueil, nouvelle partie,
classement, saisie d'une manche, fin de partie, joueurs).

- **Logo** : quatre traits de craie barrés d'un cinquième, en ocre, sur fond ardoise
  (`icons/logo.svg`). Il est aussi au dos de toutes les cartes à jouer.
- **Couleurs** : ardoise `#2E3A44`, craie `#F3EFE6`, ocre `#E3B04B` (seul accent),
  encre `#1D252C`, fond papier `#F5F2EB`, gain `#2E7D57`, perte `#B8433A`.
  Le thème sombre est noir pur (`#000000`) avec des surfaces gris très foncé (`#141414`).
- **Polices** : Fraunces (serif douce) pour les titres, Manrope pour le texte et les chiffres
  (tabulaires). Elles sont hébergées dans l'app (`fonts/`), pour qu'elle marche hors ligne.

- **Verre** : seul ce qui flotte au-dessus du contenu est en verre (barre d'onglets, boutons ronds du
  haut, feuilles, messages). Les cartes et les listes restent pleines, pour que les scores se lisent.
  Le bouton principal garde sa couleur. En haut et en bas, ce qui défile se floute et s'efface, sans
  trait. Les réglages sont les variables `--glass…` de `src/styles.css`. Sans flou possible, ou avec
  « Réduire la transparence », les mêmes formes sont pleines.
- **Formes** : boutons et choix en gélule, boutons à icône ronds.

## Décisions prises

- La Tigresse jouée comme Pirate puis capturée par le Skull King vaut +30.
- Boulet de canon : la règle de l'app d'origine est confirmée par les règles officielles
  (voir `RULES.md`).
- Président : à 2 et 3 joueurs, on n'échange qu'une carte ; dès 4 joueurs, 2 cartes entre Président
  et Trou du cul, 1 entre Vice-président et Vice-trou du cul.
- Usage personnel : les jeux à boire n'affichent aucun avertissement (alcool, 18+).
- Championnat : compte toutes les parties terminées dans l'année civile, sauf les jeux à boire, où
  au moins deux membres du groupe ont joué (ou tout le groupe, au choix). Classement au nombre de
  victoires, puis au taux de victoire ; un ex æquo dans une partie donne la victoire à chacun.
- Face-à-face : compte les parties terminées jouées ensemble, sauf les jeux à boire et Tournée ;
  « devant » suit le classement du jeu, départage compris ; deux coéquipiers (Jass) ne s'affrontent
  pas : la partie est comptée « en équipe ».
- Hébergement : GitHub Pages (<https://h9r9zwh7ym-arch.github.io/ARDOISE/>), servi depuis
  `main`. Les parties enregistrées sur le téléphone (`skullking.v3`) sont reprises
  automatiquement.

## Questions ouvertes

Chaque jeu a sa liste « à valider » dans son `RULES.md`. Les principales :

1. **Jass** : les Stöck sont-ils multipliés ? Objectif par défaut 1000 et multiplicateurs activés par défaut : à confirmer.
2. **Président** : à 3 joueurs, les rôles sont Président, Neutre et Trou du cul. Faut-il compter les points de la première manche ?
3. **Menteur** : version avec annonce d'une couleur ou d'une valeur ? Faut-il compter les cartes en main à la fin, ou les cartes ramassées ?
4. **Blackjack** : jetons de départ, mise par défaut, rachat de jetons.
5. **Skyjo** : variantes « maison » plus tard.
