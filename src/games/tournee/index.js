/* Module « Tournée » (jeu à boire, façon Picolo / TOZ) pour Ardoise.
   Des cartes qui citent les joueurs, réparties en jeux à mélanger : les classiques (Soirée,
   Je n'ai jamais, Qui pourrait…, Action ou vérité, 7 secondes, L'intrus), ceux qui font débattre
   (Débat, Sujets qui fâchent, Et si… ?, Tu préfères, Red flag, C'est un 10), le drama (Sans filtre, Oui ou non, Paranoïa, Balance,
   Podium), l'interdit (Coquin, Sans pudeur, Tabou, Humour noir), et les jeux Couple, à deux (Nous deux, Qui de nous deux ?, Sous la couette).
   Pas de score : on joue, l'app se charge de tirer les joueurs équitablement, de ne pas répéter les
   cartes que cette table a déjà eues, d'en ramener une ou deux en souvenir, d'annoncer la fin des règles en cours, et fournit chrono, question
   secrète et mots secrets. */
import * as T from './logic.js';
import { CARDS, TYPES, PACKS } from './cards.js';
import { rulesHtml } from './rules-fr.js';
import { seenBy, souvenirs } from './memory.js';
import { icon, plural, buzz, fr, page } from '../../core/ui.js';
import { play } from '../../core/sound.js';
import { deal, throwCard, bringBack, reveal } from '../../core/deck.js';
import { clamp, wiping } from '../../core/motion.js';

let hotOn = false;
const packs = () => PACKS.filter(p => hotOn || !p.hot);
/** Durée d'une tournée : nombre de cartes (une carte prend une petite minute, discussion comprise). */
const LENGTHS = {
  30: '30 cartes, une vingtaine de minutes.',
  60: '60 cartes, environ trois quarts d’heure.',
  100: '100 cartes, plus d’une heure.'
};
/** Aide sous la liste des jeux : ceux qui ne se jouent pas à ce nombre de joueurs, sinon ce que cette table a déjà eu. */
function packsHint(o, n, ids = []) {
  const off = n >= 2 ? packsOf(o).filter(id => !T.fits(id, n)).map(id => PACKS.find(p => p.id === id).name) : [];
  const told = !off.length && ids.length > 1 && book.games.some(g => g.gameId === 'tournee');
  if (told) {
    const pool = cardsFor({ options: o }).filter(c => T.playable(c, n) && allow({ options: o })(c)), known = seenBy(book.games, ids), k = pool.filter(c => known.has(c.id)).length;
    return !k ? `${pool.length} cartes, toutes nouvelles pour cette table.`
      : k === pool.length ? 'Cette table a tout vu : les plus anciennes reviennent d’abord.'
        : `Cette table a déjà eu ${k} de ces ${pool.length} cartes : les autres passent d’abord.`;
  }
  return off.length ? `${off.join(', ')} : pas à ${n} joueurs, ${off.length > 1 ? 'leurs cartes sont mises' : 'ses cartes sont mises'} de côté.`
    : 'Choisissez un ou plusieurs jeux : leurs cartes se mélangent à parts égales.';
}
const OPTIONS = [
  { key: 'packs', label: 'Jeux', type: 'multi', prominent: true, def: ['soiree', 'debat'], choices: PACKS, desc: o => packsHint(o, 0) },
  { key: 'level', label: 'Gorgées', type: 'choice', prominent: true, def: 'normal',
    choices: [['soft', 'Légères'], ['normal', 'Normales'], ['strong', 'Corsées']],
    desc: o => ({ soft: '1 ou 2 gorgées par carte.', normal: '1 à 3 gorgées par carte.', strong: '2 à 4 gorgées par carte (le double pour les gages).' })[o.level] },
  { key: 'length', label: 'Durée', type: 'choice', prominent: true, def: '60',
    choices: [['30', 'Court'], ['60', 'Moyen'], ['100', 'Long']],
    desc: o => LENGTHS[o.length] || '' },
  { key: 'dares', label: 'Défis et duels', type: 'toggle', def: true, desc: () => 'Des gages à relever, seul ou à deux (hors « Action ou vérité »).' },
  { key: 'virus', label: 'Règles', type: 'toggle', def: true, desc: () => 'Des règles qui durent quelques cartes (avocat du diable, téléphones au centre de la table…). L’app annonce leur fin.' },
  { key: 'recall', label: 'Souvenirs', type: 'toggle', def: true, desc: () => 'De temps en temps, une carte d’une soirée passée revient : qui se souvient, qui a changé d’avis ?' }
];
const BLOCKED = { dares: ['dare', 'duel'], virus: ['virus'] };
const ICON = { all: 'players', never: 'glass', vote: 'players', most: 'players', duel: 'star', dare: 'star', tod: 'star', give: 'glass', game: 'cards',
  prefer: 'split', virus: 'alert', end: 'check', debat: 'scale', filtre: 'chat', dix: 'heart', para: 'eye', chrono: 'timer',
  ouinon: 'yesno', flag: 'flag', podium: 'podium', balance: 'megaphone', intrus: 'mask', curseur: 'tally', twist: 'again', phrase: 'edit', souvenir: 'history', couple: 'rings', deux: 'duo', couette: 'moon' };
