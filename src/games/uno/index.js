/* Module « Uno » pour Ardoise : on touche qui a gagné la manche, l'app compte les victoires. */
import { winnerGame } from '../shared/winner.js';
import { RULES_HTML } from './rules-fr.js';

export default winnerGame({
  id: 'uno',
  icon: 'uno',
  ns: 'un',
  name: 'Uno',
  tagline: 'On note qui gagne · 2 à 10 joueurs',
  sub: 'Le premier sans carte',
  rulesHtml: RULES_HTML
});
