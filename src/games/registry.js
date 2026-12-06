/* Jeux disponibles dans Ardoise. Ajouter un jeu = l'importer et l'ajouter à la liste. */
import skullKing from './skull-king/index.js';
import skyjo from './skyjo/index.js';
import jass from './jass/index.js';
import president from './president/index.js';
import menteur from './menteur/index.js';
import blackjack from './blackjack/index.js';
import libre from './libre/index.js';
import purple from './purple/index.js';
import pyramide from './pyramide/index.js';
import tournee from './tournee/index.js';

// Les jeux à boire (kind: 'drink') sont présentés à part, sous une barre de séparation.
// « Autre jeu » (compteur libre) est proposé en dernier, après les jeux enregistrés par les joueurs.
export const GAMES = [skullKing, skyjo, jass, president, menteur, blackjack, libre, purple, pyramide, tournee];
export const getGame = id => GAMES.find(g => g.id === id) || null;