/** Jeux coquins : la carte porte le nom du jeu en plus de son type (« Coquin · Vote »). */
const BADGE = { hot: 'Coquin', cru: 'Sans pudeur', tabou: 'Tabou', noir: 'Humour noir', couette: 'Sous la couette' };

const BY_ID = new Map(CARDS.map(c => [c.id, c]));
const byId = id => BY_ID.get(id);
const limitOf = game => +game.options.length || 0;
/** Jeux choisis, dans l'ordre de la liste (les parties d'avant les jeux jouent « Soirée »). */
const packsOf = o => { const sel = Array.isArray(o.packs) ? o.packs : [], p = packs().filter(x => sel.includes(x.id)).map(x => x.id); return p.length ? p : ['soiree']; };
const cardsFor = game => { const p = packsOf(game.options); return CARDS.filter(c => p.includes(c.p || 'soiree')); };
const allow = game => card => (hotOn || !BADGE[card.p]) && !Object.entries(BLOCKED).some(([k, types]) => game.options[k] === false && types.includes(card.t));

/* Ce dont la table se souvient, lu dans les tournées déjà jouées (memory.js). */
let book = { games: [], players: [] };
const seen = game => seenBy(book.games.includes(game) ? book.games : [...book.games, game], game.playerIds);
try { localStorage.removeItem('ardoise.tournee.seen'); } catch (e) { /* ancienne liste, la même pour tout le monde */ }
/** Un souvenir par vingtaine de cartes, trois au plus, bien répartis et jamais tout à la fin. */
function recallsFor(game) {
  if (game.options.recall === false) return [];
  const pool = new Map(cardsFor(game).filter(allow(game)).map(c => [c.id, c])), lim = limitOf(game) || 60, max = Math.min(3, Math.floor(lim / 20));
  const got = souvenirs(book, game.playerIds, max, id => pool.has(id) && !/\{[BC]\}/.test(pool.get(id).x));
  return got.map((m, k) => ({ ...m, after: Math.round(lim * (k + .6) / got.length * .9) }));
}

// libellés des compteurs de fin de partie : [singulier, pluriel]
const COUNTED = {
  all: ['carte collective', 'cartes collectives'], never: ['« Je n’ai jamais »', '« Je n’ai jamais »'], vote: ['vote', 'votes'],
  duel: ['duel', 'duels'], dare: ['défi', 'défis'], give: ['cadeau', 'cadeaux'], game: ['mini-jeu', 'mini-jeux'],
  prefer: ['dilemme', 'dilemmes'], virus: ['règle lancée', 'règles lancées'], tod: ['action ou vérité', 'actions ou vérités'],
  debat: ['débat', 'débats'], filtre: ['question sans filtre', 'questions sans filtre'], dix: ['« C’est un 10 »', '« C’est un 10 »'],
  para: ['question secrète', 'questions secrètes'], chrono: ['chrono', 'chronos'],
  ouinon: ['oui ou non', 'oui ou non'], flag: ['red flag', 'red flags'], podium: ['podium', 'podiums'], balance: ['dossier balancé', 'dossiers balancés'],
  intrus: ['intrus', 'intrus'], curseur: ['curseur', 'curseurs'], twist: ['rebondissement', 'rebondissements'], phrase: ['phrase finie', 'phrases finies'], souvenir: ['souvenir', 'souvenirs'],
  couple: ['question à deux', 'questions à deux'], deux: ['« Qui de nous deux »', '« Qui de nous deux »'],
  couette: ['question coquine', 'questions coquines']
};

