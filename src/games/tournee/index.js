/* Module « Tournée » (jeu à boire, façon Picolo) pour Ardoise.
   Des cartes défis, votes, duels et règles qui citent les joueurs. Pas de score : on joue,
   l'app se charge de tirer les joueurs équitablement, de ne pas répéter les cartes d'une soirée
   à l'autre et d'annoncer la fin des règles en cours. */
import * as T from './logic.js';
import { CARDS, TYPES } from './cards.js';
import { RULES_HTML } from './rules-fr.js';
import { icon, plural, buzz } from '../../core/ui.js';

const OPTIONS = [
  { key: 'level', label: 'Gorgées', type: 'choice', prominent: true, def: 'normal',
    choices: [['soft', 'Légères'], ['normal', 'Normales'], ['strong', 'Corsées']],
    desc: o => ({ soft: '1 ou 2 gorgées par carte.', normal: '1 à 3 gorgées par carte.', strong: '2 à 4 gorgées par carte (le double pour les gages).' })[o.level] },
  { key: 'length', label: 'Durée', type: 'choice', def: '40',
    choices: [['40', '40 cartes'], ['80', '80 cartes'], ['0', 'Sans fin']],
    desc: o => (+o.length ? `La partie s’arrête après ${o.length} cartes.` : 'Vous arrêtez quand vous voulez, depuis le menu ⋯.') },
  { key: 'dares', label: 'Défis et duels', type: 'toggle', def: true, desc: () => 'Des gages à relever, seul ou à deux.' },
  { key: 'virus', label: 'Règles', type: 'toggle', def: true, desc: () => 'Des règles qui durent quelques cartes (interdit de dire « oui »…). L’app annonce leur fin.' },
  { key: 'never', label: 'Je n’ai jamais', type: 'toggle', def: true, desc: () => 'Ceux qui l’ont fait boivent.' }
];
const BLOCKED = { dares: ['dare', 'duel'], virus: ['virus'], never: ['never'] };
const ICON = { all: 'players', never: 'glass', vote: 'players', duel: 'star', dare: 'star', give: 'glass', game: 'cards', prefer: 'cards', virus: 'alert', end: 'check' };

const byId = id => CARDS.find(c => c.id === id);
const limitOf = game => +game.options.length || 0;
const allow = game => card => !Object.entries(BLOCKED).some(([k, types]) => game.options[k] === false && types.includes(card.t));

/* Cartes déjà vues, d'une soirée à l'autre (sur cet appareil) : elles repassent en dernier. */
const SEEN_KEY = 'ardoise.tournee.seen';
function loadSeen() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } }
function markSeen(id) {
  try {
    let s = loadSeen(); if (s.includes(id)) return;
    s.push(id); if (s.length >= CARDS.length) s = [id];   // tout vu : on repart de zéro
    localStorage.setItem(SEEN_KEY, JSON.stringify(s));
  } catch (e) { /* stockage indisponible : pas grave */ }
}

let anim = '';   // 'in' (carte suivante) ou 'back' (précédente)

function draw(api, game) {
  const c = T.next(game.st, { byId, names: api.names(game), level: game.options.level, allow: allow(game), refill: () => T.makeOrder(CARDS, loadSeen()) });
  if (c && c.t !== 'end') markSeen(c.id);
  return c;
}

