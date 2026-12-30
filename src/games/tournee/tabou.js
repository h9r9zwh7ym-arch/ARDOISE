/* Jeu « Tabou » de « Tournée » — textes originaux écrits pour Ardoise.
   Ce dont on ne parle pas à table : sexe, argent, mort, infidélité, famille, opinions inavouables.
   Mêmes types et mêmes consignes que les autres jeux (logic.js, RULE). Caché tant qu'il n'est pas débloqué.
   Franc, jamais humiliant : aucun groupe visé, pas de remarque sur le physique, et on peut toujours boire pour passer. */
const T = (id, t, x, more) => ({ id, p: 'tabou', t, x, ...(more || {}) });
const TP = (id, a, b, q) => ({ id, p: 'tabou', t: 'prefer', a, b, ...(q ? { q } : {}) });
const TV = (id, v, a) => ({ id, p: 'tabou', t: 'tod', v, a });

export const TABOU = [
  /* ─── Sans filtre ─── */
  T('tb01', 'filtre', '{A}, la mort de qui te soulagerait plus qu’elle ne te rendrait triste ? Le prénom n’est pas obligatoire.'),
  T('tb02', 'filtre', '{A}, avec qui ici coucherais-tu si personne ne devait jamais le savoir ?'),
  T('tb03', 'filtre', '{A}, quel est le vrai motif de ta dernière infidélité, réelle ou imaginée ?'),
  T('tb04', 'filtre', '{A}, combien gagnes-tu, au centime près ?'),
  T('tb05', 'filtre', '{A}, quelle opinion te ferait perdre au moins un ami à cette table ? Dis-la.'),
  T('tb06', 'filtre', '{A}, lequel de tes parents aimes-tu le moins, et pourquoi ?'),
  T('tb07', 'filtre', '{A}, quel est le pire acte que tu aies commis en sachant très bien que c’était mal ?'),
  T('tb08', 'filtre', '{A}, qui ici a fait, selon toi, le mauvais choix de partenaire ?'),
  T('tb09', 'filtre', '{A}, qu’as-tu regardé sur internet que tu ne montrerais à personne ici ?'),
  T('tb10', 'filtre', '{A}, quel secret emporterais-tu dans la tombe, si ce jeu n’existait pas ?'),
  T('tb11', 'filtre', '{A}, pour combien coucherais-tu avec quelqu’un qui ne te plaît pas du tout ? Donne un vrai chiffre.'),
  T('tb12', 'filtre', '{A}, qui ici a déjà traversé tes pensées à un moment où il ou elle n’avait rien à y faire ?'),
  T('tb13', 'filtre', '{A}, qu’est-ce que tu n’as jamais dit à ton ou ta partenaire, parce que ce serait la fin ?'),
  T('tb14', 'filtre', '{A}, à quel moment de ta vie as-tu été une mauvaise personne ?'),

  /* ─── Débat ─── */
  T('tb15', 'debat', 'Payer pour du sexe, entre adultes consentants, ne regarde personne d’autre.'),
  T('tb16', 'debat', 'Tromper sans jamais se faire prendre, ça ne fait de mal à personne.'),
  T('tb17', 'debat', 'On devrait pouvoir se moquer de toutes les religions.'),
  T('tb18', 'debat', 'On a le droit de coucher avec l’ex de son meilleur ami.'),
  T('tb19', 'debat', 'Regarder du porno en couple sans le dire à l’autre, c’est mentir.'),
  T('tb20', 'debat', 'Un couple qui ne fait plus l’amour, c’est une colocation.'),
  T('tb21', 'debat', 'Rester avec quelqu’un pour son argent, c’est un choix comme un autre.'),
  T('tb22', 'debat', 'On ne pleure pas toujours les morts : parfois, on pleure sur soi.'),
  T('tb23', 'debat', 'Vendre des photos de soi sur internet, c’est un métier comme un autre.'),
  T('tb24', 'debat', 'Si la fidélité était facile, personne n’en ferait une promesse.'),
  T('tb25', 'debat', 'Coucher le premier soir ne dit rien du sérieux d’une relation.'),
  T('tb26', 'debat', 'Coucher avec un ami finit toujours par gâcher l’amitié.'),
  T('tb27', 'debat', 'Certaines personnes ne méritent pas d’être pardonnées, même sur leur lit de mort.'),

  /* ─── Je n'ai jamais ─── */
  T('tb28', 'never', 'Je n’ai jamais couché avec quelqu’un qui était en couple, en le sachant.'),
  T('tb29', 'never', 'Je n’ai jamais été soulagé ou soulagée par la mort de quelqu’un.', { r: 'Ceux à qui c’est arrivé boivent {S}. Aucune question.' }),
  T('tb30', 'never', 'Je n’ai jamais fouillé la vie de quelqu’un pour pouvoir m’en servir contre lui ou contre elle.'),
  T('tb31', 'never', 'Je n’ai jamais accusé quelqu’un d’infidélité alors que c’était moi qui trompais.'),
  T('tb32', 'never', 'Je n’ai jamais fait l’amour avec quelqu’un par pitié ou par ennui.'),
  T('tb33', 'never', 'Je n’ai jamais eu peur d’avoir attrapé quelque chose, après une nuit.'),
  T('tb34', 'never', 'Je n’ai jamais pensé à quelqu’un de cette table sous la couette.', { r: 'Ceux à qui c’est arrivé boivent {S}. La table a le droit d’enquêter.' }),
  T('tb35', 'never', 'Je n’ai jamais pris quelque chose de plus fort que de l’alcool.'),
  T('tb36', 'never', 'Je n’ai jamais couché avec quelqu’un en regrettant avant même la fin.'),
  T('tb37', 'never', 'Je n’ai jamais donné envie à quelqu’un de quitter son couple.'),
  T('tb38', 'never', 'Je n’ai jamais espéré qu’un membre de ma famille ne vienne pas à Noël. Ou plus jamais.'),

  /* ─── Qui pourrait… ─── */
  T('tb39', 'most', 'a déjà trompé sans jamais l’avouer à cette table'),
  T('tb40', 'most', 'paierait pour du sexe, si c’était garanti secret'),
  T('tb41', 'most', 'vendrait des photos de soi sur internet, et gagnerait bien sa vie'),
  T('tb42', 'most', 'coucherait pour une promotion'),
  T('tb43', 'most', 'épouserait quelqu’un de très vieux et de très riche'),
  T('tb44', 'most', 'a l’historique de navigation le plus indéfendable'),
  T('tb45', 'most', 'coucherait avec le ou la partenaire d’un ami, une fois l’occasion trouvée'),
  T('tb46', 'most', 'cache une opinion qui jetterait un froid'),
  T('tb47', 'most', 'se disputerait un héritage jusqu’au tribunal'),
  T('tb48', 'most', 'pourrait mener deux couples à la fois pendant des années'),

  /* ─── Oui ou non ─── */
  T('tb49', 'ouinon', 'As-tu déjà imaginé une nuit avec quelqu’un ici ?'),
  T('tb50', 'ouinon', 'Pourrais-tu tromper, avec la garantie absolue du secret ?'),
  T('tb51', 'ouinon', 'Es-tu en couple, ou l’as-tu été, avec quelqu’un que tu n’aimais plus ?'),
  T('tb52', 'ouinon', 'As-tu déjà fait un test de dépistage en ayant vraiment peur du résultat ?'),
  T('tb53', 'ouinon', 'Y a-t-il une personne dont tu n’irais pas à l’enterrement, alors qu’on t’y attendrait ?'),
  T('tb54', 'ouinon', 'Accepterais-tu un million pour ne plus jamais parler à tes parents ?'),
  T('tb55', 'ouinon', 'As-tu déjà simulé avec quelqu’un que cette table connaît ?'),
  T('tb56', 'ouinon', 'As-tu déjà regretté d’avoir laissé passer ta chance avec quelqu’un ici ?'),
  T('tb57', 'ouinon', 'Si ta vie sexuelle était un film, oserais-tu le montrer à la table ?'),

  /* ─── Paranoïa (dès 3 joueurs) ─── */
  T('pa41', 'para', 'Qui ici as-tu déjà imaginé nu ou nue ?'),
  T('pa48', 'para', 'Qui ici doit être un bon coup ?'),
  T('pa52', 'para', 'Qui ici a le plus de chances de coucher avec quelqu’un du groupe ?'),
  T('tb58', 'para', 'Qui ici choisirais-tu pour un plan à trois ?'),
  T('tb59', 'para', 'Qui ici a sûrement déjà trompé quelqu’un ?'),
  T('tb60', 'para', 'Qui ici a les fantasmes les plus inavouables ?'),
  T('tb61', 'para', 'Qui ici fait le plus souvent semblant au lit ?'),
  T('tb62', 'para', 'Qui ici serait capable de coucher avec ton ou ta partenaire ?'),
  T('tb63', 'para', 'Qui ici serait encore avec son ou sa partenaire, sans l’argent ou l’appartement ?'),

  /* ─── Tu préfères ─── */
  TP('tb64', 'que tes parents voient ta pire photo intime', 'voir la leur'),
  TP('tb65', 'coucher avec quelqu’un ici et que personne ne le sache', 'ne pas le faire, mais que tout le monde le croie'),
  TP('tb66', 'que ton ou ta partenaire te trompe avec quelqu’un ici', 'avec ton ex'),
  TP('tb67', 'ne plus jamais faire l’amour', 'ne plus jamais avoir d’amis'),
  TP('tb68', 'lire ce que chacun ici cherche sur internet la nuit', 'que chacun lise ce que tu cherches'),
  TP('tb69', 'un amour immense sans aucun sexe', 'un sexe extraordinaire sans aucun amour'),
  TP('tb70', 'l’avouer, et tout perdre peut-être', 'te taire, et vivre avec',
    'Tu as trompé une fois, il y a cinq ans, et personne ne le saura jamais. Tu préfères…'),
  TP('tb71', 'le dénoncer', 'l’aider à tout cacher',
    'Ton frère, ta sœur ou ton meilleur ami t’avoue avoir tué quelqu’un par accident, puis pris la fuite. Tu préfères…'),

  /* ─── C'est un 10, mais… ─── */
  T('dx41', 'dix', '… couche encore de temps en temps avec son ex. « Pour se dire au revoir. »'),
  T('tb72', 'dix', '… a déjà couché avec quelqu’un de cette table. Tu ne sauras pas qui.'),
  T('tb73', 'dix', '… vend des photos de ses pieds. Et gagne plus que toi.'),
  T('tb74', 'dix', '… ne veut faire l’amour que deux fois par an. Dates fixes.'),
  T('tb75', 'dix', '… appelle toujours sa mère juste après l’amour.'),
  T('tb76', 'dix', '… a prononcé le prénom de ton meilleur ami ou de ta meilleure amie au lit.'),

  /* ─── Action ou vérité ─── */
  TV('tb77', 'Quelle est la dernière chose que tu as tapée dans une fenêtre de navigation privée ?', 'Donne à chaque personne de la table une note de séduction, de 6 à 10. Pas de justification.'),
  TV('tb78', 'As-tu déjà trompé, ou failli ? Raconte jusqu’où c’est allé.', 'Regarde {B} dans les yeux et dis-lui la chose la plus tabou que tu penses de lui ou d’elle.'),
  TV('tb79', 'Quel est ton prix pour coucher avec un inconnu ? La table négocie.', 'Raconte ta pire nuit comme une critique de restaurant, avec une note.'),
  TV('tb80', 'Quel est le secret que tu protèges depuis le début de la soirée ?', 'Laisse {B} te poser la question la plus indiscrète possible : tu réponds, ou tu bois encore {s}.'),

  /* ─── Toute la table ─── */
  T('tb81', 'all', 'Ceux qui se sont déjà réveillés à côté de quelqu’un en espérant pouvoir fuir boivent {s}. La meilleure évasion distribue {S}.'),
  T('tb82', 'all', 'Ceux qui ont déjà trouvé le père ou la mère de quelqu’un ici très séduisant boivent {S}. Le silence vaut aveu.'),
  T('tb83', 'game', 'Le sondage interdit : combien de personnes ici ont déjà trompé quelqu’un ? {A} donne un chiffre, puis chacun répond les yeux fermés, main levée ou non ; {A} seul regarde. Écart de plus de 1 : {A} boit {S}. Et {A} garde le secret.'),
  T('tb84', 'vote', 'Qui a la vie sexuelle la plus différente de ce que la table imagine ? On pointe. Les plus désignés boivent {s}, et disent si c’est en plus ou en moins.'),
  T('tb85', 'virus', 'Nouvelle règle : interdit de dire « ça dépend ». Chaque réponse floue coûte {S}.', { end: 'Fin de la règle : vous pouvez de nouveau vous cacher derrière « ça dépend ».' }),
  T('tb86', 'virus', '{A} est au confessionnal : avant de boire, chacun lui chuchote un péché, vrai. Refuser coûte {s} de plus.', { end: '{A} ferme le confessionnal. Vous êtes tous pardonnés, à peu près.' })
];