/* Chrono intégré à certaines cartes (7 secondes, débat) : un seul à la fois, arrêté en changeant de carte. */
let ticking = null;
function stopTimer() { if (ticking) { clearTimeout(ticking); ticking = null; } }
function startTimer(el, s) {
  stopTimer();
  const end = Date.now() + s * 1000, n = el.querySelector('.tc-tn'), l = el.querySelector('.tc-tl');
  el.style.setProperty('--t', `${s}s`);
  el.classList.remove('run', 'done'); void el.offsetWidth; el.classList.add('run');   // relance la barre
  l.textContent = 'Toucher pour relancer';
  // un réveil par seconde affichée, calé sur le changement de chiffre (pas dix par seconde)
  const tick = () => {
    ticking = null;
    if (!el.isConnected) return;
    const ms = end - Date.now(), left = Math.ceil(ms / 1000);
    if (left > 0 && left <= 3) play('touche', { rate: .8 });   // les trois dernières secondes s'entendent
    if (left > 0) { n.textContent = `${left} s`; ticking = setTimeout(tick, ms - (left - 1) * 1000 + 15); return; }
    el.classList.remove('run'); el.classList.add('done');
    l.textContent = 'Temps écoulé !'; n.textContent = '0 s'; buzz([70, 50, 70]); play('temps');
  };
  tick();
}

/* Carte trop longue pour l'écran (petit téléphone, longue consigne) : on resserre la carte (marges, aide masquée),
   puis on réduit le texte, au plus jusqu'à 18 px, jusqu'à ce qu'elle tienne au-dessus de la barre du bas.
   Les consignes et options suivent (tailles en em). Au pire, la carte défile.
   Sous la carte : les bords du paquet, ou le rappel « règles en cours », qui doit rester visible. */
const BELOW = 18, RULES = 81;
function fitCard(card, rules) {
  const x = card.querySelector('.tc-x'), bar = document.getElementById('bar');
  if (!x || !bar) return;
  let top = 0;
  for (let e = card.closest('.deck'); e; e = e.offsetParent) top += e.offsetTop;   // sans l'animation d'entrée
  const room = innerHeight - bar.offsetHeight - (top - page().scrollTop) - (rules ? RULES : BELOW);
  if (card.offsetHeight > room) card.classList.add('tc-tight');
  for (let size = 25; card.offsetHeight > room && size >= 18; size--) x.style.fontSize = `${size}px`;
}

/** Ce que montre une partie : la carte, son numéro, et combien on en devine dessous (le paquet s'amincit à la fin). */
function look(st, lim) {
  const c = st.shown[st.cur], k = st.shown.slice(0, st.cur + 1).filter(x => x.t !== 'end').length;
  const last = !!lim && k >= lim && st.cur === st.shown.length - 1;
  return { c, k, last, edges: last || (c && c.t === 'end') ? 0 : lim ? clamp(lim - k, 1, 2) : 2, rules: st.active.length };
}
const drawing = (api, game) => ({ byId, names: api.names(game), level: game.options.level, allow: allow(game), refill: () => T.makeOrder(cardsFor(game), seen(game)) });
/* La carte d'après est tirée dès qu'on affiche celle-ci : on la voit monter quand on tire celle du dessus.
   Elle n'entre dans la partie qu'au moment où l'on y passe. */
let ahead = null;
function advance(api, game) {
  const known = ahead && ahead.from === game.st && ahead.cur === game.st.cur ? ahead : null;
  if (known) game.st = known.st;
  return known ? known.card : T.next(game.st, drawing(api, game));
}

const cardHtml = (c, attrs = '') => `<div class="tc tc-${c.t} ${BADGE[c.p] ? 'tc-hot' : ''}" ${attrs}>
      <span class="tc-k">${BADGE[c.p] ? `${icon('flame', 18)}${BADGE[c.p]}${c.t === c.p ? '' : ` · ${TYPES[c.t]}`}` : `${icon(ICON[c.t] || 'cards', 18)}${TYPES[c.t]}`}</span>
      <span class="tc-x">${fr(c.html)}</span>
      <span class="tc-h" aria-hidden="true">Touchez ou glissez pour continuer</span>
    </div>`;

