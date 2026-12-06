/* Règles affichées dans l'app — Pyramide (sources dans RULES.md). */
export const RULES_HTML = `
<div class="rule-h">Le but</div>
<div class="rule-p">Faire boire les autres en annonçant les cartes de sa main… vraies ou fausses. Et s'en souvenir jusqu'au bout.</div>

<div class="rule-h">La distribution</div>
<div class="rule-p">L'app donne <b>4 cartes</b> à chacun. On se passe le téléphone : chacun regarde ses cartes <b>une seule fois</b> et les mémorise. Les autres cartes forment la pyramide, faces cachées : 4 cartes à la base, puis 3, 2 et 1 (ou 5 étages en option).</div>

<div class="rule-h">La pyramide</div>
<div class="rule-p">On retourne les cartes une à une, en commençant par la base. Chaque étage vaut son numéro : <b>1 gorgée</b> à la base, 2 à l'étage au-dessus, et ainsi de suite.</div>
<div class="rule-p">Quand une carte est retournée, celui qui a une carte <b>de même valeur</b> dans sa main peut l'annoncer et <b>donner</b> les gorgées de l'étage à qui il veut. On peut annoncer plusieurs fois, et bluffer.</div>

<div class="rule-h">« Menteur ! »</div>
<div class="rule-p">Le joueur visé boit, ou crie « Menteur ! ». L'app vérifie la main de l'annonceur :</div>
<div class="rule-p">• il avait bien la carte : le joueur visé boit <b>le double</b> ;<br>• c'était un bluff : l'annonceur boit <b>le double</b>.</div>

<div class="rule-h">Test de mémoire</div>
<div class="rule-p">À la fin, chacun récite ses 4 cartes. On touche celles qu'il a oubliées ou mal citées : <b>2 gorgées</b> par erreur.</div>

<div class="rule-h">Variante : étages à boire</div>
<div class="rule-p">Un étage sur deux, en commençant par la base, on ne donne pas : chacun boit les gorgées de l'étage pour chaque carte de même valeur qu'il a en main. L'app le calcule toute seule.</div>

<div class="note">Jeu traditionnel, sans règle officielle. Personne n'est obligé de boire de l'alcool : de l'eau ou un soft comptent aussi.</div>
`;
