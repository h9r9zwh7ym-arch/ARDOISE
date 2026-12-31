/* Module « Pyramide » (jeu à boire) pour Ardoise.
   L'app distribue 4 cartes à chacun (on les regarde une fois, en se passant le téléphone),
   retourne la pyramide carte par carte et arbitre les « Menteur ! » : elle connaît les mains.
   À la fin, test de mémoire. Les gorgées sont comptées toutes seules. */
import * as Y from './logic.js';
import { RULES_HTML } from './rules-fr.js';
import { cardHtml, claimedHtml, suspense, rankOf, rankName, aRank, sipsRows, sipsStatus } from '../shared/cards.js';
import { withScores, sipsActions } from '../shared/sips.js';
import { esc, avatar, icon, plural, buzz } from '../../core/ui.js';
import { play } from '../../core/sound.js';
import { marksHtml, drawMark } from '../../core/tally.js';
import { scene, settle, stroke } from '../../core/motion.js';
import { skippable } from '../../core/scenes.js';

const OPTIONS = [
  { key: 'rows', label: 'Taille de la pyramide', type: 'choice', prominent: true, def: '4',
    choices: [['4', '4 étages'], ['5', '5 étages']],
    desc: o => `${Y.pyramidSize(+o.rows)} cartes à retourner, de 1 à ${o.rows} gorgées selon l’étage · ${Y.maxPlayers(+o.rows)} joueurs au maximum.` },
  { key: 'memory', label: 'Test de mémoire', type: 'toggle', def: true,
    desc: () => `À la fin, chacun récite ses 4 cartes : ${Y.MEMORY_SIPS} gorgées par erreur.` },
  { key: 'alt', label: 'Étages à boire', type: 'toggle', def: false,
    desc: () => 'Un étage sur deux, en commençant par la base, ceux qui ont la carte boivent au lieu de donner.' }
];

let pend = null;     // annonce en cours de saisie : { from, to }
let answered = 0;    // l'heure de la dernière réponse
let fresh = false;   // carte tout juste retournée

const rowsOf = game => +game.options.rows || 4;
const pyrCount = game => Y.pyramidSize(rowsOf(game));
const sipsWord = v => plural(v, 'gorgée', 'gorgées');
const over = game => game.cur >= pyrCount(game) + (game.options.memory ? 1 : 0);

/* ─── Morceaux d'interface ─── */
function pyramid(game, r) {
  const st = game.st, sizes = Y.rowSizes(rowsOf(game));
  let k = 0;
  const rows = sizes.map(size => { const row = st.pyr.slice(k, k + size).map((c, j) => ({ c, idx: k + j })); k += size; return row; });
  return `<div class="pyr" data-self aria-hidden="true">${rows.reverse().map(row => `<div class="pyr-row">${row.map(({ c, idx }) =>
    idx < r ? cardHtml(c, { cls: 'xs done' }) : idx === r ? cardHtml(c, { cls: `xs hl ${fresh ? 'deal' : ''}` }) : cardHtml(null, { back: true, cls: 'xs' })).join('')}</div>`).join('')}</div>`;
}

function claimLine(c, R, names) {
  const nm = i => `<b>${esc(names[i])}</b>`;
  if (c.res === 'drink') return `${nm(c.from)} donne ${sipsWord(c.sips)} à ${nm(c.to)}`;
  if (c.res === 'true') return `${nm(c.to)} crie « Menteur ! »… mais ${nm(c.from)} avait bien ${aRank(rankOf(R.card))} : ${nm(c.to)} boit ${sipsWord(c.sips)}`;
  return `${nm(c.to)} crie « Menteur ! » : bluff démasqué, ${nm(c.from)} boit ${sipsWord(c.sips)}`;
}