function roundScreen(api, game, fresh) {
  stopTimer();   // la carte est redonnée telle quelle
  const st = game.st, lim = limitOf(game), { c, k, last, edges, rules } = look(st, lim);
  const p = c && !last ? T.peek(st, drawing(api, game)) : null, next = p && look(p.st, lim);
  ahead = p && { ...p, from: st, cur: st.cur };
  const html = c ? `
    <div class="deck" data-self data-key="c${st.cur}" data-edges="${edges}">${cardHtml(c, `data-act="to.next" data-swipe-l="to.next" ${st.cur > 0 ? 'data-swipe-r="to.back"' : ''}`)}
    ${next ? `<template data-edges="${next.edges}">${cardHtml(next.c)}</template>` : ''}</div>
    ${rules ? `<button class="link center" data-act="to.rules">${icon('alert', 16, 'style="display:inline;vertical-align:-3px"')} <span data-roll>${rules}</span> ${rules > 1 ? 'règles en cours' : 'règle en cours'}</button>` : ''}`
    : '<div class="empty"><p>Plus de cartes disponibles avec ces réglages.</p></div>';
  return {
    live: true,
    title: `Carte <span data-roll>${k}</span>${lim ? ` sur ${lim}` : ''}`, sub: 'Tournée',
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
    body: `${lim ? `<div class="track" aria-hidden="true"><i style="width:${Math.min(1, k / lim) * 100}%"></i></div>` : ''}${html}`,
    after: (live, { bare } = {}) => {
      const deck = document.querySelector('#view > .deck');
      if (!deck) return;
      fitCard(deck.querySelector('.tc'), rules);
      // après un coup d'éponge, le paquet attend que l'écran soit là pour se mélanger
      deal(deck, { fit: el => fitCard(el, next && next.rules), fresh, wait: bare ? wiping(innerHeight).ms + 200 : 240 });
    },
    bar: `<div class="tc-nav"><button class="btn btn-secondary" data-act="to.back" aria-label="Carte précédente" ${st.cur > 0 ? '' : 'disabled'}>${icon('back', 22)}</button>
      <button class="btn btn-primary" data-act="to.next">${last ? 'Terminer la tournée' : 'Carte suivante'} ${icon('next', 20)}</button></div>`
  };
}

