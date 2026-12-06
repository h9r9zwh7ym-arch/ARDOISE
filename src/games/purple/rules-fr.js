/* Règles affichées dans l'app — Purple (sources dans RULES.md). */
export const RULES_HTML = `
<div class="rule-h">Le but</div>
<div class="rule-p">Deviner la couleur des cartes pour faire grossir la pile… et la laisser au suivant. Celui qui se trompe boit la pile.</div>

<div class="rule-h">Un tour</div>
<div class="rule-p">Le joueur annonce <b>Rouge</b>, <b>Noir</b> ou <b>Purple</b>, puis l'app retourne la carte.</div>
<div class="rule-p"><b>Rouge / Noir :</b> la prochaine carte est de cette couleur.<br><b>Purple :</b> les deux prochaines cartes sont de couleurs différentes (une rouge et une noire, dans n'importe quel ordre).</div>
<div class="rule-p"><b>Bonne réponse :</b> la ou les cartes vont sur la pile et le joueur continue.</div>
<div class="rule-p"><b>Après 3 bonnes réponses d'affilée</b>, il peut passer la pile au joueur suivant, qui continue avec la même pile.</div>
<div class="rule-p"><b>Raté :</b> il boit une gorgée par carte de la pile, plus la ou les cartes de son pari raté. La pile repart de zéro et c'est au joueur suivant.</div>
<div class="rule-ex">Exemple : 5 cartes dans la pile et un purple raté → 7 gorgées.</div>

<div class="rule-h">Variantes</div>
<div class="rule-p"><b>Passer la main après 2 ou 5</b> bonnes réponses au lieu de 3.</div>
<div class="rule-p"><b>Plus ou moins :</b> on peut aussi parier que la carte sera plus forte ou plus faible que celle du dessus de la pile. L'As est la plus forte ; une carte de même valeur est un raté.</div>
<div class="rule-p"><b>Plafond :</b> un raté coûte au plus 5 ou 10 gorgées.</div>

<div class="note">Jeu traditionnel, sans règle officielle. Personne n'est obligé de boire de l'alcool : de l'eau ou un soft comptent aussi.</div>
`;
