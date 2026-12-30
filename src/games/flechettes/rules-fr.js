/* Règles affichées dans l'app — le 501, d'après les règles courantes (WDF), et ses variantes 301 et 701. */
export const RULES_HTML = `
<div class="rule-h">Le but</div>
<div class="rule-p">Chacun part de <b>501</b> (ou 301, 701) et descend. Le premier à <b>zéro tout juste</b> gagne.</div>

<div class="rule-h">Une volée</div>
<div class="rule-p">Chacun lance <b>3 fléchettes</b>. Touchez chacune d'elles : « 8 », « 20 », ou <b>Triple</b> puis « 20 » pour un T20. L'app soustrait et passe seule au joueur suivant.</div>
<div class="rule-p">Une erreur ? La <b>flèche de retour</b> enlève la dernière fléchette, même si c'est déjà au suivant.</div>

<div class="rule-h">La cible</div>
<table class="bonus-tbl">
<tr><td>Grand secteur</td><td>1 à 20 points</td></tr>
<tr><td>Anneau extérieur</td><td>Double</td></tr>
<tr><td>Anneau du milieu</td><td>Triple</td></tr>
<tr><td>Petit cercle du centre</td><td>25 points</td></tr>
<tr><td>Plein centre</td><td>50 points</td></tr>
</table>
<div class="note">La meilleure volée fait <b>180</b> : trois triples 20.</div>

<div class="rule-h">Dépassé</div>
<div class="rule-p">Si vous descendez <b>sous zéro</b>, toute la volée est annulée : vous gardez le reste d'avant. L'app s'en occupe et passe au suivant.</div>

<div class="rule-h" data-s="Finir">Comment finir</div>
<div class="rule-p">Dès que c'est possible, l'app affiche la suite à faire : « Pour finir : T20 · D20 ». Elle se met à jour après chaque fléchette.</div>
<div class="rule-p rule-ex">T20 : triple 20. D20 : double 20. 50 : plein centre.</div>
<div class="rule-p">Au réglage « Sur un double », la dernière fléchette doit toucher un double (ou le plein centre, 50). Il ne faut alors jamais laisser 1 : ce serait dépassé.</div>
<table class="bonus-tbl">
<tr><td>Il reste 170</td><td>T20 · T20 · 50</td></tr>
<tr><td>Il reste 100</td><td>T20 · D20</td></tr>
<tr><td>Il reste 60</td><td>20 · D20</td></tr>
<tr><td>Il reste 40</td><td>D20</td></tr>
<tr><td>Il reste 32</td><td>D16</td></tr>
</table>

<div class="rule-h">Qui gagne</div>
<div class="rule-p">Pour un autre jeu (Cricket, Tour de l'horloge…) ou sans calcul : choisissez « Qui gagne », et touchez le gagnant de chaque manche.</div>
`;