export default {
  id: 'tournee',
  icon: 'glass',
  kind: 'drink',
  free: true,            // pas de score : l'écran de jeu est le paquet de cartes
  name: 'Tournée',
  tagline: 'Débats, drama, défis, couple…',
  players: { min: 2, max: 16 },
  // on peut toujours ajouter des joueurs ; c'est « Commencer » qui attend un jeu qui leur convienne
  startBlock: (o, n) => T.startBlock(packsOf(o), n),
  winner: 'highest',
  formats: [],
  options: OPTIONS,
  optionsSub: 'Choisissez les cartes du paquet',
  get rulesHtml() { return rulesHtml(hotOn); },
  /** Les jeux « Interdit » et Sous la couette n'existent pour personne tant que l'app ne les a pas débloqués. */
  unlock(on) { hotOn = !!on; },
  /** Les parties et les joueurs du carnet, d'où vient la mémoire des cartes. */
  remember(db) { book = db; },
  /** Réglages d'une partie passée, sans les jeux cachés. */
  cleanOptions: o => ({ ...o, packs: packsOf(o) }),

  defaultOptions() { return Object.fromEntries(OPTIONS.map(d => [d.key, d.def])); },
  // les jeux qui ne se jouent pas au nombre de joueurs actuel sont estompés dans la liste
  visibleOptions(o, n, ids) { return OPTIONS.map(d => (d.key === 'packs' ? { ...d, choices: packs(), desc: x => packsHint(x, n, ids), fits: (id, k) => k < 2 || T.fits(id, k) } : d)); },
  // résumé de « Règles et variantes » (jeux, gorgées et durée sont réglés sur l'écran même)
  optionsSummary(o) {
    const off = OPTIONS.filter(d => d.type === 'toggle' && o[d.key] === false).map(d => d.label.toLowerCase());
    return off.length ? `Sans ${off.join(' ni ')}` : 'Défis, duels et règles compris';
  },

  setup(game) {
    game.options.packs = packsOf(game.options);
    const recalls = recallsFor(game), again = new Set(recalls.map(r => r.id));
    game.st = T.makeState(T.makeOrder(cardsFor(game), seen(game)).filter(id => !again.has(id)), game.playerIds.length, recalls);
    game.rounds = []; game.cur = 0;
    return game;
  },
  isOver: () => false,
  roundPoints: game => game.playerIds.map(() => 0),
  validateRound: () => ({ ok: true, msg: null }),
  roundHead: (game, r) => ({ label: `${r + 1}`, sub: '', long: '' }),
  progress(game) {
    const st = game.st, lim = limitOf(game), k = T.playedCount(st);
    return { total: lim || null, ratio: lim ? Math.min(1, k / lim) : null, label: lim ? `${k} cartes sur ${lim}` : plural(k, 'carte', 'cartes') };
  },
  nextLabel: () => 'Reprendre',
  endStats: () => [],
  summary(game, names) {
    const st = game.st, k = T.playedCount(st);
    const min = Math.max(1, Math.round(((game.endedAt || Date.now()) - (st.startedAt || game.startedAt)) / 60000));
    const most = st.named.indexOf(Math.max(...st.named));
    // les deux types de cartes les plus joués (votes et « qui de nous » comptent ensemble)
    const counts = {};
    st.shown.forEach(c => { if (c.t !== 'end') { const t = c.t === 'most' ? 'vote' : c.t; counts[t] = (counts[t] || 0) + 1; } });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 2);
    return {
      title: 'Santé !',
      sub: `${plural(k, 'carte', 'cartes')} en ${min} min`,
      tiles: [{ v: k, l: k > 1 ? 'cartes jouées' : 'carte jouée' }, ...top.map(([t, v]) => ({ v, l: COUNTED[t][v > 1 ? 1 : 0] }))],
      body: k ? `<p class="hint center">Le plus souvent tiré au sort : ${names[most] ? `<b>${names[most].replace(/</g, '&lt;')}</b>` : ''} (${plural(st.named[most], 'carte', 'cartes')}).</p>` : ''
    };
  },
  roundScreen(api, game) {
    const fresh = game.st.cur < 0;
    if (fresh) { advance(api, game); api.save(); }   // première carte
    return roundScreen(api, game, fresh);
  },
  editorBody: () => ({ body: '', status: { ok: true, html: '' } }),

  actions(api) {
    const g = () => api.game();
    return {
      'to.next': () => {
        if (reveal()) return;   // le paquet se mélange encore : d'abord la première carte
        const game = g();
        if (look(game.st, limitOf(game)).last) { throwCard(); api.endGame(game); return; }
        const c = advance(api, game);
        if (!c) { api.toast('Plus de cartes avec ces réglages'); return; }
        throwCard();
        buzz(c.t === 'virus' || c.t === 'end' ? [20, 40, 20] : 8);
        api.save(); api.render();
      },
      'to.back': () => {
        const game = g(); if (game.st.cur <= 0) return;
        bringBack();
        T.back(game.st); api.save(); api.render();
      },
      'to.timer': (d, el) => startTimer(el, +d.s || 7),
      // question secrète : visible tant que le doigt appuie (ui.js, data-hold) ; au clavier, Entrée l'affiche ou la cache
      'to.peek': (d, el, e) => { if (e && e.detail === 0) el.classList.toggle('held'); },
      // le rebondissement, une fois dévoilé, le reste
      'to.twist': (d, el) => { if (el.classList.contains('held')) return; el.classList.add('held'); buzz([20, 40, 20]); play('temps'); },
      'to.rules': () => {
        const st = g().st;
        api.sheet({ title: 'Règles en cours', body: `<ul class="card list claims">${st.active.map(v => `<li class="claim">${v.html}</li>`).join('')}</ul>
          <p class="hint">L’app annonce la fin de chaque règle.</p>` });
      }
    };
  }
};
