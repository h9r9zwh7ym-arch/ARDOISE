/* Règles affichées dans l'app : le classement des mains d'abord, puis le Texas Hold'em, la variante la plus jouée. */
import { HANDS } from './hands.js';

const SYM = { S: '♠\uFE0E', H: '♥\uFE0E', D: '♦\uFE0E', C: '♣\uFE0E' }, FACE = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const card = (c, off) => { const r = parseInt(c, 10), s = c.slice(-1); return `<i class="${s === 'H' || s === 'D' ? 'red' : ''} ${off ? 'off' : ''}">${FACE[r] || r}<br>${SYM[s]}</i>`; };

export const HANDS_HTML = `<ol class="hands">${HANDS.map((h, k) => `<li><span class="hand-k">${k + 1}</span><span class="hand-t"><b>${h.name}</b><span>${h.desc}</span></span>
  <span class="hand-c" aria-hidden="true">${h.cards.map((c, i) => card(c, i >= h.n)).join('')}</span></li>`).join('')}</ol>
<div class="note hands-n"><b>Égalité ?</b> Les cartes les plus hautes gagnent, d'abord dans la main, puis à côté. Les couleurs se valent.</div>`;

export const RULES_HTML = `
<div class="rule-h">Les mains</div>
${HANDS_HTML}

<div class="rule-h">Le but</div>
<div class="rule-p">Gagner le pot : avoir la <b>meilleure main de 5 cartes</b>, ou faire se coucher tous les autres. Dans l'app, on touche simplement <b>qui a gagné</b>. À vous de choisir ce qu'est une manche : un coup, ou une partie jusqu'au dernier qui a des jetons.</div>

<div class="rule-h" data-s="Déroulé">Un coup de Texas Hold'em</div>
<div class="rule-p">Les deux joueurs à gauche du donneur misent d'office : la <b>petite blinde</b>, puis la <b>grosse blinde</b> (le double).</div>
<table class="bonus-tbl txt">
<tr><td>Préflop</td><td>2 cartes cachées chacun</td></tr>
<tr><td>Flop</td><td>3 cartes communes</td></tr>
<tr><td>Turn</td><td>1 carte commune</td></tr>
<tr><td>River</td><td>1 dernière carte commune</td></tr>
</table>
<div class="rule-p">On mise après chaque étape. À la fin, chacun fait sa meilleure main de 5 cartes parmi les 7 (ses 2 cartes et les 5 communes).</div>
<div class="rule-p">À main égale, les cartes les plus hautes l'emportent : une paire de Rois bat une paire de 9. Si tout est pareil, on partage le pot. L'As peut aussi commencer une quinte : A-2-3-4-5.</div>

<div class="rule-h">Miser</div>
<table class="bonus-tbl txt">
<tr><td>Check (parole)</td><td>Ne rien miser, si personne ne l'a fait</td></tr>
<tr><td>Suivre</td><td>Égaler la mise</td></tr>
<tr><td>Relancer</td><td>Miser plus</td></tr>
<tr><td>Se coucher</td><td>Abandonner le coup</td></tr>
<tr><td>Tapis</td><td>Miser tout ce qu'on a</td></tr>
</table>

<div class="rule-h">À deux</div>
<div class="rule-p">Le donneur pose la petite blinde et parle en premier avant le flop, puis en dernier.</div>

<div class="note">Règles courantes du Texas Hold'em. L'app ne compte ni les jetons ni l'argent.</div>
`;
