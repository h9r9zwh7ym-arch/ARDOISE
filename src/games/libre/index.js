/* Module « Autre jeu » (compteur libre) pour Ardoise.
   Pour tous les jeux qui ne sont pas dans l'app : on choisit qui gagne et quand la partie
   s'arrête, puis on saisit les points de chaque manche sur un pavé calculateur
   (« 10+10+5 » pour compter des cartes, « − » pour un score négatif) ; ou, sans points, on touche qui gagne.
   Le bouton du bas mène d'un joueur au suivant, puis valide : personne n'est oublié.
   Un jeu nommé est gardé dans « Nouvelle partie » avec ses réglages. */
import * as L from './logic.js';
import { RULES_HTML } from './rules-fr.js';
import * as W from '../shared/winner.js';
import { esc, avatar, icon, num, sign, numField, setTally, tic } from '../../core/ui.js';
import { reveal, onKeyboard } from '../shared/entry.js';

const OPTIONS = [
  { key: 'name', label: 'Nom du jeu', type: 'text', prominent: true, def: '', placeholder: 'Rami, Yams, Triomino…', max: 20, models: L.MODELS },
  { key: 'count', label: 'Que noter ?', type: 'choice', prominent: true, def: 'points', choices: [['points', 'Les points'], ['wins', 'Qui gagne']],
    desc: o => (L.isWins(o) ? 'Touchez le gagnant de chaque manche, sans compter de points.' : '') },
  { key: 'winner', label: 'Qui gagne ?', type: 'choice', prominent: true, def: 'high',
    choices: [['high', 'Le plus de points'], ['low', 'Le moins de points']], when: o => !L.isWins(o),
    desc: o => (o.winner === 'low' ? 'Le plus petit total gagne (6 qui prend, Dutch, Rami…).' : 'Le plus gros total gagne.') },
  { key: 'end', label: 'Fin de la partie', type: 'choice', prominent: true, def: 'free',
    choices: [['free', 'Libre'], ['score', 'Score cible'], ['rounds', 'Manches']], when: o => !L.isWins(o),
    desc: o => ({
      free: 'Vous arrêtez quand vous voulez, avec « Terminer la partie ».',
      score: 'La partie s’arrête à la fin de la manche où quelqu’un atteint ce score :',
      rounds: 'La partie s’arrête après ce nombre de manches :'
    })[o.end] },
  { key: 'target', label: 'Score à atteindre', type: 'number', prominent: true, def: 100, presets: [50, 100, 500, 1000], when: o => !L.isWins(o) && o.end === 'score' },
  { key: 'end', label: 'Fin de la partie', type: 'choice', prominent: true, def: 'free',
    choices: [['free', 'Libre'], ['score', 'Victoires'], ['rounds', 'Manches']], when: L.isWins,
    desc: o => ({ free: 'Vous arrêtez quand vous voulez, avec « Terminer la partie ».', score: 'Le premier à ce nombre de victoires gagne la partie :', rounds: 'La partie s’arrête après ce nombre de manches :' })[o.end] },
  { key: 'goal', label: 'Victoires à atteindre', type: 'number', prominent: true, def: 5, presets: [2, 3, 5, 10], max: 99, when: o => L.isWins(o) && o.end === 'score' },
  { key: 'rounds', label: 'Nombre de manches', type: 'number', prominent: true, def: 10, presets: [3, 5, 10, 20], max: 99, when: o => o.end === 'rounds' },
  { key: 'zeroSum', label: 'Manches à somme nulle', type: 'toggle', def: false, when: o => !L.isWins(o),
    desc: () => 'Tarot, Rummikub… : les points d’une manche s’annulent. L’app vérifie que le total fait 0 et propose de compléter le dernier score.' },
  { key: 'exact', label: 'Score exact', type: 'toggle', def: false, when: o => !L.isWins(o) && o.end === 'score' && o.winner !== 'low',
    desc: o => `Comme au Mölkky : qui dépasse ${num(L.cleanOptions(o).target)} retombe à ${num(L.fallTo(L.cleanOptions(o)))}.` }
];

const valueStr = v => (typeof v === 'number' ? String(v) : '');

