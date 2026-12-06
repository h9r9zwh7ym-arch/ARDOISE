/* Module « Autre jeu » (compteur libre) pour Ardoise.
   Pour tous les jeux qui ne sont pas dans l'app : on choisit qui gagne et quand la partie
   s'arrête, puis on saisit les points de chaque manche sur un pavé calculateur
   (« 10+10+5 » pour compter des cartes, « − » pour un score négatif, « Suivant »).
   Un jeu nommé est gardé dans « Nouvelle partie » avec ses réglages. */
import * as L from './logic.js';
import { RULES_HTML } from './rules-fr.js';
import { esc, avatar, icon, num, numField } from '../../core/ui.js';

const OPTIONS = [
  { key: 'name', label: 'Nom du jeu', type: 'text', prominent: true, def: '', placeholder: 'Tarot, Belote, Mölkky, Uno…', max: 20 },
  { key: 'winner', label: 'Qui gagne ?', type: 'choice', prominent: true, def: 'high',
    choices: [['high', 'Le plus de points'], ['low', 'Le moins de points']],
    desc: o => (o.winner === 'low' ? 'Le plus petit total gagne (Uno en pénalités, 6 qui prend, Dutch…).' : 'Le plus gros total gagne.') },
  { key: 'end', label: 'Fin de la partie', type: 'choice', prominent: true, def: 'free',
    choices: [['free', 'Libre'], ['score', 'Score cible'], ['rounds', 'Manches']],
    desc: o => ({
      free: 'Vous arrêtez quand vous voulez, avec « Terminer la partie ».',
      score: 'La partie s’arrête à la fin de la manche où quelqu’un atteint ce score :',
      rounds: 'La partie s’arrête après ce nombre de manches :'
    })[o.end] },
  { key: 'target', label: 'Score à atteindre', type: 'number', prominent: true, def: 100, presets: [50, 100, 500, 1000], when: o => o.end === 'score' },
  { key: 'rounds', label: 'Nombre de manches', type: 'number', prominent: true, def: 10, presets: [3, 5, 10, 20], max: 99, when: o => o.end === 'rounds' },
  { key: 'zeroSum', label: 'Manches à somme nulle', type: 'toggle', def: false,
    desc: () => 'Tarot, Rummikub… : les points d’une manche s’annulent. L’app vérifie que le total fait 0 et propose de compléter le dernier score.' }
];

const fmt = v => (v < 0 ? '−' : '') + num(Math.abs(v));
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v));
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

const subOf = (total, v) => (typeof v === 'number' && v !== 0 ? `Total ${fmt(total)} → <b>${fmt(total + v)}</b>` : `Total ${fmt(total)}`);
/**
 * Contenu d'une case : la valeur en grand, le calcul en petit au-dessus (« 10 + 10 + 5 »).
 * Case active : un curseur clignote ; juste après l'avoir choisie (fresh), la valeur est
 * « sélectionnée » : un chiffre la remplace, un opérateur la prolonge.
 */
function cellOf(expr, on, fresh = false) {
  const v = L.evalExpr(expr);
  const big = v === null ? (expr === '-' ? '−' : '') : fmt(v);
  let calc = on && /\d[+-]/.test(expr) ? L.showExpr(expr) : '';
  if (calc.length > 18) calc = `…${calc.slice(-17)}`;
  const cls = !big ? 'ph' : on && fresh ? 'sel' : '';
  return `${calc ? `<small>${calc}</small>` : ''}<b class="${cls}">${big || (on ? '' : '—')}</b>`;
}

function statusOf(game, R) {
  const sum = L.roundSum(R), any = R.pts.some(v => typeof v === 'number');
  if (game.options.zeroSum) {
    const b = L.balanceFor(R, entry ? entry.i : 0);
    if (any && sum === 0) return { ok: true, html: `${icon('check', 18)}<span>Manche équilibrée</span>` };
    const fill = b !== null && R.pts[entry.i] !== b ? `<button class="chip on" data-act="li.balance">Compléter : ${signed(b)}</button>` : '';
    return { ok: !any, html: `<span>Total de la manche : ${signed(sum)}</span>${fill}` };
  }
  return { ok: true, html: any ? `<span>Total de la manche : ${signed(sum)}</span>` : '<span>Touchez un joueur, tapez ses points</span>' };
}

const key = (k, label, aria = '', cls = '') =>
  `<button class="kp-k ${cls}" data-act="li.key" data-k="${k}" ${aria ? `aria-label="${aria}"` : ''}>${label}</button>`;
