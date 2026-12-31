/* « Juste les gorgées » : les jeux à boire qu'on joue avec ses propres cartes. L'app ne distribue rien, elle compte.
   Une manche = { sips: gorgées de chacun }. `withScores(jeu)` ajoute ce choix à un jeu où l'app tire les cartes. */
import { esc, icon, plural, buzz } from '../../core/ui.js';
import { footer } from './entry.js';
import { sipsRows } from './cards.js';

export const isScores = o => !!o && o.mode === 'scores';
export const makeRound = n => ({ sips: Array(n).fill(0) });
export const drunk = (rounds, n) => rounds.reduce((t, R) => t.map((v, i) => v + (R.sips[i] || 0)), Array(n).fill(0));
export const checkRound = R => (R.sips.some(v => v > 0) ? { ok: true, msg: null } : { ok: false, msg: 'Personne n’a bu\u202f?' });

const MODE = { key: 'mode', label: 'Que fait l’app\u202f?', type: 'choice', prominent: true, def: 'cards', choices: [['cards', 'Elle tire les cartes'], ['scores', 'Juste les gorgées']],
  desc: o => (isScores(o) ? 'Vous jouez avec vos cartes ; à chaque tour, vous notez qui a bu.' : '') };

export function sipStats(rounds, names) {
  const t = drunk(rounds, names.length), all = t.reduce((a, b) => a + b, 0);
  let big = { v: 0, i: 0 };
  rounds.forEach(R => R.sips.forEach((v, i) => { if (v > big.v) big = { v, i }; }));
  return [{ v: rounds.length, l: rounds.length > 1 ? 'tours' : 'tour' }, { v: all, l: all > 1 ? 'gorgées en tout' : 'gorgée en tout' },
    { v: big.v, l: `${big.v > 1 ? 'gorgées' : 'gorgée'} d’un coup${big.v ? ` · ${esc(names[big.i])}` : ''}` }];
}

function screen(api, game, name) {
  const R = game.rounds[game.cur], names = api.names(game), all = R.sips.reduce((a, b) => a + b, 0);
  return {
    title: `Tour ${game.cur + 1}`, sub: name,
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
    body: `<section class="section"><h2 class="role-h">Qui boit\u202f?</h2>${sipsRows(names, R.sips, '', drunk(game.rounds.slice(0, game.cur), names.length))}</section>`,
    bar: footer(all ? { ok: true, miss: ' ' } : { ok: false, miss: 'Notez qui a bu' }, { id: 'si-go', act: 'si.go', label: `<span>Valider · <span data-roll>${all}</span> ${all > 1 ? 'gorgées' : 'gorgée'}</span>` })
  };
}

/** Le même jeu, avec le choix « Juste les gorgées ». Une partie sans ce réglage (les anciennes) se joue avec les cartes de l'app. */
export function withScores(mod) {
  const is = game => !!game && isScores(game.options);
  const pick = (key, scores) => (game, ...rest) => (is(game) ? scores(game, ...rest) : typeof mod[key] === 'function' ? mod[key](game, ...rest) : mod[key]);
  const { rulesHtml, name } = mod, note = rulesHtml.lastIndexOf('<div class="note">');
  const own = `<div class="rule-h">Juste les gorgées</div>
<div class="rule-p">Vous jouez avec vos propres cartes : choisissez « Juste les gorgées » au départ. À chaque tour, notez qui a bu et combien. Vous arrêtez quand vous voulez.</div>
`;
  return {
    ...mod,
    options: [MODE, ...mod.options],
    rulesHtml: rulesHtml.slice(0, note) + own + rulesHtml.slice(note),
    players: o => (isScores(o) ? { min: 2, max: 12 } : typeof mod.players === 'function' ? mod.players(o) : mod.players),
    defaultOptions: () => ({ ...mod.defaultOptions(), mode: 'cards' }),
    visibleOptions: (o, ...rest) => (isScores(o) ? [MODE] : [MODE, ...mod.visibleOptions(o, ...rest)]),
    manualEnd: pick('manualEnd', () => true),
    isOver: pick('isOver', () => false),
    setup(game) {
      if (!is(game)) return mod.setup(game);
      game.rounds = [makeRound(game.playerIds.length)]; game.cur = 0;
      return game;
    },
    roundsLabel: (v, game) => (is(game) ? plural(v, 'tour', 'tours') : mod.roundsLabel(v, game)),
    roundHead: pick('roundHead', (game, r) => ({ label: `T${r + 1}`, sub: '', long: '' })),
    validateRound: pick('validateRound', (game, R) => checkRound(R)),
    progress: pick('progress', game => ({ total: null, ratio: null, label: `Tour ${game.cur + 1}` })),
    nextLabel: pick('nextLabel', game => `Tour ${game.cur + 1}`),
    endStats: pick('endStats', (game, names) => sipStats(game.rounds, names)),
    roundScreen: (api, game, ...rest) => (is(game) ? screen(api, game, name) : mod.roundScreen(api, game, ...rest))
  };
}

/** Commun aux jeux : les gorgées de la manche en cours, ou de celle qu'on corrige. */
export function sipsActions(api) {
  return {
    'dk.sip': d => {
      const ed = d.p === 'ed', g = api.game(), R = ed ? api.draft().round : g.rounds[g.cur], i = +d.i;
      R.sips[i] = Math.max(0, Math.min(99, (R.sips[i] || 0) + +d.d));
      if (ed) { api.editorRefresh(); return; }
      api.save(); api.render();
    },
    'si.go': () => {
      const g = api.game(), v = checkRound(g.rounds[g.cur]);
      if (!v.ok) { api.toast(v.msg); api.shake('si-go'); buzz([20, 40, 20]); return; }
      g.rounds.push(makeRound(g.playerIds.length));
      api.finishRound(g);
    }
  };
}