function peekScreen(game, names) {
  const st = game.st, i = st.at, last = i === names.length - 1;
  return {
    title: 'Distribution', sub: 'Pyramide',
    body: `<section class="dk-turn"><span class="dk-k">${st.open ? 'Les cartes de' : 'Passe le téléphone à'}</span>
        <h2 class="dk-who">${avatar(names[i], 'lead')}${esc(names[i])}</h2>
        <div class="pyh">${st.hands[i].map(c => (st.open ? cardHtml(c, { cls: 'deal' }) : cardHtml(null, { back: true }))).join('')}</div>
        <p class="hint">${st.open ? 'Mémorise-les bien : tu ne pourras plus les revoir avant la fin.' : 'Les autres ne regardent pas l’écran.'}</p></section>
      <p class="hint center">${i + 1} sur ${names.length}</p>`,
    bar: st.open
      ? `<button class="btn btn-primary" data-act="py.peekDone">${last ? 'Mémorisé · on retourne la pyramide' : `Mémorisé · au tour de ${esc(names[i + 1])}`}</button>`
      : `<button class="btn btn-primary" data-act="py.peek">Voir mes cartes</button>`
  };
}

function playScreen(api, game, names) {
  const r = game.cur, R = game.rounds[r], rank = rankOf(R.card), n = pyrCount(game);
  const what = R.give ? `${sipsWord(R.row)} à donner` : `${sipsWord(R.row)} à boire`;
  let detail;
  if (R.give) {
    detail = R.claims.length
      ? `<ul class="card list claims">${R.claims.map(c => `<li class="claim ${c.res}">${claimLine(c, R, names)}</li>`).join('')}</ul>`
      : `<p class="hint center" data-swap="${rank}">Qui a ${aRank(rank)} ? Annonce-le et donne ${sipsWord(R.row)}.<br>Tu peux bluffer… mais gare au « Menteur ! ».</p>`;
  } else {
    detail = R.auto.length
      ? `<ul class="card list claims">${R.auto.map(a => `<li class="claim"><b>${esc(names[a.i])}</b> ${a.k > 1 ? `a ${a.k} cartes de ce rang` : `a ${aRank(rank)}`} : boit ${sipsWord(a.k * R.row)}</li>`).join('')}</ul>`
      : `<p class="hint center" data-swap="${rank}">Personne n’a ${aRank(rank)}.</p>`;
  }
  const lastCard = r === n - 1;
  const next = lastCard ? (game.options.memory ? 'Test de mémoire' : 'Fin de la pyramide') : 'Carte suivante';
  const html = `${pyramid(game, r)}
    <section class="py-cur"><span class="py-c" data-self data-key="${r}">${cardHtml(R.card, { cls: `big ${fresh ? 'deal' : ''}` })}</span>
      <div class="py-what"><span class="dk-k">Étage ${R.row}</span><b data-swap="${R.row}">${what}</b></div></section>
    ${detail}`;
  fresh = false;
  return {
    live: true,   // la pyramide reste en place : une carte s'y retourne, une annonce s'y ajoute
    title: `Carte ${r + 1} sur ${n}`, sub: 'Pyramide',
    body: html,
    bar: `${R.give ? `<button class="btn btn-secondary" data-act="py.claim">J’ai ${aRank(rank)} !</button>` : ''}
      <button class="btn btn-primary" data-act="py.next">${next} ${icon('next', 20)}</button>`
  };
}

