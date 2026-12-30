/* Jeux « Interdit » de « Tournée », cachés tant qu'ils ne sont pas débloqués — textes originaux écrits pour Ardoise.
   « Humour noir » : la mort, le malheur et ce dont on rit quand même.
     phrase : x = un début de phrase ; chacun l'achève à voix haute, {A} juge (dès 3 joueurs).
   « Sans pudeur » : le sexe avec les mots crus. Entre adultes ; rien à faire à quelqu'un, tout est dans ce qu'on dit.
   Aucun groupe visé, aucun drame réel cité, et on peut toujours boire pour passer. */
const pack = p => (id, t, x, more) => ({ id, p, t, x, ...(more || {}) });
const pair = p => (id, a, b) => ({ id, p, t: 'prefer', a, b });
const N = pack('noir'), NP = pair('noir'), C = pack('cru'), CP = pair('cru');
const CV = (id, v, a) => ({ id, p: 'cru', t: 'tod', v, a });

const NOIR = [
  /* ─── Finis la phrase ─── */
  N('no01', 'phrase', 'À l’enterrement de {B}, tout se passait bien, jusqu’à ce que…'),
  N('no02', 'phrase', 'Le testament de {B} tient en une ligne : …'),
  N('no03', 'phrase', 'Sur la tombe de {B}, la famille a fini par faire graver : …'),
  N('no04', 'phrase', 'La pire chose à dire à une veuve, le jour même : …'),
  N('no05', 'phrase', 'Le dernier message de {B}, envoyé depuis un avion qui tombe : …'),
  N('no06', 'phrase', 'Le médecin entre, s’assoit, sourit, et dit : …'),
  N('no07', 'phrase', 'On aurait dû comprendre que {B} était le tueur quand…'),
  N('no08', 'phrase', 'En enfer, la punition sur mesure de {B}, c’est…'),
  N('no09', 'phrase', 'Après l’apocalypse, {B} a survécu trois semaines grâce à…'),
  N('no10', 'phrase', 'Le pire cadeau à offrir à quelqu’un qui sort du coma : …'),
  N('no11', 'phrase', 'Les dernières paroles de {B} avant l’exécution : …'),
  N('no12', 'phrase', 'Le slogan de pompes funèbres le moins vendeur : …'),
  N('no13', 'phrase', 'Naufrage, douzième jour. On a décidé de manger {B} en premier, parce que…'),
  N('no14', 'phrase', 'Aux portes du paradis, {B} a été refusé pour…'),
  N('no15', 'phrase', 'Le groupe de parole le plus gênant du monde réunit les gens qui…'),
  N('no16', 'phrase', 'Au crématorium, la dernière volonté musicale de {B} était…'),
  N('no17', 'phrase', 'Sur la notice du parachute, en tout petit, il était écrit : …'),
  N('no18', 'phrase', 'Le fantôme de {B} est revenu uniquement pour…'),
  N('no19', 'phrase', 'Rubrique nécrologique : « {B} nous a quittés, victime de… »'),
  N('no20', 'phrase', 'Sur son lit de mort, {B} avoue enfin que…'),
  N('no21', 'phrase', 'Le chirurgien s’est arrêté net, et a dit : …'),
  N('no22', 'phrase', 'L’assurance-vie de {B} refuse de payer, parce que…'),
  N('no23', 'phrase', 'On sait enfin pourquoi le grand-père de {B} a disparu : …'),
  N('no24', 'phrase', 'La secte fondée par {B} recrute avec une promesse : …'),
  N('no25', 'phrase', 'Si la Mort avait une appli de rencontre, sa bio serait : …'),
  N('no26', 'phrase', 'Le documentaire sur les crimes de {B} s’appelle : …'),
  N('no27', 'phrase', 'La pire phrase à lire dans le dossier médical qu’on t’a tendu par erreur : …'),

  /* ─── Votes et paranoïa ─── */
  N('no28', 'most', 'mourrait en premier dans un film d’horreur, et de quelle façon ridicule'),
  N('no29', 'most', 'aurait un fou rire à un enterrement'),
  N('no30', 'most', 'mangerait les autres dès le deuxième jour d’un naufrage'),
  N('no31', 'most', 'aura un jour droit à son documentaire criminel'),
  N('no32', 'most', 'reviendrait hanter quelqu’un par pure rancune'),
  N('no33', 'most', 'organiserait ses propres funérailles, répétition générale comprise'),
  N('no34', 'most', 'vendrait les organes d’un ami, mais avec un vrai pincement au cœur'),
  N('no35', 'most', 'draguerait à une veillée funèbre'),
  N('no36', 'para', 'Qui ici mangerais-tu en dernier ?'),
  N('no37', 'para', 'Qui ici ferait un excellent tueur en série ?'),
  N('no38', 'para', 'Qui ici sécherait ses larmes le plus vite à ton enterrement ?'),
  N('no39', 'para', 'Qui ici débrancherait ton respirateur pour recharger son téléphone ?'),
  N('no40', 'para', 'Qui ici raconterait ta mort en l’arrangeant pour se donner le beau rôle ?'),

  /* ─── Sans filtre ─── */
  N('no41', 'filtre', '{A}, quelle serait ta mort la plus ridicule, et la plus probable ?'),
  N('no42', 'filtre', '{A}, à quel moment terrible as-tu eu envie de rire ?'),
  N('no43', 'filtre', '{A}, quelle est la pire blague que tu aies faite, au pire moment ?'),
  N('no44', 'filtre', '{A}, que trouvera-t-on chez toi après ta mort, et que tu préférerais voir brûler ?'),
  N('no45', 'filtre', '{A}, qui ici ferait le discours le plus gênant à ton enterrement ? Donne la première phrase.'),
  N('no46', 'filtre', '{A}, quel malheur des autres te fait rire, alors que tu sais très bien que tu ne devrais pas ?'),

  /* ─── Dilemmes, débats et 10 ─── */
  NP('no47', 'mourir en héros, et que personne ne le sache', 'mourir bêtement, et que la vidéo fasse le tour du monde'),
  NP('no48', 'manger quelqu’un ici pour survivre', 'être mangé pour que les autres survivent'),
  NP('no49', 'que ton ex prononce ton éloge funèbre', 'que ta mère lise ton historique de recherche à la cérémonie'),
  NP('no50', 'tuer quelqu’un par accident, et que personne ne le sache', 'être accusé à tort, et que tout le monde y croie'),
  NP('no51', 'personne à ton enterrement', 'tout le monde à ton enterrement, et une ambiance excellente'),
  NP('no52', 'savoir comment chacun ici va mourir', 'que chacun ici sache comment tu vas mourir'),
  N('no53', 'debat', 'Avec assez de temps, on a le droit de rire de tous les drames.'),
  N('no54', 'debat', 'Une blague horrible devient acceptable quand c’est la personne concernée qui la fait.'),
  N('no55', 'debat', 'Un bar ouvert à un enterrement, c’est un progrès.'),
  N('no56', 'debat', 'Entre survivants d’un naufrage, manger un mort est tout à fait raisonnable.'),
  N('no57', 'debat', 'Une blague qui ne choque personne n’est pas une bonne blague.'),
  N('no58', 'dix', '… travaille à la morgue, et raconte sa journée pendant le dîner.'),
  N('no59', 'dix', '… a perdu trois conjoints. La police a classé les trois dossiers.'),
  N('no60', 'dix', '… a réservé deux places au cimetière. À vos deux noms. Avec une date.'),
  N('no61', 'dix', '… parle tous les soirs à son ex. Qui est mort.'),
  N('no62', 'dix', '… collectionne les objets de tueurs célèbres. Tu dors dans un de leurs lits.'),

  /* ─── Défis, duels et règles ─── */
  N('no63', 'dare', '{A}, prononce en 30 secondes l’éloge funèbre de {B}, mort de la façon la plus stupide possible. Sinon, bois {S}.'),
  N('no64', 'dare', '{A}, vends une assurance obsèques à la table comme si c’était un séjour tout compris. Sinon, bois {S}.'),
  N('no65', 'dare', '{A}, annonce à {B} une nouvelle terrible avec la voix la plus joyeuse possible. Le premier de vous deux qui rit boit {S}.'),
  N('no66', 'duel', '{A} contre {B} : {A} est la Mort et vient chercher {B}, qui négocie pendant 30 secondes. La table tranche, le perdant boit {S}.'),
  N('no67', 'duel', '{A} contre {B} : 20 secondes chacun pour convaincre la table de ne pas vous manger en premier. Le perdant boit {S}, et servira de dîner.'),
  N('no68', 'duel', '{A} contre {B} : racontez chacun la pire blague que vous connaissez. Celle qui fait rire la table malgré elle gagne, l’autre boit {S}.'),
  N('no69', 'virus', '{A} est la Mort : chaque personne qu’il ou elle pointe du doigt dit aussitôt ses dernières paroles, ou boit {s}.', { end: '{A} range sa faux. Vous êtes en sursis.' }),
  N('no70', 'virus', 'Nouvelle règle : chaque mauvaise nouvelle, même minuscule, est suivie d’une minute de silence de trois secondes. Le premier qui la casse boit {s}.', { end: 'Fin du deuil national.' })
];

