# Autre jeu (compteur libre) — comportement retenu

Ce n'est pas un jeu : c'est un compteur pour tous les jeux absents d'Ardoise. Il n'y a donc pas
de règle officielle à vérifier ; ce fichier décrit les choix faits par l'app.

## Réglages

| Réglage | Choix | Défaut |
|---|---|---|
| Nom du jeu | Texte libre, 20 caractères | vide (« Autre jeu ») |
| Qui gagne | Le plus de points / le moins de points | le plus |
| Fin | Libre / score cible / nombre de manches | libre |
| Score cible | Préréglages 50, 100, 500, 1000, ou saisie | 100 |
| Nombre de manches | Préréglages 3, 5, 10, 20, ou saisie (99 au plus) | 10 |
| Manches à somme nulle | Variante | non |

## Choix faits par l'app

1. **Score cible** : la partie s'arrête à la fin de la manche où au moins un joueur atteint ou
   dépasse le score, quel que soit le sens du classement. Avec « le moins de points gagne »,
   c'est la règle de 6 qui prend ou de Skyjo : on s'arrête quand quelqu'un atteint le score, et le
   plus petit total gagne.
2. **Égalité** : les joueurs ex æquo partagent la victoire (pas de départage).
3. **Case vide = 0**. Il faut au moins un score saisi pour valider une manche (on peut taper 0).
4. **Somme nulle** : une manche n'est validée que si son total fait 0. Le bouton « Compléter »
   donne au joueur sélectionné l'opposé de la somme des autres.
5. **Terminer** : on peut toujours arrêter la partie avant la fin prévue ; le classement du
   moment devient le résultat. Une partie terminée reste terminée si l'on corrige une manche.
6. **Jeux enregistrés** : un jeu nommé est gardé (12 au plus) avec ses réglages et apparaît dans
   « Nouvelle partie », trié avec les autres jeux par date d'utilisation. Les statistiques et
   l'historique séparent les jeux par leur nom (sans tenir compte des majuscules).

## Pavé calculateur

- Chiffres, « + », « − » : la saisie est un calcul (« 10+10+5 » = 25).
- Une case qu'on vient de choisir est remplacée par le premier chiffre tapé, et prolongée par
  un opérateur (« 25 » puis « + 5 » = 30).
- « − » au début : nombre négatif. « ± » change le signe du résultat.
- 6 chiffres au plus par nombre.
