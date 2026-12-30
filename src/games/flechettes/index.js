/* Module « Fléchettes » pour Ardoise.
   Deux façons de noter : le décompte (301, 501, 701), où l'on touche chaque fléchette (« 8 », « 20 », « T20 ») : l'app
   soustrait, passe au joueur suivant et dit comment finir ; ou « Qui gagne », où l'on touche le gagnant de chaque manche. */
import * as F from './scoring.js';
import * as W from '../shared/winner.js';
import { RULES_HTML } from './rules-fr.js';
import { esc, num, avatar, icon, plural, tic, buzz } from '../../core/ui.js';

const isWins = o => o.mode === 'wins', startOf = game => +game.options.start || 501, isDouble = game => game.options.out === 'double';
const OPTIONS = [
  { key: 'mode', label: 'Que noter ?', type: 'choice', prominent: true, def: 'points', choices: [['points', 'Les points'], ['wins', 'Qui gagne']],
    desc: o => (isWins(o) ? 'Touchez le gagnant de chaque manche, quel que soit le jeu.' : 'Touchez chaque fléchette : l’app compte, passe au suivant et dit comment finir.') },
  { key: 'start', label: 'Départ', type: 'choice', prominent: true, def: '501', choices: [['301', '301'], ['501', '501'], ['701', '701']], when: o => !isWins(o) },
  { key: 'out', label: 'Pour finir', type: 'choice', prominent: true, def: 'any', choices: [['any', 'Zéro tout juste'], ['double', 'Sur un double']], when: o => !isWins(o),
    desc: o => (o.out === 'double' ? 'La dernière fléchette doit toucher un double. Laisser 1, c’est dépassé.' : 'N’importe quelle fléchette peut finir.') },
  { ...W.END, when: isWins }
];
const all = (game, upto = game.rounds.length) => F.playAll(game.rounds.slice(0, upto), startOf(game), isDouble(game), game.playerIds.length);

/** Volées jouées jusqu'à la victoire. */
const volleys = game => { const { won } = all(game); return won ? won.r + 1 : game.rounds.length; };

/* ═══════════ La volée en cours ═══════════ */
let mult = '';   // « D » ou « T » : la prochaine fléchette est un double, un triple ; ne vaut que pour elle
const dart = c => `<b class="dart-c">${F.labelOf(c)}</b>`;
const said = d => d.map(F.labelOf).join(' · ');

/** La cible au doigt : 1 à 20, avec Double et Triple au-dessus. `ed` : dans la correction d'une volée. */
function dartPad({ ed = false, back = true } = {}) {
  const act = ed ? 'fl.ed' : 'fl.key';
  const key = (k, label, cls = '', off = false, aria = '') => `<button class="kp-k ${cls}" data-act="${act}" data-k="${k}" ${off ? 'disabled' : ''} ${aria ? `aria-label="${aria}"` : ''}>${label}${tic()}</button>`;
  const arm = (m, label) => `<button class="kp-k op word w4 ${mult === m ? 'armed' : ''}" data-act="fl.mult" data-k="${m}" data-p="${ed ? 'ed' : ''}" aria-pressed="${mult === m}">${label}${tic()}</button>`;
  return `<div class="kp dpad" role="group" aria-label="Fléchettes">${arm('D', 'Double')}${arm('T', 'Triple')}
    <button class="kp-k op" data-act="${ed ? 'fl.edback' : 'fl.undo'}" aria-label="Annuler la dernière fléchette" ${back ? '' : 'disabled'}>${icon('undo', 24)}${tic()}</button>
    ${Array.from({ length: 20 }, (_, k) => key(`${mult}${k + 1}`, `${mult}${k + 1}`, mult ? 'multi' : '')).join('')}
    ${key('0', 'Raté', 'op word w4', !!mult)}${key('25', '25', 'w3', !!mult)}${key('D25', '50', 'w3', !!mult, '50, plein centre')}</div>`;
}
/** Comment finir, ou comment préparer la fin. */
function adviceHtml(left, darts, double) {
  const a = F.advice(left, darts, double);
  if (!a) return `<span>Fin possible à partir de ${F.reach(double)}</span>`;
  return a.path ? `<span>Pour finir</span>${a.path.map(dart).join('')}` : `<span>Visez</span>${dart(a.aim)}<span>pour laisser ${a.left}</span>`;
}

