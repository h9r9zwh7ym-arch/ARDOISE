# Tournée — règles retenues

Jeux de cartes à boire « façon Picolo / TOZ ». Il n'y a pas de règle officielle : le principe
(un téléphone au milieu de la table, des cartes qui citent les joueurs, plusieurs jeux au choix)
est celui des applications de soirée comme Picolo ou TOZ.

Sources consultées pour le principe et les attentes des joueurs :
- Picolo, fiche App Store : <https://apps.apple.com/FR/app/id1001473964>
- TOZ, fiche App Store : <https://apps.apple.com/FR/app/id1476978964>
- TOZ, liste de ses jeux (Imposteur, Qui pourrait, Oui/Non sans débattre, C'est un 10…) :
  <https://toz-app.com/fr/games>
- « Picolo vs TOZ » (blog de TOZ, donc partial) : <https://toz-app.com/en/blog/drinking-games/picolo-vs-toz>

Sources consultées pour l'inspiration des questions (aucune n'est recopiée) :
- Questions intimes et difficiles en couple (marriage.com) :
  <https://www.marriage.com/fr/advice/relationship/intimate-questions-to-ask-your-partner-for-a-deeper-bond/>,
  <https://www.marriage.com/fr/advice/communication/tough-relationship-questions/>
- Sujets que les couples évitent (jalousie, argent, ex) :
  <https://www.marriage.com/fr/advice/research/difficult-conversations-in-relationships/>
- Parler de ses fantasmes à deux (Slate, RTBF) :
  <https://www.slate.fr/story/266769/sexo-connaitre-confier-fantasmes-partenaire-sexualite-partage-dialogue-couple-tabou-sexe-kink-temoignages>,
  <https://www.rtbf.be/article/sexualite-parlons-de-nos-fantasmes-10909580>
- Action ou vérité, questions gênantes et coquines (75secondes, Topito) :
  <https://www.75secondes.fr/?p=170721>, <https://www.topito.com/top-questions-a-poser-action-verite>
- « Qui est le plus susceptible de… » en couple (mariages.net) :
  <https://www.mariages.net/articles/qui-est-le-plus-susceptible-de--c11687>
