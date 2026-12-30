/* Les jeux où l'on note seulement qui gagne : une tuile par joueur, on touche le gagnant de la manche.
   Une manche = { win: numéro du joueur ou null } ; le total de chacun est son nombre de victoires. */
import { esc, avatar, icon, plural } from '../../core/ui.js';
import { footer } from './entry.js';

export const makeRound = () => ({ win: null });
export const roundPoints = (R, n) => Array.from({ length: n }, (_, i) => (R.win === i ? 1 : 0));
export const wonBy = (rounds, n) => rounds.reduce((t, R) => t.map((v, i) => v + (R.win === i ? 1 : 0)), Array(n).fill(0));
export const checkRound = (R, n) => (Number.isInteger(R.win) && R.win >= 0 && R.win < n ? { ok: true, msg: null } : { ok: false, msg: 'Touchez le gagnant de la manche' });
export const victories = n => (Math.abs(n) > 1 ? 'victoires' : 'victoire');

/** La plus longue série de victoires d'affilée : { v, i }, ou null si personne n'a gagné. */
export function streak(wins) {
  let best = null, run = 0;
  wins.forEach((w, k) => {
    run = w === null ? 0 : w === wins[k - 1] ? run + 1 : 1;
    if (run && (!best || run > best.v)) best = { v: run, i: w };
  });
  return best;
}
export function winStats(wins, names) {
  const s = streak(wins), n = wins.length;
  return [{ v: n, l: n > 1 ? 'manches' : 'manche' },
    { v: s ? s.v : '—', l: s ? `${s.v > 1 ? 'victoires d’affilée' : 'victoire d’affilée'} · ${esc(names[s.i])}` : 'victoires d’affilée' }];
}

/** Les tuiles. `on` : le gagnant touché ; `won` : les victoires déjà acquises ; `p` : « ed » quand on corrige une manche. */
export function winnerTiles({ names, won = null, on, act, p = '' }) {
  return `<section class="section"><h2 class="role-h">Qui gagne la manche\u202f?</h2>
    <div class="crew win-pick ${names.length === 2 || names.length === 4 || names.some(n => n.length > 10) ? 'wide' : ''}" role="group" aria-label="Gagnant de la manche">${names.map((n, i) =>
    `<button class="crew-b ${i === on ? 'on' : ''}" data-key="w${i}" data-act="${act}" data-p="${p}" data-i="${i}" aria-pressed="${i === on}">${avatar(n)}<span>${esc(n)}</span>${won ? `<span class="crew-s">${plural(won[i], 'victoire', 'victoires')}</span>` : ''}</button>`).join('')}</div></section>`;
}
export const winnerBar = (names, on, id, act) => footer(on === null ? { ok: false, miss: 'Qui a gagné\u202f?' } : { ok: true, miss: ' ' }, { id, act, label: on === null ? '' : `Valider · ${esc(names[on])} gagne` });
export const winnerStatus = (R, names) => (checkRound(R, names.length).ok ? { ok: true, html: `${icon('check', 18)}<span>${esc(names[R.win])} gagne la manche</span>` }
  : { ok: false, html: `${icon('alert', 18)}<span>Touchez le gagnant de la manche</span>` });

/** La fin commune des écrans « qui gagne » : les victoires de chacun avant la manche `upto`. */
export const wonIn = (game, upto) => wonBy(game.rounds.slice(0, upto), game.playerIds.length);

/** Quand s'arrête une partie qui se compte en victoires. */
export const END = { key: 'end', label: 'Victoires pour gagner', type: 'choice', prominent: true, def: 'free',
  choices: [['free', 'Libre'], ['w3', '3'], ['w5', '5'], ['w10', '10']],
  desc: o => (goalOf(o) ? `Le premier à ${goalOf(o)} victoires gagne la partie.` : 'Vous arrêtez quand vous voulez, avec « Terminer la partie ».') };
export const goalOf = o => ({ w3: 3, w5: 5, w10: 10 })[o.end] || 0;
export function winProgress(goal, cur, won) {
  const max = Math.max(0, ...won);
  return goal ? { total: goal, ratio: Math.min(1, max / goal), label: `Manche ${cur + 1} · ${max} / ${goal} victoires` } : { total: null, ratio: null, label: `Manche ${cur + 1}` };
}

/** Un jeu entier où l'on ne note que le gagnant. `extra(game)` : ce qui s'ajoute sous les tuiles et sous le classement. */
export function winnerGame({ id, ns, sub, extra = null, actions = () => ({}), ...rest }) {
  const count = game => game.playerIds.length;
  return {
    id, formats: [], options: [END], winner: 'highest', wins: true,
    players: { min: 2, max: 10 },
    unit: victories,
    manualEnd: game => !goalOf(game.options),
    defaultOptions() { return { end: 'free' }; },
    visibleOptions() { return [END]; },
    optionsSummary() { return ''; },
    setup(game) { game.rounds = [makeRound()]; game.cur = 0; return game; },
    prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(makeRound()); },
    isOver(game) { const goal = goalOf(game.options); return !!goal && wonIn(game, game.cur).some(v => v >= goal); },
    roundPoints(game, r) { return roundPoints(game.rounds[r], count(game)); },
    validateRound(game, R) { return checkRound(R, count(game)); },
    roundHead(game, r) { return { label: `M${r + 1}`, sub: '', long: '' }; },
    progress(game, totals) { return winProgress(goalOf(game.options), game.cur, totals || []); },
    nextLabel: game => `Manche ${game.cur + 1}`,
    endStats: (game, names) => winStats(game.rounds.map(R => R.win), names),
    ...(extra ? { rankNote: extra } : {}),
    roundScreen(api, game) {
      const R = game.rounds[game.cur], names = api.names(game);
      return {
        title: `Manche ${game.cur + 1}`, sub,
        right: `<button class="icon-btn" data-act="rules" data-game="${id}" aria-label="Règles">${icon('book')}</button>`,
        body: `${winnerTiles({ names, won: wonIn(game, game.cur), on: R.win, act: `${ns}.win` })}${extra ? extra(game) : ''}`,
        bar: winnerBar(names, R.win, `${ns}-go`, `${ns}.go`)
      };
    },
    editorBody(api, game, draft) {
      const names = api.names(game);
      return { body: winnerTiles({ names, on: draft.round.win, act: `${ns}.win`, p: 'ed' }), status: winnerStatus(draft.round, names) };
    },
    actions(api) {
      const g = () => api.game(), R = () => g().rounds[g().cur];
      return {
        [`${ns}.win`]: d => {
          if (d.p === 'ed') { api.draft().round.win = +d.i; api.editorRefresh(); return; }
          R().win = R().win === +d.i ? null : +d.i;
          api.save(); api.render();
        },
        [`${ns}.go`]: () => { if (checkRound(R(), count(g())).ok) api.finishRound(g()); else api.shake(`${ns}-go`); },
        ...actions(api)
      };
    },
    ...rest
  };
}