function roundScreen(api, game) {
  const st = game.st, c = st.shown[st.cur], lim = limitOf(game);
  const k = st.shown.slice(0, st.cur + 1).filter(x => x.t !== 'end').length;
  const rules = st.active.length;
  const html = c ? `
    <button class="tc tc-${c.t} ${anim}" data-act="to.next" aria-label="Carte suivante">
      <span class="tc-k">${icon(ICON[c.t] || 'cards', 18)}${TYPES[c.t]}</span>
      <span class="tc-x">${c.html}</span>
      <span class="tc-h">Touchez pour continuer</span>
    </button>
    ${rules ? `<button class="link center" data-act="to.rules">${icon('alert', 16, 'style="display:inline;vertical-align:-3px"')} ${plural(rules, 'règle en cours', 'règles en cours')}</button>` : ''}`
    : '<div class="empty"><p>Plus de cartes disponibles avec ces réglages.</p></div>';
  anim = '';
  return {
    title: lim ? `Carte ${k} sur ${lim}` : `Carte ${k}`, sub: 'Tournée',
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
    body: `${lim ? `<div class="track" aria-hidden="true"><i style="width:${Math.min(1, k / lim) * 100}%"></i></div>` : ''}${html}`,
    bar: `<div class="tc-nav"><button class="btn btn-secondary" data-act="to.back" aria-label="Carte précédente" ${st.cur > 0 ? '' : 'disabled'}>${icon('back', 22)}</button>
      <button class="btn btn-primary" data-act="to.next">${lim && k >= lim && st.cur === st.shown.length - 1 ? 'Terminer la tournée' : 'Carte suivante'} ${icon('next', 20)}</button></div>`
  };
}

export default {
  id: 'tournee',
  kind: 'drink',
  free: true,            // pas de score : l'écran de jeu est le paquet de cartes
  name: 'Tournée',
  tagline: 'Défis, votes, duels et règles · façon Picolo',
  players: { min: 2, max: 16 },
  winner: 'highest',
  formats: [],
  options: OPTIONS,
  optionsSub: 'Choisissez les cartes du paquet',
  rulesHtml: RULES_HTML,

  defaultOptions() { return Object.fromEntries(OPTIONS.map(d => [d.key, d.def])); },
  visibleOptions() { return OPTIONS; },
  optionsSummary(o) {
    const off = OPTIONS.filter(d => d.type === 'toggle' && o[d.key] === false).map(d => d.label.toLowerCase());
    return [+o.length ? `${o.length} cartes` : 'Sans fin', off.length ? `sans ${off.join(', ')}` : 'toutes les cartes'].join(' · ');
  },

  setup(game) {
    game.st = T.makeState(T.makeOrder(CARDS, loadSeen()), game.playerIds.length);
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
    const count = t => st.shown.filter(c => c.t === t).length;
    const most = st.named.indexOf(Math.max(...st.named));
    return {
      title: 'Santé !',
      sub: `${plural(k, 'carte', 'cartes')} en ${min} min`,
      tiles: [
        { v: k, l: k > 1 ? 'cartes jouées' : 'carte jouée' },
        { v: count('virus'), l: count('virus') > 1 ? 'règles lancées' : 'règle lancée' },
        { v: count('duel'), l: count('duel') > 1 ? 'duels' : 'duel' }
      ],
      body: k ? `<p class="hint center">Le plus souvent tiré au sort : ${names[most] ? `<b>${names[most].replace(/</g, '&lt;')}</b>` : ''} (${plural(st.named[most], 'carte', 'cartes')}).</p>` : ''
    };
  },
  roundScreen(api, game) {
    if (game.st.cur < 0) { draw(api, game); api.save(); }   // première carte
    return roundScreen(api, game);
  },
  editorBody: () => ({ body: '', status: { ok: true, html: '' } }),

  actions(api) {
    const g = () => api.game();
    return {
      'to.next': () => {
        const game = g(), st = game.st, lim = limitOf(game);
        if (lim && T.playedCount(st) >= lim && st.cur === st.shown.length - 1) { api.endGame(game); return; }
        const c = draw(api, game);
        if (!c) { api.toast('Plus de cartes avec ces réglages'); return; }
        anim = 'in'; buzz(c.t === 'virus' || c.t === 'end' ? [20, 40, 20] : 8);
        api.save(); api.render();
      },
      'to.back': () => { const game = g(); T.back(game.st); anim = 'back'; api.save(); api.render(); },
      'to.rules': () => {
        const st = g().st;
        api.sheet({ title: 'Règles en cours', body: `<ul class="card list claims">${st.active.map(v => `<li class="claim">${v.html}</li>`).join('')}</ul>
          <p class="hint">L’app annonce la fin de chaque règle.</p>` });
      }
    };
  }
};
