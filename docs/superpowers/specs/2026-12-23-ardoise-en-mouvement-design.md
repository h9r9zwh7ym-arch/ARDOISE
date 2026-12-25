# Ardoise en mouvement — design

Validé le 23 décembre 2026, sur la page de démonstration des dix animations (« je garde tout. C'est
génial. Fais dans l'ordre que tu veux »). La démo fait foi pour les durées et les enchaînements.

## Intention

Que l'app paraisse « premium » et le reste dans le temps : peu d'effets, très finis, les mêmes
partout. Chaque mouvement montre ce qui vient de changer, puis laisse la place au jeu.

## Objectifs

- Les **dix animations** de la démo dans la vraie app (voir « Ce qu'on voit »).
- Une **base commune** : cinq gestes (tracer, rouler, voyager, retourner, effacer), leurs vitesses
  réglées à un seul endroit. Un futur jeu en profite sans rien écrire, parce que les gestes vivent
  dans les pièces partagées : compteurs, choix, bouton principal, classement, cartes, fin de partie.
- « Partie en cours » lisible en thème sombre (accueil).

## Non-objectifs

- Pas de nouveau design : mêmes écrans, mêmes couleurs, mêmes textes.
- Pas d'animation de plus que les dix, ni de réglage pour les choisir.

## Anti-objectifs

- Faire attendre : tout écran est tout de suite dans son état final et répond au doigt ; l'animation
  part de l'ancien état et peut être coupée à tout instant.
- Un effet qui tourne tout seul, des confettis, une couleur par joueur ou par jeu.
- Un chiffre faux, même un instant : on n'affiche que l'ancienne ou la nouvelle valeur.

## Contraintes

- Aucune bibliothèque, aucune étape de build, hors ligne.
- iPhone SE (320 px) à iPhone 13, clair et sombre ; rien ne déborde.
- « Réduire les animations » coupe tout. Un iPhone d'avant iOS 14.5 garde l'affichage direct.
- Batterie : rien ne tourne quand l'écran est posé (ni animation, ni minuterie, ni image demandée). Depuis la 2.9, la main de cartes de l'accueil respire neuf secondes avant de se poser.
- Lecteur d'écran : les copies qui voyagent sont muettes, le vrai texte est toujours en place.

## Approches envisagées

1. **Au cas par cas** (comme jusqu'ici) : rapide au début, mais chaque jeu est à refaire et tout
   finit par bouger différemment.
2. **Une base commune, écrite dans l'app** : choisi.
3. **Une bibliothèque d'animation** : plus lourde, à mettre à jour, et l'app n'a aucune dépendance.

Pour passer d'un affichage au suivant, deux façons de faire dans la base commune :

- photographier l'écran avant de le remplacer, puis rejouer la différence : tout s'interrompt au
  toucher suivant ;
- **mettre l'écran à jour au lieu de le remplacer** : choisi. Les éléments restent en place, donc un
  chiffre qui roule continue de rouler quand on touche autre chose, et les interrupteurs, pastilles et
  boutons glissent pour de vrai. La transition de vue du navigateur (View Transitions) a été écartée :
  trop récente pour un vieil iPhone, et elle bloque les touchers pendant l'animation.

## Ce qu'on voit

1. **L'ouverture.** Les quatre bâtons se tracent, le trait ocre les barre, puis l'ardoise se replie
   dans le logo de l'accueil (≈ 1,25 s, au premier lancement de la session ; un toucher la passe).
2. **La carte qui s'ouvre.** « Reprendre » ouvre la partie depuis sa carte ; le titre, l'avancement et
   le score du leader voyagent, l'ardoise de la carte devient le bouton. La flèche de retour replie tout.
3. **La mise qui se range.** Les chiffres roulent dans le sens du doigt, la pastille glisse, chaque
   mise va se ranger sous le nom du joueur, le texte du bouton change sur place. Skull King, et les
   jeux à deux étapes : Blackjack (mises, résultats), Jass Différenzler (annonces, points).
4. **Les bâtons.** Un trait par manche, le cinquième barre le paquet.
   - nombre de manches connu : les manches à venir sont à peine marquées ;
   - pas de fin prévue : un trait par manche jouée ;
   - score à atteindre : les traits, suivis de la barre, qui mesure les points ;
   - Tournée garde sa barre (jusqu'à 100 cartes) ; au-delà de 50 manches, la barre aussi.
5. **Le dépassement.** Les points tombent, les totaux roulent, celui qui remonte se soulève et double
   les autres, la couronne se pose sur le nouveau leader. Même mouvement, plus court, quand on modifie
   une manche passée.
6. **Le duel final.** Les places se dévoilent depuis le bas, les deux derniers scores montent ensemble,
   l'un s'arrête. ≈ 3 s, une seule fois par partie, un toucher passe à la fin.
   Égalité en tête, jeux à boire, Tournée : pas de duel, l'écran du vainqueur se trace à la craie.
7. **Le coup d'éponge.** « Revanche » essuie l'ardoise, la trace sèche, la manche 1 s'écrit. En petit,
   le même geste efface une partie supprimée.
8. **Le paquet vivant.** Dans Tournée, la carte part avec l'élan du doigt et la suivante monte dessous ;
   au début de la partie, le paquet se mélange et la première carte se retourne.
9. **Menteur !** (Pyramide). La carte se soulève, hésite, se retourne ; les gorgées s'inscrivent en
   bâtons chez celui qui perd. Le reste de sa main ne se voit jamais.
10. **Le film de la partie.** « Revoir la partie » rejoue les places manche après manche en six
    secondes ; en glissant le doigt sur les bâtons, on remonte le temps.

## Cas limites décidés

- **Plus petit score gagnant** (Skyjo, Menteur, Différenzler) : le duel monte de la même façon, et
  c'est celui qui s'arrête le premier qui gagne.
- **Scores négatifs** : ils partent de zéro et descendent.
- **Modifier une manche, revenir sur une partie terminée, l'ouvrir depuis l'historique** : pas de duel.
- **Toucher en rafale** : les chiffres suivent, sans sauter ni prendre de retard.
- **Écran quitté en plein mouvement** : rien ne reste à l'écran, rien ne continue en arrière-plan.
- **Une animation qui échoue** ne casse pas l'écran : il est déjà complet.

## Laissé au constructeur (choix faits)

- Fichiers : `core/motion.js` (ressorts et gestes), `core/live.js` (mise à jour de l'écran sur place),
  `core/tally.js` (bâtons), `core/board.js` (classement), `core/scenes.js` (ouverture, carte, duel,
  éponge), `core/film.js`, `core/deck.js` (cartes à lancer).
- Un jeu déclare ce qui bouge avec un attribut : `data-roll` (ce nombre roule quand il change),
  `data-fly="clé"` (ce nombre voyage jusqu'à l'élément qui porte la même clé), `data-swap="étape"`
  (ce texte est remplacé en douceur quand l'étape change). Ajoutés en route : `data-key` (retrouver
  une ligne qui a changé de place), `data-wipe` (essuyer un bloc qui s'en va), `data-self` (un bloc qui
  s'anime lui-même).
- Version 2.3.

## Ajouté en route

- **Le logo au dos des cartes** (demandé le 23 décembre 2026) : il remplace les chevrons sur tous les
  dos : les mains et les cartes cachées de la Pyramide, et le paquet qui se mélange dans Tournée.

## Décisions prises en route

Ce que la page de démonstration et le plan ne disaient pas, ou ce qui a changé en construisant. Sauf
mention contraire, revenir sur l'une d'elles ne demande qu'un petit réglage.

**À chaque manche**

- Les nombres volent dans leur ligne, pas au-dessus de l'écran : ils la suivent quand elle grandit.
- Un bloc qui n'a plus lieu d'être s'efface en un dixième de seconde au lieu de disparaître, et une
  carte qui change de hauteur garde son fond en mouvement.
- Au retour vers l'accueil, la carte part tout de suite et freine à l'arrivée ; le bouton du bas répond
  dès la première image, dans les deux sens.
- Modifier une manche depuis l'écran de fin fait aussi bouger le classement.
- « Partie en cours » était presque illisible en sombre : une couleur commune (5,4 pour 1) la corrige,
  sur l'étiquette, le trait qui barre et la barre.

**Les grands moments**

- L'ouverture reste noire en sombre : seuls le logo et le nom voyagent. L'accueil arrive à 0,93 s, pour
  que le titre ne passe pas sur la carte.
- Duel : les deux noms sont dans l'ordre de la table (dans la démonstration, le vainqueur était toujours
  à gauche). La courbe, les repères et la feuille de score, qui trahiraient le résultat, attendent la
  fin. Les places plus basses que l'écran ne l'allongent pas. Un prénom sur deux lignes ne voyage pas.
- Un toucher passe l'ouverture, le duel, l'éponge ou le mélange, sans rien déclencher dessous, même si le
  doigt reste posé. « Revanche » et la flèche de retour font directement ce qu'elles disent.
- Le message « Revanche ! » ne s'affiche plus quand l'éponge passe : il se poserait sur « Manche 1 ». Il
  revient avec « Réduire les animations ».
- Une partie supprimée est essuyée à sa place, sur l'écran d'arrivée ; elle ne se replie pas d'abord
  dans sa carte.

**Les cartes**

- Tournée : vers la droite, la carte résiste toujours ; la précédente revient par la gauche. Repartir en
  sens inverse au moment de lâcher annule le geste. Toucher la carte pendant le mélange découvre la
  première au lieu de la sauter. Le paquet s'amincit à la fin : un bord, puis plus rien.
- Tournée : la carte suivante est tirée d'avance, pour qu'on la voie monter ; elle n'entre dans la partie
  qu'au moment où l'on y passe.
- Pyramide : après « Menteur ! », la feuille reste ouverte avec « Continuer », le temps de lire le verdict
  à voix haute. « Je bois » la referme toute seule en une seconde, et la carte reste de dos : on ne saura
  pas si c'était un bluff. Un double toucher ne gâche pas le suspense.
- Pyramide : « Carte suivante » retourne la carte sur place ; la page ne s'efface plus à chaque fois.

**Le film**

- Les bâtons sont sous le classement : le doigt ne cache pas les places qui bougent. Doigt levé, la manche
  reste affichée ; toucher autre chose ramène au classement final.
- Sept secondes en comptant le retour à zéro et la couronne ; dix pour cinquante manches. Pas de film sous
  trois manches, au-delà de cinquante, ni avec « Réduire les animations ».
- Il existe aussi dans les jeux à boire qui comptent les gorgées, sans couronne.
- Une ligne d'aide, « Glissez sur les bâtons pour remonter le temps. » : un geste invisible ne se devine pas.

**Partout**

- Toutes les feuilles descendent maintenant vraiment à la fermeture (elles disparaissaient d'un coup) et
  glissent d'une hauteur à l'autre. Fermer une feuille termine ce qui bouge encore.
- L'app qui passe en arrière-plan termine tout de suite ce qui bouge.
- « Nouvelle partie » et « Règles et variantes » : chaque ligne sait qui elle est, donc c'est la bonne qui
  s'en va quand on retire un joueur ou une option.
- Si le navigateur refuse une animation, l'écran final est le même, sans rien qui traîne.
- `core/scenes.js` n'a pas de test sans navigateur : rien n'y est calculable sans écran.

**Laissé tel quel**

- Les cartes « L'intrus » avec une règle en cours dépassent un peu sur un écran de 320 × 568 (la carte
  défile) : c'était déjà le cas.
- Pyramide avec le test de mémoire : la dernière image du film s'appelle « Carte 16 » et non « Mémoire »,
  comme la courbe le faisait déjà.
