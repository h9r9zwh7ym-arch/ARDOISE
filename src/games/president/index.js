/* Module de jeu « Président » (Trou du cul) pour Ardoise.
   À chaque manche, on touche qui a eu chaque rôle, une ligne par rôle : les Neutres et les points
   en découlent, et les échanges de cartes de la manche suivante s'affichent. */
import * as P from './scoring.js';
import { RULES_HTML } from './rules-fr.js';
import { esc, avatar, icon, tic } from '../../core/ui.js';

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
  return game.options.answer !== false && R && P.checkRound(R, game.playerIds.length).ok ? R : null;
}
const holeOf = R => R.order[R.order.length - 1];

/** Colonnes et taille des noms : tous sur une rangée si le plus long tient, sinon sur deux. */
function fit(names) {
  const n = names.length, long = Math.max(4, ...names.map(x => x.length));
  const size = c => (330 / c - 10) / (long * .6);
  const c = n > 6 || (n > 3 && size(n) < 13) ? Math.ceil(n / 2) : n;
  return `--c:${c};--f:${Math.max(13, Math.min(n > 3 ? 17 : 19, Math.floor(size(c))))}px`;
}
/** Une ligne par rôle : on touche le nom, la pastille y glisse (core/live.js). */
function roleRows(R, p, names) {
  const n = names.length, slots = P.roleSlots(n), pl = P.places(R, n);
  return `<div class="roles ${slots.length > 2 ? 'four' : ''}" style="${fit(names)}">${slots.map(k => {
    const role = P.roleOf(k, n), label = P.ROLE_LABEL[role];
    return `<section class="role r-${role}" data-key="r${k}"><h2 class="role-h">${role === 'p' ? icon('crown', 20) : ''}${label}</h2>
      <div class="seg" role="group" aria-label="${label}">${names.map((nm, i) => `<button class="seg-i ${pl[i] === k ? 'on' : slots.includes(pl[i]) ? 'taken' : ''}" data-act="pr.role" data-p="${p}" data-k="${k}" data-i="${i}" aria-pressed="${pl[i] === k}"><span>${esc(nm)}</span>${tic()}</button>`).join('')}</div></section>`;
  }).join('')}</div>`;
}
/** « Cid est neutre », une fois les rôles donnés ; rien s'il n'y a pas de Neutre. */
function neutrals(R, names) {
  const n = names.length;
  if (!P.checkRound(R, n).ok) return '';
  const who = R.order.filter((_, k) => P.roleOf(k, n) === 'n').map(i => esc(names[i]));
  return who.length > 1 ? `${who.slice(0, -1).join(', ')} et ${who[who.length - 1]} sont neutres` : who.length ? `${who[0]} est neutre` : '';
}
function statusOf(R, names) {
  const c = P.checkRound(R, names.length);
  return c.ok ? { ok: true, html: `${icon('check', 18)}<span>${neutrals(R, names) || 'Tous les rôles sont donnés'}</span>` } : { ok: false, html: `${icon('alert', 18)}<span>${c.msg}</span>` };
}
function swapLines(prev, names) {
  return P.exchanges(prev, names.length).map(x => `<p class="give"><b>${esc(names[x.from])}</b>${icon('next', 17)}<span class="sr"> donne à </span><b>${esc(names[x.to])}</b><span>${x.cards > 1 ? `ses ${x.cards} meilleures cartes` : 'sa meilleure carte'}</span></p>`).join('');
}

function putschChip(game, R, p, names) {
  if (!game.options.putsch) return '';
  const prev = game.rounds[(p === 'ed' ? null : game.cur) - 1];
  const n = names.length;
  const tdc = prev && P.checkRound(prev, n).ok ? prev.order[n - 1] : null;
  if (tdc === null || tdc === undefined) return '';
  return `<div class="putsch"><button class="chip ${R.putsch === tdc ? 'on' : ''}" data-act="pr.putsch" data-p="${p}" data-i="${tdc}" aria-pressed="${R.putsch === tdc}">Putsch de ${esc(names[tdc])}</button></div>`;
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
    game.rounds.forEach(R => { if (P.checkRound(R, n).ok) { pres[R.order[0]]++; tdc[R.order[n - 1]]++; } });
    const best = pres.indexOf(Math.max(...pres)), worst = tdc.indexOf(Math.max(...tdc));
    return [
      { v: game.rounds.length, l: game.rounds.length > 1 ? 'manches' : 'manche' },
      { v: pres[best], l: `fois Président · ${esc(names[best])}` },
      { v: tdc[worst], l: `fois Trou du cul · ${esc(names[worst])}` }
    ];
  },

  roundScreen(api, game) {
    const R = game.rounds[game.cur], names = api.names(game), n = names.length, c = P.checkRound(R, n);
    const putsch = R.putsch !== null && R.putsch !== undefined;
    const give = putsch ? '<p class="hint">Putsch : pas d’échange de cartes cette manche</p>'
      : swapLines(game.rounds[game.cur - 1], names) || '<p class="hint">Première manche : pas d’échange de cartes</p>';
    return {
      title: `Manche ${game.cur + 1}`,
      sub: `${n} joueurs · ${game.options.deck === '36' ? 36 : 54} cartes`,
      right: `<button class="icon-btn" data-act="pr.rules" aria-label="Règles">${icon('book')}</button>`,
      body: `<div class="gives">${give}</div>${putschChip(game, R, 'pr', names)}${roleRows(R, 'pr', names)}`,
      bar: `${n === 3 || n > 4 ? `<p class="rest" role="status">${neutrals(R, names)}</p>` : ''}
        <button class="btn btn-primary ${c.ok ? '' : 'todo'}" id="pr-go" data-act="pr.validate">${c.ok ? 'Valider la manche' : c.msg}${tic()}</button>`
    };
  },
  editorBody(api, game, draft) {
    const names = api.names(game);
    return { body: roleRows(draft.round, 'ed', names), status: statusOf(draft.round, names) };
  },

  actions(api) {
    const g = () => api.game();
    const roundOf = p => (p === 'ed' ? api.draft().round : g().rounds[g().cur]);
    const redraw = p => { if (p === 'ed') api.editorRefresh(); else { api.save(); api.render(); } };
    return {
      'pr.role': d => { P.assign(roundOf(d.p), +d.k, +d.i, g().playerIds.length); redraw(d.p); },
      'pr.rules': () => {
        const o = g().options, on = REMINDERS.filter(([k]) => o[k]);
        const mine = on.map(([, l, t]) => `<div class="rule-p"><b>${labelOf(l, o)} :</b> ${labelOf(t, o)}</div>`).join('');
        api.sheet({ title: 'Règles · Président', body: `<div class="rules">${mine ? `<div class="rule-h">À cette table</div>${mine}` : ''}${RULES_HTML}</div>` });
      },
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
        // le bouton dit déjà quel rôle manque : il suffit de le secouer
        if (!P.checkRound(g().rounds[g().cur], g().playerIds.length).ok) { api.shake('pr-go'); return; }
        api.finishRound(g());
      }
    };
  }
};