const CRU = [
  /* ─── Sans filtre ─── */
  C('cr01', 'filtre', '{A}, quelle est la chose la plus crue que tu aies dite au lit ? Avec le ton.'),
  C('cr02', 'filtre', '{A}, qu’est-ce qui te fait jouir à coup sûr ?'),
  C('cr03', 'filtre', '{A}, quelle pratique as-tu essayée une fois, et plus jamais ?'),
  C('cr04', 'filtre', '{A}, qu’adores-tu au lit, sans l’assumer devant les autres ?'),
  C('cr05', 'filtre', '{A}, que tapes-tu dans la barre de recherche d’un site porno ? Un mot suffit.'),
  C('cr06', 'filtre', '{A}, à quand remonte ta dernière masturbation, et à quoi pensais-tu ?'),
  C('cr07', 'filtre', '{A}, quelle est la pire phrase qu’on t’ait sortie en pleine action ?'),
  C('cr08', 'filtre', '{A}, plutôt tendre ou plutôt sauvage ? Donne un exemple.'),
  C('cr09', 'filtre', '{A}, qui était ton meilleur coup, et que faisait-il ou que faisait-elle de plus que les autres ? Sans nom.'),
  C('cr10', 'filtre', '{A}, quel mensonge as-tu dit au lit pour ne vexer personne ?'),
  C('cr11', 'filtre', '{A}, combien de temps ça dure vraiment, en moyenne ? La table a le droit de rire.'),
  C('cr12', 'filtre', '{A}, qu’est-ce qui te coupe toute envie en plein milieu ?'),
  C('cr13', 'filtre', '{A}, quel conseil de cul donnerais-tu à toute la table ?'),
  C('cr14', 'filtre', '{A}, sur une échelle de 1 à 10, tu baises comment ? Défends ta note.'),

  /* ─── Débat et curseur ─── */
  C('cr15', 'curseur', 'La taille, ça compte.'),
  C('cr16', 'curseur', 'Baiser sans sentiments, c’est meilleur.'),
  C('cr17', 'curseur', 'Se masturber quand on est en couple, c’est un peu tromper.'),
  C('cr18', 'curseur', 'Simuler, c’est rendre service.'),
  C('cr19', 'curseur', 'Un mauvais coup reste un mauvais coup : ça ne s’apprend pas.'),
  C('cr20', 'curseur', 'Après trois ans, la passion au lit est morte. Ceux qui disent le contraire mentent.'),
  C('cr21', 'curseur', 'Quelqu’un de très beau est rarement un bon coup.'),
  C('cr22', 'debat', 'Le sexe oral, ça ne compte pas vraiment comme coucher.'),
  C('cr23', 'debat', 'Payer pour regarder quelqu’un se déshabiller en ligne, c’est tromper.'),
  C('cr24', 'debat', 'On devrait pouvoir noter ses ex au lit, comme des restaurants.'),
  C('cr25', 'debat', 'Un plan à trois finit toujours mal pour l’un des trois.'),
  C('cr26', 'debat', 'Le porno a rendu tout le monde plus mauvais au lit.'),
  C('cr27', 'debat', 'Un « je t’aime » dit pendant l’orgasme, ça ne compte pas.'),

  /* ─── Je n'ai jamais ─── */
  C('cr28', 'never', 'Je n’ai jamais baisé sans même enlever mes chaussures.'),
  C('cr29', 'never', 'Je n’ai jamais détourné un objet du quotidien qui n’était vraiment pas prévu pour ça.'),
  C('cr30', 'never', 'Je n’ai jamais baisé dans les toilettes d’une soirée.'),
  C('cr31', 'never', 'Je n’ai jamais tenu moins d’une minute.'),
  C('cr32', 'never', 'Je n’ai jamais regardé du porno au travail.'),
  C('cr33', 'never', 'Je n’ai jamais essayé le sexe anal.'),
  C('cr34', 'never', 'Je n’ai jamais été attaché ou attachée. Avec plaisir.'),
  C('cr35', 'never', 'Je n’ai jamais envoyé un nu que je regrette encore.'),
  C('cr36', 'never', 'Je n’ai jamais reçu de photo intime que je n’avais pas demandée.', { r: 'Ceux à qui c’est arrivé distribuent {S}, en dédommagement.' }),
  C('cr37', 'never', 'Je n’ai jamais simulé un orgasme.'),
  C('cr38', 'never', 'Je n’ai jamais fini tout seul ou toute seule, juste après, parce que l’autre dormait déjà.'),
  C('cr39', 'never', 'Je n’ai jamais eu un plan cul que mes amis ont pris pour une histoire d’amour.'),

  /* ─── Votes, oui ou non, paranoïa ─── */
  C('cr40', 'most', 'a la table de nuit la mieux équipée'),
  C('cr41', 'most', 'parle le plus salement au lit'),
  C('cr42', 'most', 'finit le plus vite'),
  C('cr43', 'most', 'a baisé dans l’endroit le plus dégueulasse'),
  C('cr44', 'most', 'tournerait un porno amateur, juste pour l’expérience'),
  C('cr45', 'most', 'aime se faire dominer, malgré les apparences'),
  C('cr46', 'most', 'a déjà accusé l’alcool d’une panne'),
  C('cr47', 'ouinon', 'T’es-tu masturbé ou masturbée cette semaine ?'),
  C('cr48', 'ouinon', 'As-tu déjà couché avec quelqu’un en ayant honte de le raconter ?'),
  C('cr49', 'ouinon', 'Aimes-tu qu’on te parle crûment au lit ?'),
  C('cr50', 'ouinon', 'As-tu déjà joui en pensant à quelqu’un que cette table connaît ?'),
  C('cr51', 'ouinon', 'Préfères-tu donner que recevoir ?'),
  C('cr52', 'ouinon', 'Y a-t-il dans ton téléphone une vidéo que personne ne doit voir ?'),
  C('cr53', 'para', 'Qui ici baise le mieux, à ton avis ?'),
  C('cr54', 'para', 'Qui ici fait le plus de bruit au lit ?'),
  C('cr55', 'para', 'Qui ici a les goûts les plus sales, sous ses airs sages ?'),
  C('cr56', 'para', 'Qui ici se croit bien meilleur au lit qu’il ou elle ne l’est ?'),

  /* ─── Tu préfères ─── */
  CP('cr57', 'un orgasme extraordinaire, une fois par an', 'un orgasme moyen, tous les jours'),
  CP('cr58', 'ne plus jamais recevoir de sexe oral', 'ne plus jamais en donner'),
  CP('cr59', 'un coup d’un soir parfait, sans jamais connaître son nom', 'dix ans de sexe correct avec quelqu’un que tu aimes'),
  CP('cr60', 'que la table entende un enregistrement de toi au lit', 'qu’elle lise tes conversations les plus chaudes'),
  CP('cr61', 'être le meilleur coup d’un ex qui te déteste', 'le pire coup de quelqu’un qui t’adore'),
  CP('cr62', 'baiser les yeux dans les yeux avec ton ex', 'dans le noir complet avec un inconnu ou une inconnue'),
  CP('cr63', 'renoncer au porno pour toujours', 'renoncer aux préliminaires pour toujours'),

  /* ─── Action ou vérité, tout est dans la voix ─── */
  CV('cr64', 'Quel a été ton pire fiasco au lit, du début à la fin ?', 'Simule un orgasme de dix secondes. La table note sur 10.'),
  CV('cr65', 'Quel mot cru te fait vraiment de l’effet ?', 'Décris ta position préférée sans dire son nom : la table devine.'),
  CV('cr66', 'Quel est ton plus grand talent au lit, d’après tes ex ?', 'Lis la dernière note de ton téléphone de la voix la plus sale possible.'),
  CV('cr67', 'Quelle est la plus grosse connerie que tu aies faite parce que tu avais trop envie ?', 'Vends-toi à la table en 20 secondes, comme une petite annonce sans aucun filtre.'),
  CV('cr68', 'Qu’as-tu déjà demandé au lit, et qu’on t’a refusé ?', 'Commente ta dernière nuit torride comme un match de foot.'),

  /* ─── Finis la phrase, toute la table ─── */
  C('cr69', 'phrase', 'La pire chose à crier au moment crucial : …'),
  C('cr70', 'phrase', 'Le porno inspiré de la vie de {B} s’appelle : …'),
  C('cr71', 'phrase', 'La pire chose à dire juste après : …'),
  C('cr72', 'phrase', 'Si {B} lançait son propre jouet, on lirait sur la boîte : …'),
  C('cr73', 'phrase', 'L’avis laissé par le dernier coup d’un soir de {B} : « Trois étoiles. … »'),
  C('cr74', 'all', 'Ceux qui se sont déjà blessés en essayant une position boivent {s}. La blessure la plus ridicule distribue {S}.'),
  C('cr75', 'all', 'Ceux qui ont baisé cette semaine distribuent {s}. Les autres boivent {s}, et on compatit.')
];

export const INTERDIT = [...NOIR, ...CRU];
