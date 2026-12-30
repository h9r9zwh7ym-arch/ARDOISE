/* Règles affichées dans l'app — résumé des règles officielles du Uno (Mattel). */
export const RULES_HTML = `
<div class="rule-h">Le but</div>
<div class="rule-p">Être le premier à poser toutes ses cartes. Dans l'app, on touche simplement <b>qui a gagné</b> la manche.</div>

<div class="rule-h">Mise en place</div>
<div class="rule-p">7 cartes chacun. Le reste forme la pioche ; on en retourne la première carte.</div>

<div class="rule-h">Un tour</div>
<div class="rule-p">Posez une carte de la <b>même couleur</b>, du <b>même chiffre</b> ou du <b>même symbole</b>, ou une carte Joker. Sinon, piochez une carte : si elle convient, vous pouvez la poser tout de suite.</div>

<div class="rule-h" data-s="Spéciales">Les cartes spéciales</div>
<table class="bonus-tbl txt">
<tr><td>+2</td><td>Le suivant pioche 2 et passe</td></tr>
<tr><td>Inversion</td><td>On change de sens</td></tr>
<tr><td>Passe</td><td>Le suivant passe son tour</td></tr>
<tr><td>Joker</td><td>Vous choisissez la couleur</td></tr>
<tr><td>Joker +4</td><td>Couleur au choix, le suivant pioche 4</td></tr>
</table>
<div class="note"><b>Joker +4 :</b> seulement si vous n'avez aucune carte de la couleur demandée. Le suivant peut contester : si vous avez triché, c'est vous qui piochez 4 ; sinon, il en pioche 6.</div>
<div class="note"><b>À 2 joueurs :</b> Inversion fait passer l'autre, comme la carte Passe.</div>

<div class="rule-h" data-s="Uno !">« Uno ! »</div>
<div class="rule-p">Il vous reste une carte : dites « Uno ! ». Si on vous surprend à l'oublier avant que le suivant ne joue, piochez 2 cartes.</div>

<div class="note"><b>Empiler les +2 et les +4</b> ne fait pas partie des règles officielles : mettez-vous d'accord avant de jouer.</div>
<div class="note">Règles du jeu <b>Uno</b> — Mattel. Application de score non officielle.</div>
`;
