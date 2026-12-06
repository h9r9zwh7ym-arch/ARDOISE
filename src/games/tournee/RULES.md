# Tournée — règles retenues

Jeux de cartes à boire « façon Picolo / TOZ ». Il n'y a pas de règle officielle : le principe
(un téléphone au milieu de la table, des cartes qui citent les joueurs, plusieurs jeux au choix)
est celui des applications de soirée comme Picolo ou TOZ.

Sources consultées pour le principe et les attentes des joueurs :
- Picolo, fiche App Store : <https://apps.apple.com/FR/app/id1001473964>
- TOZ, fiche App Store : <https://apps.apple.com/FR/app/id1476978964>
- TOZ, liste de ses jeux : <https://toz-app.com/fr/games>
- « Picolo vs TOZ » (blog de TOZ, donc partial) : <https://toz-app.com/en/blog/drinking-games/picolo-vs-toz>

**Tous les textes des cartes sont originaux** (src/games/tournee/cards.js, packs.js et
talk.js) : aucun n'est repris d'une autre application. Seuls les principes de jeu, qui
appartiennent à tout le monde (« Je n'ai jamais », « Tu préfères », « Paranoïa »…), sont
communs.

## Ligne éditoriale

- **Pas de cartes « bateau »** : rien du genre « boire de la main gauche », « finir ses phrases
  par capitaine », pierre-feuille-ciseaux, « Thème : les marques de voiture » ou « ceux qui
  portent du noir boivent ». Chaque carte doit faire raconter une histoire, débattre, ou
  révéler quelque chose sur les joueurs.
- **Des questions qui font parler**, parfois au bord du malaise (« À qui ici dois-tu des
  excuses ? », « Pour assez d'argent, tout le monde trahirait un ami. ») : c'est là que naissent
  les discussions les plus intéressantes.
- **Gênant, jamais humiliant** : pas de remarques sur le physique, la santé, l'origine ou la
  religion ; on parle de comportements, de choix, d'opinions et de relations. On peut toujours
  boire au lieu de répondre.

## Jeux

| Groupe | Jeu | Cartes | Principe |
|---|---|---|---|
| Classiques | Soirée | 146 | Défis, votes, duels, mini-jeux (procès, sondage…), règles qui durent quelques cartes |
| | Je n'ai jamais | 90 | Ceux qui l'ont fait boivent |
| | Qui de nous ? | 70 | Vote à trois, les plus désignés boivent |
| | Action ou vérité | 60 | Le joueur cité choisit ; refuser les deux = boire double |
| | 7 secondes | 40 | Trois réponses avant la fin du chrono (sur la carte) |
| Pour débattre | Débat | 50 | Pour ou contre ; la minorité a 30 s (chrono) pour convaincre quelqu'un, sinon elle boit |
| | Sans filtre | 50 | Question directe à un joueur ; réponse franche ou double gorgée |
| | Tu préfères | 50 | Deux options, 1 ou 2 doigts ; la minorité boit et se justifie |
| | C'est un 10, mais… | 40 | Note avec les doigts ; les notes extrêmes s'expliquent, la moins convaincante boit |
| | Paranoïa | 40 | Question lue en secret (doigt maintenu sur la carte), réponse à voix haute par un prénom |
| 18+ | Coquin | 104 | Séduction, sexe et confidences, suggestif mais jamais explicite |

Par défaut : Soirée + Débat. Les jeux choisis se mélangent **à parts égales** quelle que soit
leur taille (tirage « par sacs » : dans chaque série, chaque jeu donne une carte, dans un ordre
au hasard).

Picolo et TOZ vendent une partie de leurs jeux en option payante ; ici tout est gratuit.

## Ce qu'Ardoise fait mieux

| Reproche fait aux autres apps | Dans Ardoise |
|---|---|
| Contenu payant, peu de cartes gratuites | Tout est gratuit : 740 cartes en 11 jeux |
| Cartes répétitives, consignes « bateau » | Ligne éditoriale ci-dessus ; cartes qui font raconter et débattre |
| Cartes qui reviennent d'une soirée à l'autre | Les cartes déjà vues repassent en dernier (mémorisées sur l'appareil) |
| Toujours les mêmes joueurs cités | Tirage équitable : les joueurs les moins cités passent en priorité |
| Règles « virus » dont on oublie la fin | L'app annonce la fin de chaque règle, et rappelle les règles en cours |
| Il faut un chrono à côté | Chrono intégré aux cartes qui en ont besoin (7 secondes, Débat) |
| Paranoïa : il faut se passer le téléphone en cachant l'écran | La question ne s'affiche que tant que le doigt appuie |
| Pas de réglage de l'intensité | Gorgées légères, normales ou corsées ; jeux et types de cartes au choix |
| Impossible de revenir en arrière | Bouton « carte précédente » |

## Choix faits par l'app

1. Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps.
2. Deux cartes du même type ne se suivent pas (sauf quand les jeux choisis ne contiennent qu'un
   type, par exemple « Je n'ai jamais » avec la partie « Je n'ai jamais » de « Coquin »).
3. Les cartes qui citent 3 joueurs n'apparaissent qu'à partir de 3 joueurs ; Paranoïa aussi
   (répondre par un prénom n'a pas de sens à deux).
4. Pas de carte « cul sec ».
5. « Coquin » n'est jamais coché par défaut. Ses cartes restent suggestives, jamais
   explicites ; on peut toujours boire au lieu de répondre ou d'agir, et toute action à deux
   précise « si {B} est d'accord ». Le rappel du consentement s'affiche dès que le jeu est
   coché, et dans les règles.
6. Hors « Soirée », les cartes ne stockent que l'essentiel ; l'app ajoute la consigne
   (« Ceux qui l'ont déjà fait boivent… », « Réponds franchement, ou bois… »), le chrono et la
   question secrète.
7. Débat : en cas d'égalité, il n'y a pas de minorité, personne ne boit… et on continue de
   débattre si on veut.
8. Les parties commencées avant cette version continuent avec leurs jeux ; les cartes retirées
   sont simplement sautées.

## Points à confirmer

- « Action ou vérité » : refuser les deux coûte le **double** de gorgées (choix d'Ardoise ; les
  applis du genre varient).
