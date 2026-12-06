# Tournée — règles retenues

Jeu de cartes défis « façon Picolo ». Il n'y a pas de règle officielle : le principe (un
téléphone au milieu de la table, des cartes qui citent les joueurs, des règles qui durent
quelques cartes) est celui des applications de soirée comme Picolo ou TOZ.

Sources consultées pour le principe et les attentes des joueurs :
- Picolo, fiche App Store : <https://apps.apple.com/FR/app/id1001473964>
- TOZ, fiche App Store : <https://apps.apple.com/FR/app/id1476978964>
- « Picolo vs TOZ » (blog de TOZ, donc partial) : <https://toz-app.com/en/blog/drinking-games/picolo-vs-toz>

**Tous les textes des cartes sont originaux** (src/games/tournee/cards.js) : aucun n'est repris
d'une autre application.

## Ce qu'Ardoise fait mieux

| Reproche fait aux autres apps | Dans Ardoise |
|---|---|
| Contenu payant, peu de cartes gratuites | Tout est gratuit : 180 cartes environ |
| Cartes qui reviennent d'une soirée à l'autre | Les cartes déjà vues repassent en dernier (mémorisées sur l'appareil) |
| Toujours les mêmes joueurs cités | Tirage équitable : les joueurs les moins cités passent en priorité |
| Règles « virus » dont on oublie la fin | L'app annonce la fin de chaque règle, et rappelle les règles en cours |
| Pas de réglage de l'intensité | Gorgées légères, normales ou corsées ; types de cartes au choix |
| Impossible de revenir en arrière | Bouton « carte précédente » |

## Choix faits par l'app

1. Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps.
2. Deux cartes du même type ne se suivent pas.
3. Les cartes qui citent 3 joueurs n'apparaissent qu'à partir de 3 joueurs.
4. Pas de carte « cul sec » ni de contenu sexuel : le jeu reste convivial.