function dartScreen(api, game) {
  const names = api.names(game), n = names.length, double = isDouble(game), R = game.rounds[game.cur], before = all(game, game.cur).left;
  const turn = F.turnIn(R, before, double), last = R.d.reduce((m, d, i) => (d.length ? i : m), 0), i = turn ?? last;
  const t = F.volley(before[i], R.d[i], double), prev = game.rounds[game.cur - 1], old = prev && all(game, game.cur - 1).left;
  // les autres, dans l'ordre où ils vont lancer : le suivant est toujours en haut, celui qui vient de lancer en bas
  const rows = names.map((_, k) => (i + 1 + k) % n).slice(0, -1).map(k => {
    const now = R.d[k].length, d = now ? R.d[k] : prev ? prev.d[k] : [], v = F.volley(now ? before[k] : old ? old[k] : before[k], d, double);
    return `<li class="dart-r" data-key="d${k}"><span class="dart-n">${esc(names[k])}</span>
      <span class="dart-v ${v.bust ? 'neg' : ''}">${v.bust ? 'Dépassé' : said(d)}</span><b>${F.volley(before[k], R.d[k], double).left}</b></li>`;
  }).join('');
  const slots = [0, 1, 2].map(k => `<span class="dart-s ${R.d[i][k] ? 'full' : k === R.d[i].length && turn !== null ? 'on' : ''}">${R.d[i][k] ? F.labelOf(R.d[i][k]) : ''}</span>`).join('');
  return {
    title: `Volée ${game.cur + 1}`, sub: `${startOf(game)} · ${double ? 'finir sur un double' : 'zéro tout juste'}`,
    right: `<button class="icon-btn" data-act="rules" data-game="flechettes" aria-label="Règles">${icon('book')}</button>`,
    body: `<section class="card dart-now" data-key="now"><div class="dart-h">${avatar(names[i])}<h2 role="status">${esc(names[i])}</h2><span class="dart-left"><small>Reste</small><b>${t.left}</b></span></div>
        <div class="dart-3">${slots}<span class="dart-sum"><small>Volée</small><b>${t.pts}</b></span></div>
        <p class="dart-go">${t.won ? '<span class="pos">Zéro tout juste</span>' : adviceHtml(t.left, 3 - R.d[i].length, double)}</p></section>
      ${n > 1 ? `<ul class="card list dart-list">${rows}</ul>` : ''}`,
    bar: t.won ? `<div class="dart-end"><button class="icon-btn" data-act="fl.undo" aria-label="Annuler la dernière fléchette">${icon('undo', 24)}</button>
        <button class="btn btn-primary" id="fl-go" data-act="fl.end">${esc(names[i])} gagne · Terminer${tic()}</button></div>`
      : dartPad({ back: game.cur > 0 || R.d.some(d => d.length) })
  };
}
function winScreen(api, game) {
  const R = game.rounds[game.cur], names = api.names(game);
  return {
    title: `Manche ${game.cur + 1}`, sub: 'Fléchettes',
    right: `<button class="icon-btn" data-act="rules" data-game="flechettes" aria-label="Règles">${icon('book')}</button>`,
    body: W.winnerTiles({ names, won: W.wonBy(game.rounds.slice(0, game.cur), names.length), on: R.win, act: 'fl.win' }),
    bar: W.winnerBar(names, R.win, 'fl-go', 'fl.win.go')
  };
}

/* ═══════════ Corriger une volée : on touche une fléchette, puis sa vraie valeur ═══════════ */
const edRounds = (game, d) => game.rounds.map((R, r) => (r === d.r ? d.round : R));
const edCheck = (game, d) => F.checkRound(edRounds(game, d), d.r, startOf(game), isDouble(game));
function editorBody(api, game, draft) {
  const names = api.names(game);
  if (isWins(game.options)) return { body: W.winnerTiles({ names, on: draft.round.win, act: 'fl.win', p: 'ed' }), status: W.winnerStatus(draft.round, names) };
  if (!draft.at) draft.at = { i: 0, k: 0 };
  const { at, round } = draft, c = edCheck(game, draft), { left } = F.playAll(edRounds(game, draft).slice(0, draft.r), startOf(game), isDouble(game), names.length);
  return {
    body: `<ul class="card list">${names.map((nm, i) => {
      const v = F.volley(left[i], round.d[i], isDouble(game));
      return `<li class="dart-ed"><span class="row-txt"><span class="row-t">${esc(nm)}</span><span class="row-s ${v.bust ? 'neg' : ''}">${v.bust ? `Dépassé, reste ${v.left}` : `Reste ${v.left}`}</span></span>
        ${[0, 1, 2].map(k => `<button class="dart-s ${i === at.i && k === at.k ? 'on' : ''} ${round.d[i][k] ? 'full' : ''}" data-act="fl.edsel" data-i="${i}" data-k="${k}" ${k > round.d[i].length ? 'disabled' : ''}
          aria-label="${esc(nm)}, fléchette ${k + 1}">${round.d[i][k] ? (round.d[i][k] === '0' ? '0' : F.labelOf(round.d[i][k])) : '—'}</button>`).join('')}</li>`;
    }).join('')}</ul>`,
    pad: dartPad({ ed: true, back: !!round.d[at.i].length }),
    status: { ok: c.ok, html: `${icon(c.ok ? 'check' : 'alert', 18)}<span>${c.ok ? 'Volées complètes' : c.msg}</span>` }
  };
}

