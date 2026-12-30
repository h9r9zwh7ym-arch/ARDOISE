/* Module « Poker » pour Ardoise : on touche qui a gagné la manche. Ni jetons, ni mises, ni cartes à saisir ;
   le classement des mains, lui, est à un toucher de tous les écrans de la partie. */
import { winnerGame } from '../shared/winner.js';
import { icon } from '../../core/ui.js';
import { HANDS_HTML, RULES_HTML } from './rules-fr.js';

export default winnerGame({
  id: 'poker',
  icon: 'club',
  ns: 'po',
  name: 'Poker',
  tagline: 'Qui gagne, et la liste des mains',
  sub: 'Texas Hold’em',
  rulesHtml: RULES_HTML,
  extra: () => `<ul class="card list" data-key="hands"><li><button class="row" data-act="po.hands"><span class="row-ic game">${icon('cards', 22)}</span>
      <div class="row-txt"><span class="row-t">Les mains</span><span class="row-s wrap">De la plus forte à la plus faible</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li></ul>`,
  actions: api => ({
    'po.hands': () => api.sheet({ title: 'Les mains', sub: 'De la plus forte à la plus faible', body: HANDS_HTML })
  })
});