- Jeu « Red flag / green flag » (fiche App Store d'un jeu de couple) :
  <https://apps.apple.com/py/app/red-flag-couple-questions/id6751233027>
- Hot seat et Paranoïa (listes en anglais) : <https://www.aol.com/155-fun-spicy-hot-seat-201000153.html>,
  <https://www.aol.com/articles/120-paranoia-questions-friends-spilling-171102483.html>

**Tous les textes des cartes sont originaux** (src/games/tournee/cards.js, packs.js, talk.js,
mini.js et couple.js) : aucun n'est repris d'une autre application ou d'une liste en ligne. Seuls
les principes de jeu, qui appartiennent à tout le monde (« Je n'ai jamais », « Tu préfères »,
« Paranoïa », « Red flag », l'imposteur…), sont communs.

## Ligne éditoriale

- **2.1 : de nouveaux terrains.** Les cartes ajoutées en 2.1 (290) évitent les sujets déjà très
  présents (ex, jalousie, téléphone) et vont vers la famille (l'enfant préféré, les secrets de
  famille), l'argent (salaires, pourboires, héritage), le travail (démission, télétravail, patron),
  les petites hypocrisies du quotidien et la bande elle-même (objets jamais rendus, anecdotes volées).

- **Pas de cartes « bateau »** : rien du genre « quel est ton film préféré ? », « boire de la main
  gauche », « finir ses phrases par capitaine », pierre-feuille-ciseaux, « Thème : les marques de
  voiture » ou « cite trois mots qui riment avec… ». Chaque carte doit faire raconter une histoire,
  débattre, ou révéler quelque chose sur les joueurs.
- **Des questions qui font débat ou du drama**, parfois au bord du malaise (« À qui ici dois-tu
  des excuses ? », « Qui ici supportes-tu seulement parce qu'il fait partie du groupe ? ») : c'est
  là que naissent les discussions les plus intéressantes.
- **Gênant, jamais humiliant** : pas de remarques sur le physique, la santé, l'origine ou la
  religion ; on parle de comportements, de choix, d'opinions et de relations.
- **Coquin et Sous la couette** sont francs (fantasmes, expériences, envies), sans description
  explicite.

## Jeux

| Groupe | Jeu | Cartes | Principe |
|---|---|---|---|
| Classiques | Soirée | 213 | Défis, votes, duels, mini-jeux (procès, sondage, tribunal des ex…), règles qui durent quelques cartes |
| | Je n'ai jamais | 128 | Ceux qui l'ont fait boivent |
| | Qui pourrait… | 101 | « Qui de nous… ? » : vote à trois, les plus désignés boivent (le « Qui pourrait » de TOZ) |
| | Action ou vérité | 87 | Le joueur cité choisit ; refuser les deux = boire double |
| | 7 secondes | 68 | Trois réponses avant la fin du chrono (sur la carte) |
| | L'intrus | 77 | Mots secrets (doigt maintenu sur son prénom), un joueur a un mot voisin sans le savoir ; indices puis vote. Dès 3 joueurs |
| Pour débattre | Débat | 94 | Pour ou contre ; la minorité a 30 s (chrono) pour convaincre quelqu'un, sinon elle boit |
| | Tu préfères | 86 | Deux options, 1 ou 2 doigts ; la minorité boit et se justifie |
| | Red flag | 86 | Rédhibitoire ou pas ? Pouce en bas ou en haut ; la minorité boit et se défend |
| | C'est un 10, mais… | 71 | Note avec les doigts ; les notes extrêmes s'expliquent, la moins convaincante boit |
| Drama | Sans filtre | 87 | Question directe à un joueur ; réponse franche ou double gorgée |
| | Oui ou non | 84 | Réponse sèche, sans se justifier ; qui veut l'histoire boit, et le joueur raconte |
| | Paranoïa | 72 | Question lue en secret (doigt maintenu sur la carte), réponse à voix haute par un prénom. Dès 3 joueurs |
| | Balance | 69 | Un joueur révèle quelque chose sur un autre, qui peut boire double pour l'arrêter |
| | Podium | 67 | Un joueur classe trois amis sur un critère ; la 1re place boit double. Dès 4 joueurs |
| Hot | Coquin | 178 | Séduction, sexe et confidences |
| Couple | Nous deux | 80 | Question intime au joueur cité, puis son ou sa partenaire répond à la même. À deux |
| | Qui de nous deux ? | 69 | Chacun pointe l'un des deux ; désaccord = les deux boivent et plaident. À deux |
| | Sous la couette | 78 | Questions, défis et dilemmes coquins pour deux. À deux |

1795 cartes en 19 jeux. Par défaut : Soirée + Débat. Les jeux choisis se mélangent **à parts
égales** quelle que soit leur taille (tirage « par sacs » : dans chaque série, chaque jeu donne une
carte, dans un ordre au hasard).

Picolo et TOZ vendent une partie de leurs jeux en option payante ; ici tout est gratuit.

## Ce qu'Ardoise fait mieux

| Reproche fait aux autres apps | Dans Ardoise |
|---|---|
| Contenu payant, peu de cartes gratuites | Tout est gratuit : 1795 cartes en 19 jeux |
| Cartes répétitives, consignes « bateau » | Ligne éditoriale ci-dessus ; cartes qui font raconter, débattre et rougir |
| Cartes qui reviennent d'une soirée à l'autre | Les cartes déjà vues repassent en dernier (mémorisées sur l'appareil) |
| Toujours les mêmes joueurs cités | Tirage équitable : les joueurs les moins cités passent en priorité |
| Règles « virus » dont on oublie la fin | L'app annonce la fin de chaque règle, et rappelle les règles en cours |
| Il faut un chrono à côté | Chrono intégré aux cartes qui en ont besoin (7 secondes, Débat) |
| Paranoïa, imposteur : il faut se passer le téléphone en cachant l'écran | La question ou le mot ne s'affiche que tant que le doigt appuie |
| Pas de jeu pour les couples | Trois jeux à deux, dont des questions intimes qui ouvrent une vraie discussion |
| Pas de réglage de l'intensité | Gorgées légères, normales ou corsées ; jeux et types de cartes au choix |
| Partie qui s'éternise | Durée au choix : courte (30 cartes), moyenne (60) ou longue (100) |
| Impossible de revenir en arrière | Bouton « carte précédente », ou glisser la carte vers la droite |

## Choix faits par l'app

1. Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps.
2. Deux cartes du même type ne se suivent pas (sauf quand les jeux choisis ne contiennent qu'un
   type, par exemple « Je n'ai jamais » avec la partie « Je n'ai jamais » de « Coquin »).
3. Nombre de joueurs : les cartes qui citent 3 joueurs n'apparaissent qu'à partir de 3 joueurs ;
   Paranoïa et L'intrus dès 3, Podium dès 4 ; les jeux Couple se jouent à deux seulement (leurs
   cartes s'adressent à « l'autre »). Sous la liste des jeux, l'app signale un jeu choisi qui ne
   convient pas au nombre de joueurs, et « Commencer » reste bloqué si aucun ne convient (« 2 joueurs au maximum » avec les seuls jeux Couple).
4. Pas de carte « cul sec ».
5. « Coquin » et « Sous la couette » ne sont jamais cochés par défaut.
6. Hors « Soirée », les cartes ne stockent que l'essentiel ; l'app ajoute la consigne
   (« Ceux qui l'ont déjà fait boivent… », « Réponds franchement, ou bois… »), le chrono, la
   question secrète et les mots secrets.
7. Débat, Red flag, Tu préfères : en cas d'égalité, il n'y a pas de minorité, personne ne boit… et
   on continue de débattre si on veut.
8. L'intrus : le mot commun et l'intrus sont tirés au hasard à chaque carte ; l'intrus ne sait pas
   qu'il l'est (comme dans les jeux d'imposteur où l'intrus a un mot voisin).
9. Les parties commencées avant cette version continuent avec leurs jeux ; les cartes retirées
   sont simplement sautées.
10. Gestes : toucher la carte ou la glisser vers la gauche passe à la suivante ; la glisser vers la
    droite revient à la précédente.
11. Durée : Court = 30 cartes (une vingtaine de minutes), Moyen = 60 (environ trois quarts d'heure,
    par défaut), Long = 100 (plus d'une heure) ; on peut toujours arrêter avant, depuis le menu ⋯.
    Les parties lancées avant 2.1 en « 40 cartes », « 80 cartes » ou « Sans fin » gardent leur durée.
12. Écran de lancement : les jeux sont rangés dans leurs groupes, repliés ; l'en-tête d'un groupe dit
    quels jeux y sont cochés, et les jeux qui ne se jouent pas au nombre de joueurs actuel sont estompés.

## Points à confirmer

- « Action ou vérité » : refuser les deux coûte le **double** de gorgées (choix d'Ardoise ; les
  applis du genre varient).
