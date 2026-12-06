/* Mode d'emploi du compteur libre (« Autre jeu ») — affiché dans l'app. */
export const RULES_HTML = `
<div class="rule-h">Pour quels jeux ?</div>
<div class="rule-p">Tous ceux qui ne sont pas dans Ardoise : Tarot, Belote, Uno, Mölkky, Rami, jeux de société… Ardoise ne connaît pas leurs règles : vous comptez les points de chaque manche, elle fait les totaux, le classement et les statistiques.</div>

<div class="rule-h">Les réglages</div>
<div class="rule-p"><b>Qui gagne :</b> le plus de points, ou le moins de points.</div>
<div class="rule-p"><b>Fin de la partie :</b> libre (vous arrêtez avec « Terminer la partie »), score cible (la partie s'arrête à la fin de la manche où quelqu'un l'atteint), ou nombre de manches.</div>
<div class="rule-p"><b>Manches à somme nulle</b> (variante) : pour les jeux où les points s'annulent, comme le Tarot ou le Rummikub. L'app vérifie que chaque manche fait 0 au total et propose de compléter le dernier score.</div>

<div class="rule-h">Le pavé calculateur</div>
<div class="rule-p">Touchez un joueur, tapez ses points, puis <b>Suivant</b>. Les cases vides comptent 0.</div>
<div class="rule-p"><b>+ et −</b> additionnent : tapez « 10 + 10 + 5 » pour compter des cartes, l'app affiche le résultat. Un <b>−</b> au début donne un score négatif, et <b>±</b> change le signe.</div>
<div class="rule-p">Une erreur ? Touchez la manche dans la feuille de score pour la corriger : les totaux sont recalculés.</div>

<div class="rule-h">Vos jeux</div>
<div class="rule-p">Donnez un nom au jeu : il apparaît ensuite dans « Nouvelle partie » avec ses réglages, prêt à relancer. Ses parties ont leur propre historique et leurs statistiques.</div>
`;