function memoryScreen(game, names) {
  const st = game.st, i = st.at, R = game.rounds[game.cur], last = i === names.length - 1;
  const errs = st.wrong.length;
  return {
    title: 'Test de mémoire', sub: 'Pyramide',
    body: `<section class="dk-turn"><span class="dk-k">Au tour de</span>
        <h2 class="dk-who">${avatar(names[i], 'lead')}${esc(names[i])}</h2>
        <p class="hint">${st.open ? 'Touchez les cartes oubliées ou mal citées.' : 'Récite tes 4 cartes à voix haute, puis on vérifie.'}</p>
        <div class="pyh">${st.hands[i].map((c, k) => (st.open
          ? `<button class="mem ${st.wrong.includes(k) ? 'ko' : ''}" data-act="py.wrong" data-k="${k}" aria-pressed="${st.wrong.includes(k)}" aria-label="Carte ${k + 1} : ${st.wrong.includes(k) ? 'ratée' : 'juste'}">${cardHtml(c, { cls: 'deal' })}</button>`
          : cardHtml(null, { back: true }))).join('')}</div>
        ${st.open ? `<p class="dk-v ${errs ? 'ko' : 'ok'}">${errs ? `${plural(errs, 'erreur', 'erreurs')} : ${sipsWord(errs * Y.MEMORY_SIPS)}` : `${icon('check', 20)} Sans faute`}</p>` : ''}</section>
      ${R.errors.some(e => e !== null) ? `<p class="hint center">${names.map((nm, k) => R.errors[k] === null ? '' : `${esc(nm)} : ${plural(R.errors[k], 'erreur', 'erreurs')}`).filter(Boolean).join(' · ')}</p>` : ''}`,
    bar: st.open
      ? `<button class="btn btn-primary" data-act="py.memDone">${last ? 'Voir les résultats' : `Valider · au tour de ${esc(names[i + 1])}`}</button>`
      : `<button class="btn btn-primary" data-act="py.memShow">Vérifier les cartes de ${esc(names[i])}</button>`
  };
}

/* ─── Annonce : qui annonce → à qui → bois ou « Menteur ! » ─── */
/** Ce que la vérification fait voir : la carte annoncée si elle y est, sinon sa valeur barrée. Rien d'autre de la main. */
function proof(game, c) {
  const value = rankOf(game.rounds[game.cur].card), held = game.st.hands[c.from].find(x => rankOf(x) === value);
  return held ? cardHtml(held, { cls: 'big' }) : claimedHtml(value, 'big');
}
function claimSheet(api, game, c = null) {   // c : la réponse, une fois donnée
  const names = api.names(game), R = game.rounds[game.cur], rank = aRank(rankOf(R.card));
  const pick = (act, skip) => `<div class="pick-who">${names.map((nm, i) => i === skip ? '' :
    `<button class="pick-b" data-act="${act}" data-i="${i}">${avatar(nm)}<span>${esc(nm)}</span></button>`).join('')}</div>`;
  if (!c && !pend) return api.sheet({ title: `Qui a ${rank} ?`, sub: `Il donne ${sipsWord(R.row)}`, body: pick('py.from', -1) });
  if (!c && pend.to === undefined) return api.sheet({ step: true, title: `${esc(names[pend.from])} donne ${sipsWord(R.row)} à…`, body: pick('py.to', pend.from) });
  const { from, to } = c || pend, checked = !!c && c.challenged;
  const who = i => { const n = c && c.drinker === i ? c.sips : 0; return `<div class="who">${avatar(names[i])}<span class="who-n">${esc(names[i])}</span>${marksHtml({ done: n, total: n })}</div>`; };
  api.sheet({
    step: true,
    title: `${esc(names[to])}, tu bois ?`,
    sub: `${esc(names[from])} dit avoir ${rank}`,
    body: `<div class="liar">${who(from)}<div class="lc" data-self>${checked ? proof(game, c) : cardHtml(null, { back: true, cls: 'big' })}</div>${who(to)}</div>
      <p class="liar-t" role="status" data-swap="${c ? 1 : 0}"><span>${c ? claimLine(c, R, names)
        : `Si tu cries « Menteur ! », l’app vérifie la main de ${esc(names[from])} : le perdant boit <b>${sipsWord(2 * R.row)}</b>.`}</span></p>`,
    foot: checked ? '<button class="btn btn-primary" data-act="sheetClose">Continuer</button>'
      : `<div class="btn-row"><button class="btn btn-secondary" data-act="py.resolve" data-c="0">Je bois ${R.row}</button>
      <button class="btn btn-primary" data-act="py.resolve" data-c="1">Menteur !</button></div>`,
    onClose: c ? () => api.render() : null
  });
}

