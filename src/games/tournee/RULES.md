# Tournée — règles retenues

Jeu de cartes défis « façon Picolo ». Il n'y a pas de règle officielle : le principe (un
téléphone au milieu de la table, des cartes qui citent les joueurs, des règles qui durent
quelques cartes) est celui des applications de soirée comme Picolo ou TOZ.

Sources consultées pour le principe et les attentes des joueurs :
- Picolo, fiche App Store : <https://apps.apple.com/FR/app/id1001473964>
- TOZ, fiche App Store : <https://apps.apple.com/FR/app/id1476978964>
- « Picolo vs TOZ » (blog de TOZ, donc partial) : <https://toz-app.com/en/blog/drinking-games/picolo-vs-toz>

**Tous les textes des cartes sont originaux** (src/games/tournee/cards.js et packs.js) : aucun
n'est repris d'une autre application.

## Catégories

| Catégorie | Cartes | Contenu |
|---|---|---|
| Soirée | 214 | Un peu de tout : défis, votes, duels, règles, mini-jeux (catégorie par défaut) |
| Je n'ai jamais | 90 | « Je n'ai jamais… » : ceux qui l'ont fait boivent |
| Qui de nous ? | 70 | « Qui de nous… ? » : vote à trois, les plus désignés boivent |
| Action ou vérité | 60 | Le joueur cité choisit ; refuser les deux = boire double |
| Coquin (18+) | 104 | Séduction, sexe et confidences, suggestif mais jamais explicite |

Picolo et TOZ vendent leurs catégories « hot » en option payante ; ici tout est gratuit.
Les catégories choisies se mélangent **à parts égales** quelle que soit leur taille (tirage
« par sacs » : dans chaque série, chaque catégorie donne une carte, dans un ordre au hasard).

## Ce qu'Ardoise fait mieux

| Reproche fait aux autres apps | Dans Ardoise |
|---|---|
| Contenu payant, peu de cartes gratuites | Tout est gratuit : 538 cartes en 5 catégories |
| Cartes qui reviennent d'une soirée à l'autre | Les cartes déjà vues repassent en dernier (mémorisées sur l'appareil) |
| Toujours les mêmes joueurs cités | Tirage équitable : les joueurs les moins cités passent en priorité |
| Règles « virus » dont on oublie la fin | L'app annonce la fin de chaque règle, et rappelle les règles en cours |
| Pas de réglage de l'intensité | Gorgées légères, normales ou corsées ; catégories et types de cartes au choix |
| Impossible de revenir en arrière | Bouton « carte précédente » |

## Choix faits par l'app

1. Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps.
2. Deux cartes du même type ne se suivent pas (sauf quand les catégories choisies ne
   contiennent qu'un type, par exemple « Je n'ai jamais » avec la partie « Je n'ai jamais » de
   « Coquin »).
3. Les cartes qui citent 3 joueurs n'apparaissent qu'à partir de 3 joueurs.
4. Pas de carte « cul sec ».
5. « Coquin » n'est jamais coché par défaut. Ses cartes restent suggestives, jamais
   explicites ; on peut toujours boire au lieu de répondre ou d'agir, et toute action à deux
   précise « si {B} est d'accord ». Le rappel du consentement s'affiche dès que la catégorie
   est cochée, et dans les règles.
6. Les catégories « Je n'ai jamais », « Qui de nous ? » et « Action ou vérité » ne stockent que
   l'essentiel de chaque carte ; l'app ajoute la consigne (« Ceux qui l'ont déjà fait boivent… »).
7. Les parties commencées avant les catégories continuent avec « Soirée ».

## Points à confirmer

- « Action ou vérité » : refuser les deux coûte le **double** de gorgées (choix d'Ardoise ; les
  applis du genre varient).