/* ═══════════ Saisie de la manche en cours ═══════════ */
// Case active et saisie en cours (non enregistrées : seule la valeur l'est, à chaque touche)
let entry = null;
function entryFor(game) {
  const key = `${game.id}:${game.cur}`, R = game.rounds[game.cur];
  if (!entry || entry.key !== key || entry.i >= R.pts.length) {
    const i = Math.max(0, R.pts.findIndex(v => v === null));
    entry = { key, i, expr: valueStr(R.pts[i]), fresh: true };
  }
  return entry;
}

const subOf = (total, v, o) => {
  if (typeof v !== 'number' || !v) return `Total ${num(total)}`;
  const to = L.after(total, v, o);
  return `${to === total + v ? `Total ${num(total)}` : 'Dépassé'} → <b>${num(to)}</b>`;
};
/**
 * Contenu d'une case : la valeur en grand, le calcul en petit au-dessus (« 10 + 10 + 5 »).
 * Case active : un curseur clignote ; juste après l'avoir choisie (fresh), la valeur est
 * « sélectionnée » : un chiffre la remplace, un opérateur la prolonge.
 */
function cellOf(expr, on, fresh = false) {
  const v = L.evalExpr(expr);
  const big = v === null ? (expr === '-' ? '−' : '') : num(v);
  let calc = on && /\d[+-]/.test(expr) ? L.showExpr(expr) : '';
  if (calc.length > 18) calc = `…${calc.slice(-17)}`;
  const cls = !big ? 'ph' : on && fresh ? 'sel' : '';
  return `${calc ? `<small>${calc}</small>` : ''}<b class="${cls}">${big || (on ? '' : '—')}</b>`;
}

function statusOf(game, R) {
  const sum = L.roundSum(R), any = R.pts.some(v => typeof v === 'number');
  if (game.options.zeroSum) {
    const b = L.balanceFor(R, entry ? entry.i : 0) ?? 0;
    if (any && sum === 0 && !R.pts.includes(null)) return { ok: true, html: `${icon('check', 18)}<span>Manche équilibrée</span>` };
    const fill = any && R.pts[entry.i] !== b && !R.pts.some((v, k) => v === null && k !== entry.i) ? `<button class="chip on" data-act="li.balance">Compléter : ${b ? sign(b) : 0}</button>` : '';
    return { ok: !any, html: `<span>Total : ${sum ? sign(sum) : 0}</span>${fill}` };
  }
  const rest = any && R.pts.includes(null) ? `<button class="chip" data-act="li.rest">${R.pts.filter(v => v === null).length > 1 ? 'Les autres à 0' : 'Le dernier à 0'}</button>` : '';
  return { ok: true, html: any ? `<span>Total : ${num(sum)}</span>${rest}` : '<span>Tapez les points, ou touchez un autre joueur</span>' };
}
/** Ce que fait le bouton du bas : dire qui manque, mener au joueur suivant sans score, puis valider. */
function goOf(game, names) {
  const { pts } = game.rounds[game.cur], n = pts.length, i = entry.i;
  if (pts[i] === null) return { label: `Points de ${esc(names[i])}\u202f?` };
  const to = Array.from({ length: n }, (_, k) => (i + 1 + k) % n).find(k => pts[k] === null);
  if (to !== undefined) return { ok: true, to, label: `Suivant · ${esc(names[to])}` };
  return L.checkRound(game.rounds[game.cur], game.options).ok ? { ok: true, end: true, label: 'Valider la manche' } : { label: 'La manche doit faire 0' };
}

const key = (k, label, aria = '', cls = '') =>
  `<button class="kp-k ${cls}" data-act="li.key" data-k="${k}" ${aria ? `aria-label="${aria}"` : ''}>${label}${tic()}</button>`;
const KEYPAD = `<div class="kp" id="kp" role="group" aria-label="Pavé numérique">
    ${key('1', '1')}${key('2', '2')}${key('3', '3')}${key('back', icon('backspace', 24), 'Effacer', 'op')}
    ${key('4', '4')}${key('5', '5')}${key('6', '6')}${key('-', '−', 'Moins', 'op')}
    ${key('7', '7')}${key('8', '8')}${key('9', '9')}${key('+', '+', 'Plus', 'op')}
    ${key('neg', '±', 'Changer le signe', 'op')}${key('0', '0', '', 'zero')}
  </div>`;

function endLabel(game) {
  const o = game.options;
  if (L.isWins(o)) return o.end === 'score' ? `premier à ${num(o.goal)}` : o.end === 'rounds' ? `${num(o.rounds)} manches` : '';
  if (o.end === 'score') return `fin à ${num(o.target)} points`;
  if (o.end === 'rounds') return `${num(o.rounds)} manches`;
  return '';
}