/* La réponse est déjà enregistrée : on la montre. « Je bois » : les gorgées s'inscrivent et la feuille se referme.
   « Menteur ! » : la carte hésite, se retourne, et les gorgées s'inscrivent chez celui qui perd.
   On peut fermer la feuille à tout instant : l'écran, dessous, dit la même chose. */
function answer(api, game, c) {
  const show = () => claimSheet(api, game, c), close = () => { api.closeSheet(); api.render(); };
  const at = s => document.querySelector(`#sheet ${s}`), dim = (t, s) => t.play(at(s), [{ opacity: 1 }, { opacity: .25 }], { duration: 165, fill: 'forwards' });
  const loser = () => at(`.who:nth-child(${c.drinker === c.from ? 1 : 3})`), sips = (t, ms) => { for (let k = 0; k < c.sips; k++) drawMark(t, loser(), k, ms + 80 * k, .6); };
  if (!c.challenged) {
    buzz(12);
    if (!scene(t => { show(); dim(t, '.sh-foot'); sips(t, 160); t.at(900 + 80 * c.sips, close); })) close();
    return;
  }
  const reveal = () => { show(); buzz([30, 60, 30]); play('rate'); };
  const played = scene(t => {
    const veils = [dim(t, '.liar-t'), dim(t, '.sh-foot')];
    skippable(t, at('.sh-body'));
    suspense(t, {
      holder: at('.lc'), face: proof(game, c), around: document.querySelectorAll('#sheet .who'),
      known: () => {
        reveal();
        veils.forEach(a => a.cancel());
        if (at('.pc-no')) stroke(t, at('.pc-no path'), { ms: 240, delay: 90, ease: 'cubic-bezier(.5,0,.1,1)' });
        t.play(loser().querySelector('.av'), [0, -5, 5, -3, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380, delay: 260 });
        sips(t, 380);
      }
    });
  });
  if (!played) reveal();
}