const KEYPAD = `<div class="kp" id="kp" role="group" aria-label="Pavé numérique">
    ${key('1', '1')}${key('2', '2')}${key('3', '3')}${key('back', icon('backspace', 24), 'Effacer', 'op')}
    ${key('4', '4')}${key('5', '5')}${key('6', '6')}${key('-', '−', 'Moins', 'op')}
    ${key('7', '7')}${key('8', '8')}${key('9', '9')}${key('+', '+', 'Plus', 'op')}
    ${key('neg', '±', 'Changer le signe', 'op')}${key('0', '0')}
    <button class="kp-k kp-next" data-act="li.next" aria-label="Joueur suivant">Suivant ${icon('down', 18)}</button>
  </div>`;

function endLabel(game) {
  const o = game.options;
  if (o.end === 'score') return `fin à ${num(o.target)} points`;
  if (o.end === 'rounds') return `${num(o.rounds)} manches`;
  return '';
}

function roundScreen(api, game) {
  const R = game.rounds[game.cur], names = api.names(game), t = api.totals(game), e = entryFor(game);
  const st = statusOf(game, R);
  const rows = names.map((n, i) => {
    const on = i === e.i;
    return `<li><button class="kp-row ${on ? 'on' : ''}" data-act="li.sel" data-i="${i}" aria-pressed="${on}" aria-label="${esc(n)}">
      ${avatar(n)}<span class="row-txt"><span class="row-t">${esc(n)}</span><span class="row-s" id="li-s${i}">${subOf(t[i], R.pts[i])}</span></span>
      <span class="kp-cell" id="li-c${i}">${cellOf(on ? e.expr : valueStr(R.pts[i]), on, on && e.fresh)}</span></button></li>`;
  }).join('');
  return {
    title: `Manche ${game.cur + 1}`,
    sub: [esc(game.options.name || 'Autre jeu'), endLabel(game)].filter(Boolean).join(' · '),
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
    body: `<ul class="card list kp-list">${rows}</ul><span class="sr" id="li-live" aria-live="polite"></span>`,
    bar: `<div class="kp-st ${st.ok ? '' : 'ko'}" id="li-st" role="status">${st.html}</div>${KEYPAD}
      <button class="btn btn-primary" data-act="li.validate">Valider la manche ${icon('check', 20)}</button>`,
    after: () => reveal(document.querySelector('.kp-row.on'), false)
  };
}

/** Fait défiler pour que la ligne active ne soit pas cachée par le pavé. */
function reveal(el, smooth = true) {
  if (!el) return;
  const r = el.getBoundingClientRect(), bar = document.getElementById('bar'), top = document.getElementById('topbar');
  const bottom = window.innerHeight - (bar ? bar.offsetHeight : 0) - 8, upper = (top ? top.offsetHeight : 0) + 8;
  const d = r.bottom > bottom ? r.bottom - bottom : r.top < upper ? r.top - upper : 0;
  if (d) window.scrollBy({ top: d, behavior: smooth ? 'smooth' : 'auto' });
}

/* ═══════════ Modification d'une manche validée (clavier du téléphone) ═══════════ */
function edStatus(game, R) {
  const c = L.checkRound(R, game.options);
  if (!c.ok) return { ok: false, html: `${icon('alert', 18)}<span>${c.msg}</span>` };
  return { ok: true, html: `${icon('check', 18)}<span>${game.options.zeroSum ? 'Manche équilibrée' : `Total de la manche : ${signed(L.roundSum(R))}`}</span>` };
}
function editorBody(api, game, draft) {
  const names = api.names(game);
  return {
    body: `<ul class="card list">${names.map((n, i) => `<li class="prow"><div class="prow-main">${avatar(n)}
        <div class="prow-txt"><span class="prow-n">${esc(n)}</span><span class="prow-s" id="li-eds${i}">Total ${fmt(draft.after[i])}</span></div>
        ${numField({ id: `li-ed${i}`, value: valueStr(draft.round.pts[i]), input: 'li.edv', enter: 'li.ednext', data: { i }, label: `Points de ${n}`, signed: true, signAct: 'li.edsign' })}
      </div></li>`).join('')}</ul>`,
    status: edStatus(game, draft.round)
  };
}

