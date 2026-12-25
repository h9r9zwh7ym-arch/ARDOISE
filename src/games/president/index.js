/* Module de jeu « Président » (Trou du cul) pour Ardoise.
   À chaque manche, on touche les joueurs dans l'ordre où ils ont posé leur dernière carte :
   les rôles et les points en découlent, et les échanges de cartes de la manche suivante s'affichent. */
import * as P from './scoring.js';
import { RULES_HTML } from './rules-fr.js';
import { esc, avatar, icon, plural, tic } from '../../core/ui.js';

const DECK_OPT = { key: 'deck', label: 'Jeu de cartes', type: 'choice', prominent: true, def: '54',
  choices: [['36', '36 cartes'], ['54', '54 cartes']], desc: o => o.deck === '36' ? 'Jeu de 36 cartes : le 6 est la carte la plus forte (7, 8 … Roi, As, 6).' : 'Jeu de 54 cartes : le 2 est la plus forte, les deux jokers au-dessus (ou retirez-les).' };
/** Carte la plus forte : le 6 avec 36 cartes, le 2 avec 54. */
const top = o => (o.deck === '36' ? '6' : '2');

const REMINDERS = [
  ['revolution', 'Révolution', 'Un carré inverse l’ordre des cartes jusqu’à la fin de la manche.'],
  ['two', o => `Le ${top(o)} bat tout`, o => `Un ${top(o)} seul bat n’importe quelle combinaison et fait rejouer.`],
  ['noTwoEnd', o => `Interdit de finir par un ${top(o)}`, o => `Celui qui sort sur un ${top(o)} devient Trou du cul.`],
  ['bombs', 'Bombes', 'Un carré bat n’importe quelle combinaison, même la carte la plus forte.'],
  ['skip', 'Passage de tour', 'Poser la même valeur fait sauter le joueur suivant.'],
  ['suites', 'Suites', 'Les suites (3-4-5…) sont autorisées.']
];
const OPTIONS = [
  { key: 'end', label: 'Fin de partie', type: 'choice', def: 'free',
    choices: [['free', 'Libre'], ['r10', '10 manches'], ['p30', '30 points']],
    desc: o => ({ free: 'Vous arrêtez quand vous voulez avec « Terminer la partie ».', r10: 'La partie s’arrête après 10 manches.', p30: 'Le premier à 30 points gagne.' })[o.end] },
  { key: 'putsch', label: 'Putsch', type: 'toggle', def: false,
    desc: () => 'Le Trou du cul peut refuser l’échange : s’il finit Président il marque n points, sinon il perd 1 point.' },
  { key: 'answer', label: 'Répondre au Trou du cul', type: 'toggle', def: true,
    desc: () => 'Celui qui lui répond échange sa place avec lui. Cela se note sous le classement, après chaque manche.' },
  DECK_OPT,
  ...REMINDERS.map(([key, label, d]) => ({ key, label, type: 'toggle', def: false, desc: typeof d === 'function' ? d : () => d }))
];
/** Libellé d'une option (certains dépendent du jeu de cartes). */
const labelOf = (l, o) => (typeof l === 'function' ? l(o) : l);

/** Dernière manche jouée, si l'on peut y échanger le Trou du cul. Une partie commencée avant cette règle l'a aussi. */
function lastRound(game) {
  const R = game.rounds[game.cur - 1];
  return game.options.answer !== false && R && R.order.length === game.playerIds.length ? R : null;
}
const holeOf = R => R.order[R.order.length - 1];

function orderList(game, R, p, names, totals) {
  const n = names.length, pl = P.places(R, n);
  return `<ul class="card list">${names.map((nm, i) => {
    const k = pl[i];
    const role = k === null ? '' : `${k + 1} · ${P.ROLE_LABEL[P.roleOf(k, n)]}`;
    return `<li><button class="row" data-act="pr.tap" data-p="${p}" data-i="${i}" aria-pressed="${k !== null}">
      ${avatar(nm, k === 0 ? 'lead' : '')}
      <span class="row-txt"><span class="row-t">${esc(nm)}</span><span class="row-s">${role || (totals ? `Total ${totals[i]}` : 'Toucher pour classer')}</span></span>
      <span class="place ${k === null ? '' : 'on'}" aria-hidden="true">${k === null ? '' : k + 1}</span>${tic()}</button></li>`;
  }).join('')}</ul>`;
}

function statusOf(game, R) {
  const c = P.checkRound(R, game.playerIds.length);
  return c.ok ? { ok: true, html: `${icon('check', 18)}<span>Classement complet</span>` } : { ok: false, html: `${icon('alert', 18)}<span>${c.msg}</span>` };
}