function roundScreen(api, game) {
  const names = api.names(game), head = {
    title: `Manche ${game.cur + 1}`,
    sub: [esc(game.options.name || 'Autre jeu'), endLabel(game)].filter(Boolean).join(' · '),
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`
  }, R = game.rounds[game.cur];
  if (L.isWins(game.options)) return { ...head, body: W.winnerTiles({ names, won: W.wonIn(game, game.cur), on: R.win, act: 'li.win' }), bar: W.winnerBar(names, R.win, 'li-go', 'li.validate') };
  const t = api.totals(game), e = entryFor(game), st = statusOf(game, R), go = goOf(game, names);
  const rows = names.map((n, i) => {
    const on = i === e.i;
    return `<li><button class="kp-row ${on ? 'on' : ''}" data-act="li.sel" data-i="${i}" aria-pressed="${on}" aria-label="${esc(n)}">
      ${avatar(n)}<span class="row-txt"><span class="row-t">${esc(n)}</span><span class="row-s" id="li-s${i}">${subOf(t[i], R.pts[i], game.options)}</span></span>
      <span class="kp-cell" id="li-c${i}">${cellOf(on ? e.expr : valueStr(R.pts[i]), on, on && e.fresh)}</span></button></li>`;
  }).join('');
  return {
    ...head,
    body: `<ul class="card list kp-list">${rows}</ul><span class="sr" id="li-live" aria-live="polite"></span>`,
    bar: `<div class="kp-st ${st.ok ? '' : 'ko'}" id="li-st" role="status">${st.html}</div>${KEYPAD}
      <button class="btn btn-primary ${go.ok ? '' : 'todo'}" id="li-go" data-act="li.go">${go.label}${tic()}</button>`,
    after: () => reveal(document.querySelector('.kp-row.on'), false)
  };
}

/* ═══════════ Modification d'une manche validée (clavier du téléphone) ═══════════ */
function edStatus(game, R) {
  const c = L.checkRound(R, game.options);
  if (!c.ok) return { ok: false, html: `${icon('alert', 18)}<span>${c.msg}</span>` };
  return { ok: true, html: `${icon('check', 18)}<span>${game.options.zeroSum ? 'Manche équilibrée' : `Total de la manche : ${num(L.roundSum(R))}`}</span>` };
}
function editorBody(api, game, draft) {
  const names = api.names(game);
  if (L.isWins(game.options)) return { body: W.winnerTiles({ names, on: draft.round.win, act: 'li.win', p: 'ed' }), status: W.winnerStatus(draft.round, names) };
  return {
    body: `<ul class="card list">${names.map((n, i) => `<li class="prow"><div class="prow-main">${avatar(n)}
        <div class="prow-txt"><span class="prow-n">${esc(n)}</span><span class="prow-s" id="li-eds${i}">Total ${num(draft.after[i])}</span></div>
        ${numField({ id: `li-ed${i}`, value: valueStr(draft.round.pts[i]), input: 'li.edv', enter: 'li.ednext', data: { i }, label: `Points de ${n}`, signed: true, signAct: 'li.edsign' })}
      </div></li>`).join('')}</ul>`,
    status: edStatus(game, draft.round)
  };
}

/* ═══════════ Le module ═══════════ */
export default {
  id: 'libre',
  icon: 'tally',
  name: 'Autre jeu',
  tagline: 'Compteur libre, pour tout jeu',
  players: { min: 1, max: 12 },
  wins: game => L.isWins(game.options),
  unit: (n, game) => (game && L.isWins(game.options) ? W.victories(n) : Math.abs(n) > 1 ? 'points' : 'point'),
  winner: game => (game.options.winner === 'low' && !L.isWins(game.options) ? 'lowest' : 'highest'),
  formats: [],
  options: OPTIONS,
  optionsSub: 'Pour les jeux qui en ont besoin',
  rulesHtml: RULES_HTML,
  manualEnd: true,
  /** Nom affiché d'une partie : celui choisi par les joueurs. */
  title: game => (game.options && game.options.name) || 'Autre jeu',
  /** Les statistiques et l'historique séparent les jeux par leur nom. */
  statKey: game => `libre:${String((game.options && game.options.name) || '').toLowerCase()}`,
  /** Résumé d'un jeu enregistré, sous son nom dans « Nouvelle partie ». */
  describe(o) {
    const c = L.cleanOptions(o);
    if (L.isWins(c)) return ['On note qui gagne', endLabel({ options: c })].filter(Boolean).join(' · ');
    return [c.winner === 'low' ? 'Le moins de points gagne' : 'Le plus de points gagne',
      c.end === 'score' ? `fin à ${num(c.target)}` : c.end === 'rounds' ? `${num(c.rounds)} manches` : '',
      c.zeroSum ? 'somme nulle' : '', L.isExact(c) ? 'score exact' : ''].filter(Boolean).join(' · ');
  },

  defaultOptions() { return { ...L.DEFAULTS }; },
  visibleOptions(o) { return OPTIONS.filter(d => !d.when || d.when(o)); },
  optionsSummary(o) { return [o.zeroSum && 'Manches à somme nulle', L.isExact(o) && 'Score exact'].filter(Boolean).join(' · ') || 'Aucune variante'; },

  setup(game) {
    game.options = L.cleanOptions(game.options);
    game.rounds = []; game.cur = 0; this.prepareRound(game);
    return game;
  },
  prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(L.isWins(game.options) ? W.makeRound() : L.makeRound(game.playerIds.length)); },
  isOver(game) {
    const n = Math.min(game.cur, game.rounds.length), t = game.playerIds.map(() => 0), o = game.options;
    for (let r = 0; r < n; r++) this.roundPoints(game, r).forEach((p, i) => { t[i] += p; });
    return L.isOver(L.isWins(o) ? { ...o, target: o.goal } : o, t, n);
  },
  roundPoints(game, r) { return L.isWins(game.options) ? W.roundPoints(game.rounds[r], game.playerIds.length) : L.pointsAt(game.rounds, r, game.options); },
  validateRound(game, R) { return L.isWins(game.options) ? W.checkRound(R, game.playerIds.length) : L.checkRound(R, game.options); },
  roundHead(game, r) { return { label: `M${r + 1}`, sub: '', long: '' }; },
  progress(game, totals) {
    const o = game.options, k = game.cur + 1;
    if (o.end === 'rounds') return { total: o.rounds, label: `Manche ${Math.min(k, o.rounds)} sur ${num(o.rounds)}` };
    if (L.isWins(o)) return W.winProgress(o.end === 'score' ? o.goal : 0, game.cur, totals || []);
    if (o.end === 'score') {
      const max = totals && totals.length ? Math.max(0, ...totals) : 0;
      return { total: o.target, ratio: Math.min(1, max / o.target), label: `Manche ${k} · ${num(max)} / ${num(o.target)} points` };
    }
    return { total: null, ratio: null, label: `Manche ${k}` };
  },
  nextLabel: game => `Manche ${game.cur + 1}`,
  endStats(game, names) {
    if (L.isWins(game.options)) return W.winStats(game.rounds.map(R => R.win), names);
    const s = L.stats(game.rounds, names.length, game.options.winner === 'low'), n = game.rounds.length;
    const w = s.most === null ? 0 : s.won[s.most];
    return [
      { v: n, l: n > 1 ? 'manches' : 'manche' },
      { v: s.best ? num(s.best.v) : '—', l: s.best ? `meilleure manche · ${esc(names[s.best.i])}` : 'meilleure manche' },
      { v: w, l: `${w > 1 ? 'manches remportées' : 'manche remportée'}${s.most === null ? '' : ` · ${esc(names[s.most])}`}` }
    ];
  },

  roundScreen,
  editorBody,

  actions(api) {
    const g = () => api.game();
    const R = () => g().rounds[g().cur];
    const live = msg => { const el = document.getElementById('li-live'); if (el) el.textContent = msg; };
    // mise à jour ciblée : pas de redessin complet à chaque touche
    const patch = () => {
      const game = g(), round = R(), i = entry.i, t = api.totals(game);
      const c = document.getElementById(`li-c${i}`), s = document.getElementById(`li-s${i}`), st = document.getElementById('li-st');
      if (c) c.innerHTML = cellOf(entry.expr, true, entry.fresh);
      if (s) s.innerHTML = subOf(t[i], round.pts[i], game.options);
      if (st) { const x = statusOf(game, round); st.className = `kp-st ${x.ok ? '' : 'ko'}`; st.innerHTML = x.html; }
      const b = document.getElementById('li-go'), go = goOf(game, api.names(game));
      if (b) { b.classList.toggle('todo', !go.ok); b.innerHTML = go.label + tic(); }
    };
    const select = i => {
      const game = g(), round = R(), prev = entry.i, n = round.pts.length;
      entry.i = ((i % n) + n) % n; entry.fresh = true; entry.expr = valueStr(round.pts[entry.i]);
      document.querySelectorAll('.kp-row').forEach(b => {
        const on = +b.dataset.i === entry.i;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      });
      const pc = document.getElementById(`li-c${prev}`);
      if (pc) pc.innerHTML = cellOf(valueStr(round.pts[prev]), false);
      patch();
      reveal(document.querySelector(`.kp-row[data-i="${entry.i}"]`));
      live(api.names(game)[entry.i]);
    };
    const act = {
      key: k => {
        const game = g(); if (!document.getElementById('kp')) return;
        entryFor(game);
        entry.expr = L.press(entry.expr, k, entry.fresh); entry.fresh = false;
        R().pts[entry.i] = L.evalExpr(entry.expr);
        api.save(); patch();
        const c = document.getElementById(`li-c${entry.i}`);
        if (c) { c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick'); }
      },
      next: () => { entryFor(g()); select(entry.i + 1); },
      go: () => {
        const game = g(); entryFor(game);
        const go = goOf(game, api.names(game));
        if (!go.ok) api.shake('li-go');
        else if (go.end) { entry = null; api.finishRound(game); }
        else select(go.to);
      },
      prev: () => { entryFor(g()); select(entry.i - 1); }
    };
    // clavier physique (iPad, ordinateur) : chiffres, + − , Retour arrière, Entrée = le bouton du bas
    onKeyboard('kp', key => {
      const k = /^\d$/.test(key) ? key : { Backspace: 'back', Delete: 'back', '-': '-', '+': '+' }[key];
      if (k) act.key(k);
      else if (key === 'Enter') act.go();
      else if (key === 'ArrowDown') act.next();
      else if (key === 'ArrowUp') act.prev();
      else return false;
      return true;
    });
    // édition d'une manche validée
    const edPatch = () => {
      const game = g(), d = api.draft(); if (!d) return;
      d.after = api.previewTotals(game, d.r, d.round);
      d.after.forEach((v, i) => { const el = document.getElementById(`li-eds${i}`); if (el) el.textContent = `Total ${num(v)}`; });
      setTally(document.getElementById('ed-tally'), edStatus(game, d.round));
    };
    return {
      'li.key': d => act.key(d.k),
      'li.go': () => act.go(),
      'li.win': d => {
        if (d.p === 'ed') { api.draft().round.win = +d.i; api.editorRefresh(); return; }
        R().win = R().win === +d.i ? null : +d.i;
        api.save(); api.render();
      },
      'li.rest': () => {
        entryFor(g());
        R().pts = R().pts.map(v => v ?? 0);
        entry.expr = valueStr(R().pts[entry.i]); entry.fresh = true;
        api.save(); api.render();
      },
      'li.sel': d => { entryFor(g()); if (+d.i === entry.i) return; select(+d.i); },
      'li.balance': () => {
        const round = R(), b = L.balanceFor(round, entry.i) ?? 0;
        round.pts[entry.i] = b; entry.expr = String(b); entry.fresh = true;
        api.save(); patch();
      },
      'li.validate': () => {
        if (W.checkRound(R(), g().playerIds.length).ok) api.finishRound(g()); else api.shake('li-go');
      },
      'li.edv': (value, el) => {
        const v = String(value).trim().replace('−', '-');
        api.draft().round.pts[+el.dataset.i] = /^-?\d+$/.test(v) ? parseInt(v, 10) : null;
        edPatch();
      },
      'li.ednext': (value, el) => {
        const next = document.getElementById(`li-ed${+el.dataset.i + 1}`);
        if (next) next.focus(); else el.blur();
      },
      'li.edsign': d => {
        const pts = api.draft().round.pts, i = +d.i, v = pts[i];
        const el = document.getElementById(`li-ed${i}`);
        if (typeof v === 'number') { pts[i] = -v; if (el) el.value = String(-v); edPatch(); }
        else if (el) { el.value = '-'; el.focus(); }
      }
    };
  }
};