/* ═══════════ Le module ═══════════ */
export default {
  id: 'flechettes',
  icon: 'target',
  name: 'Fléchettes',
  tagline: '301, 501, 701 ou qui gagne · 1 à 8 joueurs',
  players: { min: 1, max: 8 },
  formats: [],
  options: OPTIONS,
  rulesHtml: RULES_HTML,
  winner: game => (isWins(game.options) ? 'highest' : 'lowest'),
  wins: game => isWins(game.options),
  manualEnd: game => isWins(game.options) && !W.goalOf(game.options),
  noRecord: true,          // tout le monde finit à zéro : le « meilleur score » n'aurait pas de sens
  unit: W.victories,
  totalLabel: game => (isWins(game.options) ? 'Total' : 'Reste'),
  roundsLabel: (n, game) => (game && isWins(game.options) ? plural(n, 'manche', 'manches') : plural(n, 'volée', 'volées')),
  seatRow: (names, o) => (!isWins(o) && names.length > 1 ? ['Ordre de passage', `${names[0]} commence`] : null),
  seatLabel: k => (k ? '' : 'Commence'),
  /** Le résultat du gagnant : au décompte, en combien de volées (son total est toujours zéro). */
  result(game) {
    if (isWins(game.options)) return null;
    const n = volleys(game);
    return { v: n, unit: n > 1 ? 'volées' : 'volée' };
  },
  turn: game => (isWins(game.options) ? 'manche' : 'volée'),

  defaultOptions() { return { mode: 'points', start: '501', out: 'any', end: 'free' }; },
  visibleOptions(o) { return OPTIONS.filter(d => !d.when || d.when(o)); },
  optionsSummary() { return ''; },
  setup(game) { game.rounds = []; game.cur = 0; this.prepareRound(game); return game; },
  prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(isWins(game.options) ? W.makeRound() : F.makeRound(game.playerIds.length)); },
  isOver(game) {
    if (!isWins(game.options)) return !!all(game, game.cur).won;
    const goal = W.goalOf(game.options);
    return !!goal && W.wonBy(game.rounds.slice(0, game.cur), game.playerIds.length).some(v => v >= goal);
  },
  roundPoints(game, r) { return isWins(game.options) ? W.roundPoints(game.rounds[r], game.playerIds.length) : all(game).pts[r]; },
  finalize(game, t) { return isWins(game.options) ? t : t.map(v => startOf(game) - v); },
  validateRound(game, R, r = game.cur) { return isWins(game.options) ? W.checkRound(R, game.playerIds.length) : edCheck(game, { r, round: R }); },
  roundHead(game, r) { return { label: `${isWins(game.options) ? 'M' : 'V'}${r + 1}`, sub: '', long: '' }; },
  progress(game, totals) {
    if (isWins(game.options)) return W.winProgress(W.goalOf(game.options), game.cur, totals || []);
    const start = startOf(game), min = totals && totals.length ? Math.min(...totals) : start;
    return { total: start, ratio: 1 - min / start, label: `Volée ${game.cur + 1} · départ ${start}` };
  },
  nextLabel: game => `${isWins(game.options) ? 'Manche' : 'Volée'} ${game.cur + 1}`,
  endStats(game, names) {
    if (isWins(game.options)) return W.winStats(game.rounds.map(R => R.win), names);
    const { pts, won } = all(game), n = volleys(game), w = won ? won.i : 0;
    let best = { v: 0, i: w };
    pts.forEach(p => p.forEach((v, i) => { if (v > best.v) best = { v, i }; }));
    return [{ v: n, l: n > 1 ? 'volées' : 'volée' }, { v: num(F.average(game.rounds.slice(0, n), pts, w) || 0), l: `par volée · ${esc(names[w])}` }, { v: best.v, l: `meilleure volée · ${esc(names[best.i])}` }];
  },

  roundScreen: (api, game) => (isWins(game.options) ? winScreen : dartScreen)(api, game),
  editorBody,

  actions(api) {
    const g = () => api.game(), R = () => g().rounds[g().cur];
    const changed = () => { api.save(); api.render(); };
    return {
      'fl.mult': d => { mult = mult === d.k ? '' : d.k; if (d.p === 'ed') api.editorRefresh(); else api.render(); },
      'fl.key': d => {
        const game = g(), t = F.throwDart(game, d.k, startOf(game), isDouble(game));
        mult = '';
        if (!t) return;
        if (t.done) buzz(16);
        if (t.bust) api.toast(`Dépassé\u202f! ${api.names(game)[t.i]} reste à ${t.left}`);
        changed();
      },
      'fl.undo': () => { mult = ''; if (F.undoDart(g())) changed(); },
      'fl.end': () => { if (all(g()).won) api.finishRound(g()); },
      'fl.edsel': d => { mult = ''; api.draft().at = { i: +d.i, k: +d.k }; api.editorRefresh(); },
      'fl.ed': d => {
        const { at, round } = api.draft(), v = round.d[at.i];
        mult = ''; v[at.k] = d.k;
        if (at.k < 2) at.k++;
        api.editorRefresh();
      },
      'fl.edback': () => { const { at, round } = api.draft(); mult = ''; round.d[at.i].pop(); at.k = round.d[at.i].length; api.editorRefresh(); },
      'fl.win': d => {
        if (d.p === 'ed') { api.draft().round.win = +d.i; api.editorRefresh(); return; }
        R().win = R().win === +d.i ? null : +d.i; changed();
      },
      'fl.win.go': () => { if (W.checkRound(R(), g().playerIds.length).ok) api.finishRound(g()); else api.shake('fl-go'); }
    };
  }
};
