/* Module « Fléchettes » pour Ardoise.
   Deux façons de noter : le décompte (301, 501, 701), où l'on tape le total de chaque volée et l'app soustrait ;
   ou « Qui gagne », où l'on touche le gagnant de chaque manche. */
import * as F from './scoring.js';
import * as W from '../shared/winner.js';
import { RULES_HTML } from './rules-fr.js';
import { evalExpr, showExpr, press } from '../libre/logic.js';
import { esc, num, avatar, icon, numField, plural, setTally, tic } from '../../core/ui.js';
import { reveal, onKeyboard } from '../shared/entry.js';

const isWins = o => o.mode === 'wins', startOf = game => +game.options.start || 501, isDouble = game => game.options.out === 'double';
const OPTIONS = [
  { key: 'mode', label: 'Que noter ?', type: 'choice', prominent: true, def: 'points', choices: [['points', 'Les points'], ['wins', 'Qui gagne']],
    desc: o => (isWins(o) ? 'Touchez le gagnant de chaque manche, quel que soit le jeu.' : 'Tapez le total de chaque volée, l’app fait la soustraction.') },
  { key: 'start', label: 'Départ', type: 'choice', prominent: true, def: '501', choices: [['301', '301'], ['501', '501'], ['701', '701']], when: o => !isWins(o) },
  { key: 'out', label: 'Pour finir', type: 'choice', prominent: true, def: 'any', choices: [['any', 'Zéro tout juste'], ['double', 'Sur un double']], when: o => !isWins(o),
    desc: o => (o.out === 'double' ? 'La dernière fléchette doit toucher un double. Laisser 1, c’est dépassé.' : 'N’importe quelle fléchette peut finir.') },
  { ...W.END, when: isWins }
];
const all = (game, upto = game.rounds.length) => F.playAll(game.rounds.slice(0, upto), startOf(game), isDouble(game), game.playerIds.length);

/** Volées jouées jusqu'à la victoire. */
const volleys = game => { const { won } = all(game); return won ? won.r + 1 : game.rounds.length; };

/* ═══════════ La volée en cours ═══════════ */
let entry = null;   // case active et saisie (« 20+20+5 ») ; seul le total est enregistré, à chaque touche
const text = v => (typeof v === 'number' ? String(v) : '');
function entryFor(game) {
  const key = `${game.id}:${game.cur}`, { v } = game.rounds[game.cur];
  if (!entry || entry.key !== key || entry.i >= v.length) {
    const i = Math.max(0, v.indexOf(null));
    entry = { key, i, expr: text(v[i]), fresh: true };
  }
  return entry;
}
/** Où en est chacun dans cette volée, et ce que fait le bouton du bas. */
function stateOf(game, names) {
  const { v } = game.rounds[game.cur], before = all(game, game.cur), n = v.length, i = entry.i;
  const now = v.map((x, k) => ({ ...F.throwAt(before.left[k], x, isDouble(game)), bad: x !== null && !F.possible(x) }));
  const bad = now.findIndex(x => x.bad), won = now.findIndex(x => x.won && !x.bad), next = Array.from({ length: n }, (_, k) => (i + 1 + k) % n).find(k => v[k] === null);
  const due = won >= 0 ? v.slice(0, won).indexOf(null) : -1;
  const go = bad >= 0 ? { label: 'Volée impossible' } : due >= 0 ? (due === i ? { label: `Volée de ${esc(names[due])}\u202f?` } : { ok: true, to: due, label: `Au tour de ${esc(names[due])}` })
    : won >= 0 ? { ok: true, end: true, label: `${esc(names[won])} gagne\u202f!` }
      : v[i] === null ? { label: `Volée de ${esc(names[i])}\u202f?` }
        : next === undefined ? { ok: true, round: true, label: 'Volée suivante' } : { ok: true, to: next, label: `Au tour de ${esc(names[next])}` };
  return { before, now, go };
}
const key = (k, label, cls = '', aria = '') => `<button class="kp-k ${cls}" data-act="fl.key" data-k="${k}" ${aria ? `aria-label="${aria}"` : ''}>${label}${tic()}</button>`;
const KEYPAD = `<div class="kp" id="fl-kp" role="group" aria-label="Pavé numérique">${key(1, 1)}${key(2, 2)}${key(3, 3)}${key('back', icon('backspace', 24), 'op', 'Effacer')}
  ${key(4, 4)}${key(5, 5)}${key(6, 6)}${key('+', '+', 'op', 'Plus')}${key(7, 7)}${key(8, 8)}${key(9, 9)}${key('miss', 'Raté', 'op word tall')}${key(0, 0, 'zero')}</div>`;

