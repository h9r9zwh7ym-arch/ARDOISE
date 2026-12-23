# Comparer deux joueurs — design court

Validé le 23 décembre 2026 (« Faire les deux »).

## Intention

Depuis la fiche d'un joueur, une petite option pour le comparer à un autre. Le but : trancher entre
deux potes, savoir qui bat l'autre. La fiche actuelle (parties, victoires, taux, places, par jeu) ne
le dit pas.

## Objectifs

- **Face-à-face** : sur les parties terminées jouées ensemble, combien de fois chacun a fini devant
  l'autre. Les ex æquo comptent comme des égalités. Au Jass par équipes, deux coéquipiers ne
  s'affrontent pas : ces parties sont comptées à part (« en équipe »).
- **Côte à côte** : pour chacun, ses victoires quand ils jouent ensemble, puis ses parties,
  victoires et taux de victoire sur toutes ses parties. Le meilleur chiffre de chaque ligne en gras.
- **Par jeu, ensemble** : le score du face-à-face pour chaque jeu, du plus joué au moins joué.
- **Dernières parties ensemble** : les plus récentes, comme dans l'historique.
- Fonctionne tout de suite sur tout l'historique : rien n'est stocké, tout se recalcule.

## Non-objectifs

- Pas de nouvel onglet, pas de nouvelle couleur, pas de changement de design.
- Pas de comparaison à plus de deux joueurs (le championnat couvre le groupe).

## Anti-objectifs

- Un écran chargé ou criard.
- Des chiffres faux avec les égalités, les équipes ou les parties abîmées.

## Contraintes

- Les jeux à boire et la Tournée ne comptent pas (pas de gagnant), comme dans les statistiques.
- iPhone SE (320 px) à iPhone 13, thème clair et sombre, hors ligne.

## Approches envisagées

1. Côte à côte seul : simple, mais ne dit pas qui bat qui.
2. Face-à-face seul : tranche, mais perd la vue d'ensemble de chacun.
3. **Les deux sur le même écran, face-à-face en haut** : choisi.

## Ce qu'on voit

- Dans la fiche d'un joueur, sous « Voir ses parties » : une ligne « Comparer avec… ».
- On choisit l'autre joueur dans une liste : ceux avec qui il a le plus joué en premier, avec le
  nombre de parties ensemble. Avec un seul autre joueur, on va directement à l'écran.
- L'écran « Ana – Bob » :

```
        Ana   12 – 8   Bob
 fois devant l'autre · 20 parties ensemble

                    Ana     Bob
Victoires ensemble    7       5
Parties (toutes)     45      38
Victoires (toutes)   18      11
Taux de victoire    40 %    29 %

Par jeu, ensemble
Skull King    5 – 3
Skyjo         4 – 4
Jass          3 – 1 · 2 en équipe

Dernières parties ensemble
…
```

- Toucher le nom du deuxième joueur permet d'en choisir un autre.

## Laissé au constructeur

- Écran plein (comme le championnat) plutôt qu'une feuille par-dessus la fiche.
- Calcul pur et testé, à part de l'affichage ; textes et cas vides (aucune partie ensemble).
