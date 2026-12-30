# Ardoise

Carnet de scores pour jeux de cartes, sur iPhone, même hors ligne : <https://h9r9zwh7ym-arch.github.io/ARDOISE/>

Skull King, Skyjo, Jass, Président, Menteur, Blackjack, Uno, Poker, Fléchettes, « Autre jeu » (compteur libre), et trois jeux à boire : Purple, Pyramide, Tournée.

## Le code

- Aucune dépendance, rien à compiler. `npm start` pour l'essayer, `npm test` pour vérifier.
- `src/app.js` : les écrans. `src/core/` : ce qui est commun. `src/games/` : un dossier par jeu.
- Nouveau jeu : copier un dossier, puis l'ajouter à `registry.js`, `sw.js` et `index.html`.
- `sons/` : les sons, coupés dans les Réglages (voir `sons/README.md`).
- Tout ce qui arrive sur `main` est mis en ligne.
- Les parties restent sur le téléphone. Les totaux ne sont jamais enregistrés, toujours recalculés.

## Nos règles

- **Joueurs** : une nouvelle partie reprend ceux de la dernière ; « Tous » ouvre le carnet entier, avec une recherche sans accents. Une fiche peut être rangée ou fusionnée avec une autre.
- **Skull King** : un toucher par joueur pour la mise, puis pour les plis ; ce qui se déduit se remplit seul. Une Tigresse jouée en Pirate et capturée par le Skull King vaut +30.
- **Président** : on touche qui a eu chaque rôle, les neutres se déduisent (dès 6 joueurs, ils marquent tous autant). Une seule carte échangée à 2 et 3 joueurs. Avec 36 cartes, le 6 est la plus forte. Répondre au Trou du cul, c'est prendre sa place.
- **Uno, Poker** : l'app note qui gagne, rien d'autre. Au Poker, le classement des mains est à un toucher de l'écran de saisie et du classement.
- **Fléchettes** : 301, 501 ou 701. On touche chaque fléchette (8, 20, T20) : l'app soustrait, passe au suivant et donne la suite pour finir ; une flèche enlève la dernière, même chez le joueur d'avant. Dépasser annule la volée. Le premier à zéro gagne tout de suite. Ou « Qui gagne », pour les autres jeux de cible.
- **Autre jeu** : « Les points » ou « Qui gagne ». Des jeux connus sont déjà réglés (Belote, Tarot, Mölkky…). Une manche se valide quand chacun a son score ; « Les autres à 0 » complète d'un toucher.
- **Tournée** : pas de cartes « bateau ». Gênant, jamais humiliant. Le groupe « Interdit » (Coquin, Sans pudeur, Tabou, Humour noir) et Sous la couette sont cachés : taper « sexe » comme nom de joueur les fait apparaître, ou disparaître. La mémoire des cartes est propre à chaque table et se lit dans l'historique des parties. Politique : des affirmations de tous les bords, le jeu ne prend pas parti.
