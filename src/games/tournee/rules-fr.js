/* Règles affichées dans l'app — Tournée (jeux de cartes à boire, textes originaux d'Ardoise). */
/** `hot` : les jeux cachés sont débloqués, les règles en parlent. */
export const rulesHtml = hot => `
<div class="rule-h">Le principe</div>
<div class="rule-p">On pose le téléphone au milieu de la table. Une carte s'affiche : quelqu'un la lit à voix haute, tout le monde suit la consigne, puis on touche la carte (ou on la fait glisser vers la gauche) pour passer à la suivante. Glisser vers la droite revient à la carte d'avant.</div>

<div class="rule-h">Les jeux</div>
<div class="rule-p">Choisissez-en un ou plusieurs avant de commencer : leurs cartes se mélangent à parts égales.</div>
<div class="rule-p"><b>Classiques</b><br>
<b>Soirée</b> : défis, votes, duels, mini-jeux et règles qui durent quelques cartes.<br>
<b>Je n'ai jamais</b> : ceux qui l'ont déjà fait boivent… et racontent.<br>
<b>Qui pourrait…</b> : « Qui de nous… ? » À trois, chacun pointe quelqu'un ; les plus désignés boivent.<br>
<b>Action ou vérité</b> : le joueur cité choisit ; s'il refuse les deux, il boit double.<br>
<b>7 secondes</b> : trois réponses avant la fin du chrono, sinon on boit.<br>
<b>L'intrus</b> (dès 3 joueurs) : chacun maintient le doigt sur son prénom pour lire son mot en secret. Tout le monde a le même mot, sauf un joueur, qui a un mot voisin… sans le savoir. Chacun décrit son mot en un seul mot, puis on vote. L'intrus démasqué boit double ; s'il s'en sort, tous les autres boivent.</div>
<div class="rule-p"><b>Pour débattre</b><br>
<b>Débat</b> : pour ou contre ? À trois, pouce en haut ou en bas. Le camp le moins nombreux a 30 secondes (chrono sur la carte) pour faire changer d'avis quelqu'un d'en face ; sinon il boit. À égalité, personne ne boit.<br>
<b>Sujets qui fâchent</b> : politique, justice, religion, argent. Avec <b>le curseur</b> (dès 3 joueurs), chacun montre de 0 à 10 à quel point il est d'accord ; les deux plus éloignés s'affrontent. <b>À contre-camp</b>, chacun défend le contraire de ce qu'il pense.<br>
<b>Et si… ?</b> : on répond par oui ou par non, on en parle, puis on dévoile la suite. Ceux qui changent d'avis boivent et s'expliquent.<br>
<b>Tu préfères</b> : un dilemme, deux options. À trois, chacun montre 1 ou 2 doigts ; la minorité boit et se justifie.<br>
<b>Red flag</b> : un comportement en couple ou en amitié. Rédhibitoire (pouce en bas) ou ça passe (pouce en haut) ? La minorité boit et se défend.<br>
<b>C'est un 10, mais…</b> : la personne parfaite, à un détail près. Chacun la note avec ses doigts ; la note la plus basse et la plus haute s'expliquent, la moins convaincante boit.</div>
<div class="rule-p"><b>Drama</b><br>
<b>Sans filtre</b> : une question directe au joueur cité, sur lui ou sur la table. Il répond franchement, ou boit double.<br>
<b>Oui ou non</b> : le joueur cité répond par oui ou par non, sans se justifier. Quelqu'un veut l'histoire ? Il boit, et le joueur doit tout raconter.<br>
<b>Paranoïa</b> (dès 3 joueurs) : le joueur cité prend le téléphone et maintient le doigt sur la carte pour lire la question en secret. Il répond à voix haute par un prénom. La personne désignée peut boire pour connaître la question.<br>
<b>Balance</b> : un joueur doit révéler quelque chose sur un autre. La cible peut boire double pour le faire taire ; s'il n'a rien à balancer, c'est lui qui boit.<br>
<b>Podium</b> (dès 4 joueurs) : le joueur cité classe trois amis sur un critère, sans se justifier. La première place boit double, les deux autres boivent. Sur les podiums flatteurs, ils distribuent.</div>${hot ? `
<div class="rule-p"><b>Interdit</b><br>
<b>Coquin</b> : séduction, sexe et confidences.<br>
<b>Sans pudeur</b> : le sexe avec les mots crus.<br>
<b>Tabou</b> : trahison, argent, mort. Toutes les façons de jouer, sur ce dont on ne parle jamais.<br>
<b>Humour noir</b> : surtout des phrases à finir (dès 3 joueurs). Chacun en invente la fin, sauf le joueur cité, qui juge : la meilleure distribue double, la plus sage boit.</div>` : ''}
<div class="rule-p"><b>Couple</b> (à deux)<br>
<b>Nous deux</b> : une question intime au joueur cité, puis son ou sa partenaire répond à la même. Celui ou celle qui esquive boit double.<br>
<b>Qui de nous deux ?</b> : à trois, chacun pointe l'un des deux. Même réponse : la personne désignée boit. Pas d'accord : vous buvez tous les deux, et chacun plaide sa cause.${hot ? `<br>
<b>Sous la couette</b> : envies, fantasmes, défis et dilemmes coquins, à deux.` : ''}</div>

<div class="rule-h">Les cartes de Soirée</div>
<div class="rule-p"><b>Tout le monde</b> : ceux qui sont concernés boivent.<br>
<b>Vote</b> : au signal, chacun pointe quelqu'un ; les plus désignés boivent.<br>
<b>Duel</b> : deux joueurs s'affrontent, la table tranche, le perdant boit.<br>
<b>Défi</b> : on relève le gage, ou on boit.<br>
<b>Cadeau</b> : on distribue des gorgées, souvent en disant pourquoi.<br>
<b>Mini-jeu</b> : toute la table joue (procès, sondage, deux vérités et un mensonge…).<br>
<b>Règle</b> : elle reste active quelques cartes ; l'app annonce sa fin. Le lien « règles en cours » les rappelle.</div>

<div class="rule-h">Ce que l'app fait pour vous</div>
<div class="rule-p">Elle cite chaque joueur à tour de rôle, sans favori. Elle se souvient de ce que chaque table a déjà eu : une carte connue d'au moins deux d'entre vous passe après les nouvelles, et avec d'autres amis, elle revient. Supprimer une tournée de l'historique fait oublier ses cartes. De temps en temps, elle ramène un <b>souvenir</b> d'une soirée d'il y a plus d'une semaine : qui se rappelle la réponse, qui a changé d'avis ? Elle chronomètre quand il le faut, cache les questions et les mots secrets. Et on peut revenir sur la carte précédente si quelqu'un n'a pas suivi.</div>

<div class="rule-h">Réglages</div>
<div class="rule-p">Gorgées légères, normales ou corsées ; une tournée courte (30 cartes, une vingtaine de minutes), moyenne (60 cartes) ou longue (100 cartes), qu'on peut toujours arrêter avant depuis le menu ⋯ ; et on peut retirer les défis et duels, les règles, ou les souvenirs.</div>
`;