export default withScores({
  id: 'pyramide',
  icon: 'pyramid',
  kind: 'drink',
  name: 'Pyramide',
  tagline: 'Bluff et mémoire · 2 à 12 joueurs',
  players: o => ({ min: 2, max: Y.maxPlayers(+o.rows || 4) }),
  winner: 'highest',
  formats: [],
  options: OPTIONS,
  optionsSub: 'Réglages de la table',
  rulesHtml: RULES_HTML,
  manualEnd: false,
  roundChart: false,
  unit: v => (Math.abs(v) > 1 ? 'gorgées' : 'gorgée'),
  roundsLabel: (v, g) => (g && g.rounds[v - 1] && g.rounds[v - 1].memory ? `${plural(v - 1, 'carte', 'cartes')} + mémoire` : plural(v, 'carte', 'cartes')),

  defaultOptions() { return Object.fromEntries(OPTIONS.map(d => [d.key, d.def])); },
  visibleOptions() { return OPTIONS; },
  optionsSummary(o) { return [o.memory ? 'Test de mémoire' : '', o.alt ? 'Étages à boire' : ''].filter(Boolean).join(' · ') || 'Toutes les cartes se donnent'; },

  setup(game) {
    const n = game.playerIds.length, rows = rowsOf(game);
    const { hands, pyr } = Y.deal(n, rows);
    game.st = { hands, pyr, phase: 'peek', at: 0, open: false, wrong: [] };
    game.rounds = [Y.cardRound(game.st, 0, rows, game.options.alt)]; game.cur = 0;
    return game;
  },
  isOver: over,
  roundPoints(game, r) { return game.rounds[r].sips.slice(); },
  validateRound: () => ({ ok: true, msg: null }),
  roundHead(game, r) {
    const R = game.rounds[r];
    if (R.memory) return { label: 'Mém.', sub: '', long: 'test de mémoire' };
    return { label: `${rankName(rankOf(R.card)).slice(0, rankOf(R.card) > 10 ? 1 : 2)}`, sub: `×${R.row}`, long: `étage ${R.row}` };
  },
  progress(game) {
    const n = pyrCount(game), st = game.st;
    if (st.phase === 'peek') return { total: n, label: 'Distribution' };
    if (st.phase === 'memory') return { total: n, label: 'Test de mémoire' };
    return { total: n, label: `Carte ${game.cur + 1} sur ${n}` };
  },
  nextLabel: () => 'Reprendre',
  endStats(game, names) {
    const s = Y.stats(game.rounds, names.length), top = s.given.indexOf(Math.max(...s.given));
    return [
      { v: s.given[top], l: `${s.given[top] > 1 ? 'gorgées données' : 'gorgée donnée'}${s.given[top] ? ` · ${esc(names[top])}` : ''}` },
      { v: s.caught, l: s.caught > 1 ? 'bluffs démasqués' : 'bluff démasqué' },
      { v: s.sneaky, l: s.sneaky > 1 ? 'bluffs passés inaperçus' : 'bluff passé inaperçu' }
    ];
  },

  roundScreen(api, game) {
    const names = api.names(game), ph = game.st.phase;
    const s = ph === 'peek' ? peekScreen(game, names) : ph === 'memory' ? memoryScreen(game, names) : playScreen(api, game, names);
    s.right = `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`;
    return s;
  },
  editorBody(api, game, draft) { return { body: sipsRows(api.names(game), draft.round.sips, 'ed'), status: sipsStatus(draft.round) }; },

  actions(api) {
    const g = () => api.game();
    // carte suivante (ou test de mémoire, ou fin) : la manche est enregistrée, sans passer par le classement
    function advance(game) {
      game.cur++;
      if (over(game)) { api.endGame(game); return; }
      const n = pyrCount(game);
      if (game.cur < n) {
        const R = Y.cardRound(game.st, game.cur, rowsOf(game), game.options.alt);
        if (!R.give) Y.applyDrinkRow(R, game.st.hands);
        game.rounds.push(R);
      } else {
        game.rounds.push(Y.memoryRound(game.playerIds.length));
        Object.assign(game.st, { phase: 'memory', at: 0, open: false, wrong: [] });
      }
      fresh = true; buzz(12); play('carte');
      api.save(); api.render(game.st.phase !== 'play');
    }
    return {
      ...sipsActions(api),
      'py.peek': () => { g().st.open = true; buzz(10); play('carte'); api.save(); api.render(); },
      'py.peekDone': () => {
        const game = g(), st = game.st;
        st.open = false;
        if (st.at < game.playerIds.length - 1) st.at++;
        else {
          st.phase = 'play'; st.at = 0; fresh = true; play('carte');
          const R = game.rounds[0];
          if (!R.give) Y.applyDrinkRow(R, st.hands);
        }
        api.save(); api.render(true);
      },
      'py.next': () => advance(g()),
      'py.claim': () => { pend = null; claimSheet(api, g()); },
      'py.from': d => { pend = { from: +d.i }; claimSheet(api, g()); },
      'py.to': d => { pend.to = +d.i; claimSheet(api, g()); },
      'py.resolve': d => {
        if (!pend) { if (performance.now() - answered > 400) settle(); return; }   // déjà répondu : on passe à la fin (un double toucher, non)
        const game = g(), c = Y.claim(game.rounds[game.cur], game.st.hands, pend.from, pend.to, d.c === '1');
        pend = null; answered = performance.now();
        api.save();
        answer(api, game, c);
      },
      'py.memShow': () => { const st = g().st; st.open = true; st.wrong = []; api.save(); api.render(); },
      'py.wrong': d => { const st = g().st, k = +d.k; st.wrong = st.wrong.includes(k) ? st.wrong.filter(x => x !== k) : [...st.wrong, k]; buzz(8); api.save(); api.render(); },
      'py.memDone': () => {
        const game = g(), st = game.st, R = game.rounds[game.cur];
        Y.memoryResult(R, st.at, st.wrong.length);
        st.open = false; st.wrong = [];
        if (st.at < game.playerIds.length - 1) { st.at++; api.save(); api.render(true); }
        else advance(game);
      }
    };
  }
});