function dartScreen(api, game) {
  const names = api.names(game), e = entryFor(game), { v } = game.rounds[game.cur], { before, now, go } = stateOf(game, names);
  const rows = names.map((n, i) => {
    const on = i === e.i, x = now[i], expr = on ? e.expr : text(v[i]), avg = F.average(game.rounds.slice(0, game.cur), before.pts, i);
    const sub = x.bad ? '<b class="neg">Impossible en 3 fléchettes</b>' : x.bust ? '<b class="neg">Dépassé, volée annulée</b>' : x.won ? '<b class="pos">Zéro tout juste</b>'
      : on && /\d\+/.test(expr) ? showExpr(expr) : avg === null ? (i ? '' : 'Commence') : `Moyenne ${num(avg)}`;
    return `<li><button class="kp-row ${on ? 'on' : ''}" data-act="fl.sel" data-i="${i}" aria-pressed="${on}">
      <span class="row-txt"><span class="row-t">${esc(n)}</span><span class="row-s">${sub}</span></span>
      <span class="dart-left ${x.won ? 'pos' : ''}"><small>Reste</small><b>${x.bad ? before.left[i] : x.left}</b></span>
      <span class="kp-cell"><b class="${!expr ? 'ph' : on && e.fresh ? 'sel' : ''}">${expr ? evalExpr(expr) : on ? '' : '—'}</b></span></button></li>`;
  }).join('');
  return {
    title: `Volée ${game.cur + 1}`, sub: `${startOf(game)} · ${isDouble(game) ? 'finir sur un double' : 'zéro tout juste'}`,
    right: `<button class="icon-btn" data-act="rules" data-game="flechettes" aria-label="Règles">${icon('book')}</button>`,
    body: `<ul class="card list kp-list tight darts">${rows}</ul>`,
    bar: `${KEYPAD}<button class="btn btn-primary ${go.ok ? '' : 'todo'}" id="fl-go" data-act="fl.go">${go.label}${tic()}</button>`,
    after: () => reveal(document.querySelector('.kp-row.on'), false)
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

/* ═══════════ Corriger une volée ═══════════ */
const edCheck = (game, d) => F.checkRound(game.rounds.map((R, r) => (r === d.r ? d.round : R)), d.r, startOf(game), isDouble(game));
const edStatus = (game, d) => { const c = edCheck(game, d); return { ok: c.ok, html: `${icon(c.ok ? 'check' : 'alert', 18)}<span>${c.ok ? 'Volées complètes' : c.msg}</span>` }; };
function editorBody(api, game, draft) {
  const names = api.names(game);
  if (isWins(game.options)) return { body: W.winnerTiles({ names, on: draft.round.win, act: 'fl.win', p: 'ed' }), status: W.winnerStatus(draft.round, names) };
  return {
    body: `<ul class="card list">${names.map((n, i) => `<li class="prow"><div class="prow-main">${avatar(n)}
      <div class="prow-txt"><span class="prow-n">${esc(n)}</span><span class="prow-s" id="fl-eds${i}">Reste ${draft.after[i]}</span></div>
      ${numField({ id: `fl-ed${i}`, value: text(draft.round.v[i]), input: 'fl.edv', enter: 'fl.ednext', data: { i }, label: `Volée de ${n}` })}</div></li>`).join('')}</ul>`,
    status: edStatus(game, draft)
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
    const select = i => { entry.i = i; entry.expr = text(R().v[i]); entry.fresh = true; };
    const act = {
      key: k => {
        const e = entryFor(g());
        if (k === 'miss') { e.expr = '0'; e.fresh = true; }
        else { e.expr = press(e.expr, k, e.fresh); e.fresh = false; }
        R().v[e.i] = evalExpr(e.expr);
        changed();
      },
      sel: i => { if (i !== entryFor(g()).i) { select(i); api.render(); } },
      go: () => {
        const game = g(); entryFor(game);
        const { go } = stateOf(game, api.names(game));
        if (!go.ok) api.shake('fl-go');
        else if (go.end) { const { won } = all(game, game.cur + 1); R().v = R().v.map((x, i) => (i > won.i ? null : x)); entry = null; api.finishRound(game); }
        // on reste à la cible : le classement est derrière la flèche de retour
        else if (go.round) { entry = null; game.cur++; game.rounds.length = game.cur; game.rounds.push(F.makeRound(game.playerIds.length)); changed(); }
        else act.sel(go.to);
      }
    };
    onKeyboard('fl-kp', k => {
      const x = /^\d$/.test(k) ? k : { Backspace: 'back', Delete: 'back', '+': '+' }[k], n = R().v.length;
      if (x) act.key(x);
      else if (k === 'Enter') act.go();
      else if (k === 'ArrowDown' || k === 'ArrowUp') act.sel((entryFor(g()).i + (k === 'ArrowDown' ? 1 : n - 1)) % n);
      else return false;
      return true;
    });
    return {
      'fl.key': d => act.key(d.k),
      'fl.sel': d => act.sel(+d.i),
      'fl.go': () => act.go(),
      'fl.win': d => {
        if (d.p === 'ed') { api.draft().round.win = +d.i; api.editorRefresh(); return; }
        R().win = R().win === +d.i ? null : +d.i; changed();
      },
      'fl.win.go': () => { if (W.checkRound(R(), g().playerIds.length).ok) api.finishRound(g()); else api.shake('fl-go'); },
      'fl.edv': (value, el) => {
        const d = api.draft(), game = g(), s = String(value).trim();
        d.round.v[+el.dataset.i] = /^\d+$/.test(s) ? parseInt(s, 10) : null;
        d.after = api.previewTotals(game, d.r, d.round);
        d.after.forEach((v, i) => { const x = document.getElementById(`fl-eds${i}`); if (x) x.textContent = `Reste ${v}`; });
        setTally(document.getElementById('ed-tally'), edStatus(game, d));
      },
      'fl.ednext': (value, el) => { const next = document.getElementById(`fl-ed${+el.dataset.i + 1}`); if (next) next.focus(); else el.blur(); }
    };
  }
};