/* ═══════════ Le module ═══════════ */
export default {
  id: 'libre',
  name: 'Autre jeu',
  tagline: 'Compteur libre, pour tout jeu',
  players: { min: 1, max: 12 },
  winner: game => (game.options.winner === 'low' ? 'lowest' : 'highest'),
  formats: [],
  options: OPTIONS,
  rulesHtml: RULES_HTML,
  manualEnd: true,
  /** Nom affiché d'une partie : celui choisi par les joueurs. */
  title: game => (game.options && game.options.name) || 'Autre jeu',
  /** Les statistiques et l'historique séparent les jeux par leur nom. */
  statKey: game => `libre:${String((game.options && game.options.name) || '').toLowerCase()}`,
  /** Résumé d'un jeu enregistré, sous son nom dans « Nouvelle partie ». */
  describe(o) {
    const c = L.cleanOptions(o);
    return [c.winner === 'low' ? 'Le moins de points gagne' : 'Le plus de points gagne',
      c.end === 'score' ? `fin à ${num(c.target)}` : c.end === 'rounds' ? `${num(c.rounds)} manches` : '',
      c.zeroSum ? 'somme nulle' : ''].filter(Boolean).join(' · ');
  },

  defaultOptions() { return { ...L.DEFAULTS }; },
  visibleOptions(o) { return OPTIONS.filter(d => !d.when || d.when(o)); },
  optionsSummary(o) { return o.zeroSum ? 'Manches à somme nulle' : 'Aucune variante'; },

  setup(game) {
    game.options = L.cleanOptions(game.options);
    game.rounds = [L.makeRound(game.playerIds.length)]; game.cur = 0;
    return game;
  },
  prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(L.makeRound(game.playerIds.length)); },
  isOver(game) {
    const n = Math.min(game.cur, game.rounds.length), t = game.playerIds.map(() => 0);
    for (let r = 0; r < n; r++) L.roundPoints(game.rounds[r]).forEach((p, i) => { t[i] += p; });
    return L.isOver(game.options, t, n);
  },
  roundPoints(game, r) { return L.roundPoints(game.rounds[r]); },
  validateRound(game, R) { return L.checkRound(R, game.options); },
  roundHead(game, r) { return { label: `M${r + 1}`, sub: '', long: '' }; },
  progress(game, totals) {
    const o = game.options, k = game.cur + 1;
    if (o.end === 'rounds') return { total: o.rounds, label: `Manche ${Math.min(k, o.rounds)} sur ${num(o.rounds)}` };
    if (o.end === 'score') {
      const max = totals && totals.length ? Math.max(0, ...totals) : 0;
      return { total: o.target, ratio: Math.min(1, max / o.target), label: `Manche ${k} · ${num(max)} / ${num(o.target)} points` };
    }
    return { total: null, ratio: null, label: `Manche ${k}` };
  },
  nextLabel: game => `Manche ${game.cur + 1}`,
  endStats(game, names) {
    const s = L.stats(game.rounds, names.length, game.options.winner === 'low'), n = game.rounds.length;
    const w = s.most === null ? 0 : s.won[s.most];
    return [
      { v: n, l: n > 1 ? 'manches' : 'manche' },
      { v: s.best ? fmt(s.best.v) : '—', l: s.best ? `meilleure manche · ${esc(names[s.best.i])}` : 'meilleure manche' },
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
      if (s) s.innerHTML = subOf(t[i], round.pts[i]);
      if (st) { const x = statusOf(game, round); st.className = `kp-st ${x.ok ? '' : 'ko'}`; st.innerHTML = x.html; }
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
      prev: () => { entryFor(g()); select(entry.i - 1); }
    };
    // clavier physique (iPad, ordinateur) : chiffres, + − , Retour arrière, Entrée = suivant
    document.addEventListener('keydown', e => {
      if (!document.getElementById('kp') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea') || document.getElementById('sheet').classList.contains('on')) return;
      const k = /^\d$/.test(e.key) ? e.key : { Backspace: 'back', Delete: 'back', '-': '-', '+': '+' }[e.key];
      if (k) { e.preventDefault(); act.key(k); }
      else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); act.next(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act.prev(); }
    });
    // édition d'une manche validée
    const edPatch = () => {
      const game = g(), d = api.draft(); if (!d) return;
      d.after = api.previewTotals(game, d.r, d.round);
      d.after.forEach((v, i) => { const el = document.getElementById(`li-eds${i}`); if (el) el.textContent = `Total ${fmt(v)}`; });
      const st = edStatus(game, d.round), el = document.getElementById('ed-tally');
      if (el) { el.className = `tally ${st.ok ? 'ok' : 'ko'}`; el.innerHTML = st.html; }
    };
    return {
      'li.key': d => act.key(d.k),
      'li.next': () => act.next(),
      'li.sel': d => { entryFor(g()); if (+d.i === entry.i) return; select(+d.i); },
      'li.balance': () => {
        const round = R(), b = L.balanceFor(round, entry.i);
        if (b === null) return;
        round.pts[entry.i] = b; entry.expr = String(b); entry.fresh = true;
        api.save(); patch();
      },
      'li.validate': () => {
        const game = g(), v = L.checkRound(R(), game.options);
        if (!v.ok) { api.toast(v.msg); api.shake('li-st'); return; }
        entry = null;
        api.finishRound(game);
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