function putschChip(game, R, p, names) {
  if (!game.options.putsch) return '';
  const prev = game.rounds[(p === 'ed' ? null : game.cur) - 1];
  const n = names.length;
  const tdc = prev && prev.order.length === n ? prev.order[n - 1] : null;
  if (tdc === null || tdc === undefined) return '';
  return `<div class="row-extra" style="padding-left:0"><button class="chip ${R.putsch === tdc ? 'on' : ''}" data-act="pr.putsch" data-p="${p}" data-i="${tdc}" aria-pressed="${R.putsch === tdc}">Putsch de ${esc(names[tdc])}</button></div>`;
}

export default {
  id: 'president',
  name: 'Président',
  tagline: 'Trou du cul · 2 à 10 joueurs',
  players: { min: 2, max: 10 },
  winner: 'highest',
  formats: [],
  options: OPTIONS,
  rulesHtml: RULES_HTML,
  manualEnd: game => game.options.end === 'free',

  defaultOptions() { return Object.fromEntries(OPTIONS.map(o => [o.key, o.def])); },
  visibleOptions(o, n) { return OPTIONS.filter(d => !d.when || d.when(o, n)).map(d => ({ ...d, label: labelOf(d.label, o) })); },
  optionsSummary(o) {
    const end = { free: 'Partie libre', r10: '10 manches', p30: '30 points' }[o.end || 'free'];
    const on = OPTIONS.filter(d => d.type === 'toggle' && o[d.key] && (!d.when || d.when(o))).map(d => labelOf(d.label, o));
    return [end, ...on].join(' · ');
  },

  setup(game) { game.rounds = [P.makeRound()]; game.cur = 0; return game; },
  prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(P.makeRound()); },
  isOver(game) {
    const n = Math.min(game.cur, game.rounds.length);
    if (game.options.end === 'r10') return n >= 10;
    if (game.options.end === 'p30') {
      const t = game.playerIds.map(() => 0);
      for (let r = 0; r < n; r++) P.roundPoints(game.rounds[r], game.playerIds.length, game.options).forEach((v, i) => { t[i] += v; });
      return t.some(v => v >= 30);
    }
    return false;
  },
  roundPoints(game, r) { return P.roundPoints(game.rounds[r], game.playerIds.length, game.options); },
  validateRound(game, R) { return P.checkRound(R, game.playerIds.length); },
  roundHead(game, r) { const x = P.answered(game.rounds[r]); return { label: `M${r + 1}`, sub: x ? '⇄' : '', long: x ? 'Trou du cul échangé' : '' }; },
  /** Sous le classement : une ligne discrète pour échanger le Trou du cul de la manche qui vient de finir. */
  rankNote(game, names) {
    const R = lastRound(game);
    return R ? `<button class="rank-ask" data-key="answer" data-act="pr.answer"><span>${esc(names[holeOf(R)])} est Trou du cul · <b>On lui a répondu\u202f?</b></span>${icon('chevron', 18)}</button>` : '';
  },
  progress(game, totals) {
    const o = game.options;
    if (o.end === 'r10') return { total: 10, label: `Manche ${Math.min(game.cur + 1, 10)} sur 10` };
    if (o.end === 'p30') { const max = Math.max(0, ...(totals || [0])); return { total: 30, ratio: Math.min(1, max / 30), label: `Manche ${game.cur + 1} · ${max} / 30 points` }; }
    return { total: null, ratio: null, label: `Manche ${game.cur + 1}` };
  },
  nextLabel(game) { return `Manche ${game.cur + 1}`; },
  endStats(game, names) {
    const n = game.playerIds.length, pres = names.map(() => 0), tdc = names.map(() => 0);
    game.rounds.forEach(R => { if (R.order.length === n) { pres[R.order[0]]++; tdc[R.order[n - 1]]++; } });
    const best = pres.indexOf(Math.max(...pres)), worst = tdc.indexOf(Math.max(...tdc));
    return [
      { v: game.rounds.length, l: game.rounds.length > 1 ? 'manches' : 'manche' },
      { v: pres[best], l: `fois Président · ${esc(names[best])}` },
      { v: tdc[worst], l: `fois Trou du cul · ${esc(names[worst])}` }
    ];
  },

  roundScreen(api, game) {
    const R = game.rounds[game.cur], names = api.names(game), n = names.length;
    const ex = R.putsch !== null && R.putsch !== undefined ? ['Putsch : pas d’échange de cartes cette manche'] : P.exchanges(game.rounds[game.cur - 1], n, names);
    const rules = REMINDERS.filter(([k]) => game.options[k]).map(([, l]) => labelOf(l, game.options));
    rules.unshift(game.options.deck === '36' ? '36 cartes, 6 le plus fort' : '54 cartes');
    const st = statusOf(game, R);
    return {
      title: `Manche ${game.cur + 1}`,
      sub: game.cur === 0 ? 'Première manche : elle fixe la hiérarchie' : plural(n, 'joueur', 'joueurs'),
      right: `<button class="icon-btn" data-act="rules" data-game="president" aria-label="Règles">${icon('book')}</button>`,
      body: `${ex.length ? `<section class="section"><h2 class="label">Échanges de cartes</h2><div class="note">${ex.map(esc).join('<br>')}</div></section>` : ''}
        ${rules.length ? `<p class="hint">Règles de la table : ${rules.map(esc).join(' · ')}</p>` : ''}
        <section class="section"><div class="section-h"><h2 class="label">Ordre d’arrivée</h2>
          ${R.order.length ? '<button class="link" data-act="pr.clear" data-p="pr">Effacer</button>' : ''}</div>
          <p class="hint">Touchez les joueurs dans l’ordre où ils ont fini.</p>
          ${orderList(game, R, 'pr', names, api.totals(game))}${putschChip(game, R, 'pr', names)}</section>`,
      bar: `<div class="tally ${st.ok ? 'ok' : 'ko'}" id="pr-tally" role="status">${st.html}</div>
        <button class="btn btn-primary" data-act="pr.validate">Valider la manche${tic()}</button>`
    };
  },
  editorBody(api, game, draft) {
    const names = api.names(game);
    return {
      body: `<div class="section-h"><p class="hint">Touchez les joueurs dans l’ordre où ils ont fini.</p><button class="link" data-act="pr.clear" data-p="ed">Effacer</button></div>${orderList(game, draft.round, 'ed', names)}`,
      status: statusOf(game, draft.round)
    };
  },

  actions(api) {
    const g = () => api.game();
    const roundOf = p => (p === 'ed' ? api.draft().round : g().rounds[g().cur]);
    const redraw = p => { if (p === 'ed') api.editorRefresh(); else { api.save(); api.render(); } };
    return {
      'pr.tap': d => {
        const R = roundOf(d.p), i = +d.i, n = g().playerIds.length;
        const at = R.order.indexOf(i);
        if (at >= 0) R.order.splice(at, 1);           // retoucher un joueur le retire du classement
        else {
          R.order.push(i);
          if (R.order.length === n - 1) {                // le dernier restant est forcément Trou du cul
            const last = Array.from({ length: n }, (_, k) => k).find(k => !R.order.includes(k));
            R.order.push(last);
          }
        }
        delete R.was;   // l'ordre est refait à la main
        redraw(d.p);
      },
      'pr.clear': d => { const R = roundOf(d.p); R.order = []; delete R.was; redraw(d.p); },
      'pr.answer': () => {
        const R = lastRound(g());
        if (!R) return;
        const names = api.names(g()), n = names.length, who = esc(names[holeOf(R)]);
        api.sheet({
          title: `Qui a répondu à ${who} ?`,
          sub: `Cette personne devient Trou du cul, ${who} prend sa place.`,
          body: `<ul class="card list">${R.order.slice(0, -1).map((i, k) => `<li><button class="row" data-act="pr.swap" data-i="${i}">${avatar(names[i])}
            <span class="row-txt"><span class="row-t">${esc(names[i])}</span><span class="row-s">${P.ROLE_LABEL[P.roleOf(k, n)]}</span></span></button></li>`).join('')}</ul>`
        });
      },
      'pr.swap': d => {
        const game = g(), r = game.cur - 1, R = lastRound(game), next = game.rounds[game.cur], putsch = next ? next.putsch : null;
        const old = R && { order: [...R.order], was: R.was };
        if (!R || !P.answer(R, +d.i)) return;
        if (next) next.putsch = null;   // l'ancien Trou du cul ne peut plus l'annoncer
        api.closeSheet();
        api.roundEdited(game, `${api.names(game)[+d.i]} devient Trou du cul`, { undo: () => {
          R.order = old.order;
          if (old.was) R.was = old.was; else delete R.was;
          const nx = game.rounds[r + 1];
          if (nx && !nx.putsch) nx.putsch = putsch;
        } });
      },
      'pr.putsch': d => { const R = roundOf(d.p); R.putsch = R.putsch === +d.i ? null : +d.i; redraw(d.p); },
      'pr.validate': () => {
        const R = g().rounds[g().cur], v = P.checkRound(R, g().playerIds.length);
        if (!v.ok) { api.toast(v.msg); api.shake('pr-tally'); return; }
        api.finishRound(g());
      }
    };
  }
};
