/* Ardoise — coquille de l'application : navigation, écrans communs, modification des manches.
   Chaque jeu (src/games/<jeu>/) fournit sa logique de points et son écran de saisie. */
import { createStore, playerByName, normName, uid, emptyDb, parseBackup, backupState } from './core/store.js';
import { flatName, sameName, findPlayers, byName, hueOf, metInGame, mergePlayers, people, removePlayer } from './core/players.js';
import { played, totals, ranking, winners, playerStats, recentPlayers, lastPlayed, winnerMode } from './core/scoring.js';
import { GAMES, getGame } from './games/registry.js';
import { gamesOf, gameStats } from './games/stats.js';
import { lineChart, barChart, placeChart, installChartTips } from './core/charts.js';
import { champGames, standings, phase, defaultYear } from './core/championship.js';
import { compare as faceToFace, opponents } from './core/compare.js';
import {
  on, installDispatcher, noClick, esc, sign, num, plural, icon, LOGO, avatar, setHues, toggle, segmented,
  toast, openSheet, closeSheet, sheetOpen, shake, buzz, shortDate, monthLabel, warmDates, ask, run, setErrorHandler, fr, page, tic
} from './core/ui.js';
import { still, scene, settle, settleBig } from './core/motion.js';
import { installDeck } from './core/deck.js';
import { installFilm, filmHtml, frames } from './core/film.js';
import { update } from './core/live.js';
import { progressParts, marksHtml, drawMark } from './core/tally.js';
import { playBoard, jumpBoard } from './core/board.js';
import { installSound, soundReady, play } from './core/sound.js';
import { installGlass, chooseTab } from './core/glass.js';
import { installEdge } from './core/edge.js';
import { fanHtml, seatFan, dealFan, installFan, gripFan, throwCard, catchCard } from './core/fan.js';
import { shot, mute, openCard, tripNow, opening, sponge, duelOf, duel } from './core/scenes.js';

const VERSION = '4.5.2';
// Tous les fichiers de l'app se sont chargés : le filet de sécurité du démarrage (index.html) n'a plus à intervenir.
window.ardoiseReady = true;
try { sessionStorage.removeItem('ardoise.bootRetry'); } catch (e) { /* rien */ }
const store = createStore(localStorage);
let db = store.load();
setHues(name => hueOf(db.players, name));
let route = { name: 'home', params: {} };
let setup = null;      // brouillon de nouvelle partie
let draft = null;      // brouillon de modification de manche
let shown = null;      // dernier classement affiché, pour animer une manche modifiée

// Verdict « partie lisible » gardé par partie entre deux enregistrements : naviguer ne recalcule pas tout l'historique.
let okSeen = new WeakMap();
const save = () => { okSeen = new WeakMap(); if (!store.save(db)) toast('Enregistrement impossible : stockage plein ?'); };
/** Les sons sont là par défaut ; les Réglages les coupent. */
const soundOn = () => db.prefs.sound !== false;
const gameById = id => db.games.find(g => g.id === id);
const playerById = id => db.players.find(p => p.id === id);
const nameOf = id => (playerById(id) || { name: '?' }).name;
const playerNamesOf = game => game.playerIds.map(nameOf);
// Concurrents classés : les joueurs, ou les équipes dans les jeux en équipes (Jass)
const namesOf = game => { const m = modOf(game), p = playerNamesOf(game); return m && m.sides ? m.sides(game, p) : p; };
const teamGame = game => { const m = modOf(game); return !!(m && m.sides && m.sides(game, playerNamesOf(game)).length !== game.playerIds.length); };
// Nombre de joueurs autorisé (il peut dépendre de la variante choisie, ex. Jass)
const rangeOf = (mod, options) => (typeof mod.players === 'function' ? mod.players(options || {}) : mod.players);
const unitOf = (mod, n, g) => (mod.unit ? mod.unit(n, g) : (Math.abs(n) > 1 ? 'points' : 'point'));
// On note seulement qui gagne (Uno, Poker…) : le total compte des victoires
const winsOf = (mod, g) => (typeof mod.wins === 'function' ? mod.wins(g) : !!mod.wins);
// Ce que le gagnant affiche : son total, ou le résultat propre au jeu (Fléchettes : en combien de volées)
const resultOf = (mod, g) => (mod.result ? mod.result(g) : null);
// « manche », ou « volée » aux fléchettes
const turnOf = (mod, g) => (mod.turn ? mod.turn(g) : 'manche');
const modOf = game => getGame(game.gameId);
// Nom affiché d'une partie : celui du jeu, ou celui choisi par les joueurs (compteur libre)
const titleOf = g => { const m = modOf(g); return m ? (m.title ? m.title(g) : m.name) : '?'; };
// Clé d'un jeu pour l'historique et les statistiques (un jeu libre = son nom)
const gameKey = g => { const m = modOf(g); return m && m.statKey ? m.statKey(g) : g.gameId; };
const manualOf = (mod, g) => (typeof mod.manualEnd === 'function' ? mod.manualEnd(g) : !!mod.manualEnd);
// Jeux à boire : le « score » compte des gorgées (pas de vert/rouge, pas de « victoire »)
const isDrink = mod => !!mod && mod.kind === 'drink';
// Jeux sans score (cartes défis) : pas de classement, l'écran de jeu est le paquet de cartes
const isFree = mod => !!mod && !!mod.free;
const gameTotals = (game, upto) => totals(modOf(game), game, upto);
/* Partie lisible : son jeu existe et ses manches se calculent. Une partie abîmée (données modifiées à la main,
   jeu retiré de l'app…) est écartée des listes au lieu de tout faire planter ; les Réglages proposent de l'effacer. */
const okGame = g => {
  if (okSeen.has(g)) return okSeen.get(g);
  const m = modOf(g); let ok = false;
  if (m) try { if (!isFree(m)) totals(m, g); progressOf(g); ok = true; } catch (e) { ok = false; }
  okSeen.set(g, ok);
  return ok;
};
const liveGames = () => db.games.filter(okGame);
function progressOf(game) {
  const p = modOf(game).progress(game, gameTotals(game)), done = played(game);
  return { ...p, done, ...progressParts(p, done) };
}
/** L'avancement : un bâton par manche ; une barre quand on joue jusqu'à un score. `from` : d'où part la barre. */
function progressHtml(p, { label = '', from = p.track } = {}) {
  if (!p.marks && p.track === null) return '';
  const bar = p.track === null ? '' : `<span class="track" ${label ? `role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p.track * 100)}"` : ''}><i style="width:${from * 100}%"></i></span>`;
  // sans fin prévue, « Manche 8 » est déjà écrit au-dessus : rien de plus à lire
  return `<span class="prog">${p.marks ? marksHtml(p.marks, { label: bar || p.ratio === null ? '' : label }) : ''}${bar}</span>`;
}

/* ═══════════════ Navigation et rendu ═══════════════ */
// Profondeur de navigation : on glisse vers la gauche en avançant, vers la droite en revenant
const DEPTH = { home: 0, players: 0, history: 1, champ: 1, compare: 1, newgame: 1, newgamePick: 1, game: 2, end: 2, round: 3 };
// En revenant sur une liste (accueil, historique, joueurs), on retrouve l'endroit où l'on était
const scrollMem = {};
let histFilters = {};   // filtres de l'historique, retrouvés en revenant d'une partie ouverte depuis lui
let cmpPair = null;     // les deux joueurs du face-à-face, retrouvés de même
let reading = null;     // la fiche de joueur ouverte, { id, k } : on y revient en quittant ce qu'on a ouvert d'elle
const keeps = name => ['home', 'history', 'players', 'champ', 'compare'].includes(name);
/** Change d'écran. `via` : la scène qui mène de l'un à l'autre, à qui l'on confie la photo de l'écran quitté ;
    `plain` : sans scène, le nouvel écran arrive simplement ; `bare` : il est là, sans arriver. */
function go(name, params = {}, { via = null, plain = false, bare = false } = {}) {
  closeSheet(true);
  // du choix du jeu à l'accueil, l'écran redevient la carte qu'on avait lancée (core/fan.js)
  if (!via && !plain && name === 'home' && route.name === 'newgame' && !(setup && setup.gameId)) { settleBig(); via = catchCard; }
  scrollMem[route.name] = page().scrollTop;
  if (route.name === 'history') histFilters = { game: route.params.game || null, player: route.params.player || null, card: route.params.card };
  // de l'écran d'une partie à un autre de la même partie, on n'oublie pas d'où elle a été ouverte
  if (['game', 'round', 'end'].includes(name) && !params.from && [route.params.id, route.params.gid].includes(params.id)) params = { ...originOf(route.params.origin || route.params), ...params };
  const from = DEPTH[route.name] ?? 0, to = DEPTH[name] ?? 0;
  const dir = to > from ? 'fwd' : to < from ? 'back' : 'fade';
  // entre l'accueil et la partie en cours, c'est la carte qui s'ouvre ou se replie (core/scenes.js)
  const id = name === 'home' ? route.params.id : params.id, back = name === 'home' && ['game', 'round'].includes(route.name);
  const card = !via && !plain && !still() && (back || (route.name === 'home' && name === 'game' && resumes(id))), at = card ? tripNow() : null;
  const ghost = card || (via && !still()) ? shot() : null;
  route = { name, params };
  render({ enter: dir, bare: bare || !!ghost });
  const keep = dir === 'back' && keeps(name);
  page().scrollTop = keep ? scrollMem[name] || 0 : 0;
  if (name === 'players' && params.card) reopenCard();
  if (!ghost) return;
  if (via) via(ghost);
  else if (back && !resumes(id)) { ghost.remove(); arrive(dir); } else openCard({ ghost, back, at });
}
/** La carte « Partie en cours » de l'accueil est-elle celle de cette partie ? */
const resumes = id => { const c = document.querySelector('#view > .resume'); return !!c && !!id && c.dataset.id === id; };
/** Retour depuis une partie : vers la liste d'où on l'a ouverte (historique, championnat, face-à-face), sinon vers l'accueil. */
const backFrom = p => (p.from === 'history' ? { to: 'history', keep: 1, label: 'Historique' }
  : p.from === 'champ' && p.champ ? { to: 'champ', id: p.champ, label: 'Championnat' }
  : p.from === 'compare' ? { to: 'compare', label: 'Face-à-face' } : p.from === 'card' ? toCard(p.card) : { to: 'home', label: 'Accueil' });
/** D'où une partie a été ouverte. */
const originOf = ({ from, champ, card }) => (from ? { from, champ, card } : {});
/** Retour à la fiche d'un joueur, dans l'onglet Joueurs. */
const toCard = c => ({ to: 'players', card: c, label: `Fiche de ${esc(nameOf(c.id))}` });
/** On revient à l'onglet Joueurs : la fiche qu'on lisait se rouvre, et le jeu qu'on y regardait. */
function reopenCard() {
  const { id, k } = route.params.card;
  delete route.params.card;
  playerSheet(id);
  if (k) playerGameSheet(id, k);
}
document.addEventListener('click', e => { if (e.target.closest('.step-b')) buzz(); }, true);

/* Un nouvel écran remplace l'ancien et arrive dans le sens de la navigation. Le même écran, après une saisie,
   est seulement mis à jour : ce qui n'a pas changé ne bouge pas, ce qui change roule ou glisse (core/live.js).
   s.live === false : l'écran est toujours redessiné (jeux de cartes, où chaque carte est redonnée). */
let enterTimer = 0, painted = 0;
/** Le nouvel écran arrive en glissant dans ce sens ('' : il est là, simplement). */
function arrive(dir) {
  const tb = document.getElementById('topbar'), view = document.getElementById('view'), dirs = ['fwd', 'back', 'fade'];
  clearTimeout(enterTimer);
  tb.classList.remove(...dirs); view.classList.remove('enter', ...dirs);
  if (!dir) return;
  tb.classList.add(dir);
  void view.offsetWidth; view.classList.add('enter', dir);
  enterTimer = setTimeout(() => arrive(''), 800);
}
/** La barre du haut d'un écran. */
function headOf(s) {
  return s.large
    ? `${LOGO}<div class="tb-txt"><h1 class="tb-title">${s.title}</h1></div>${s.right || ''}`
    : `${s.back ? `<button class="icon-btn" data-act="go" data-to="${s.back.to}" ${s.back.id ? `data-id="${s.back.id}"` : ''} ${s.back.keep ? 'data-keep="1"' : ''} ${s.back.card ? `data-card="${s.back.card.id}" data-k="${esc(s.back.card.k || '')}"` : ''} aria-label="${s.back.label || 'Retour'}">${icon('back')}</button>` : ''}
       <div class="tb-txt">${s.sub ? `<span class="tb-sub">${s.sub}</span>` : ''}<h1 class="tb-title">${s.title}</h1></div>${s.right || ''}`;
}
/** Donne au contenu la place que prennent les barres posées dessus. */
function fitBars(app = document.querySelector('.app')) {
  const part = c => [...app.children].find(e => e.classList.contains(c) && e.offsetHeight), low = part('bar') || part('tabs'), top = part('topbar');
  app.style.setProperty('--top', `${top ? top.offsetHeight : 0}px`);
  app.style.setProperty('--bot', `${low ? app.clientHeight - low.offsetTop : 0}px`);
  seatFan(app);
}
/** Cet écran à onglets tient-il sur une seule page ? Mesuré à part, sans rien montrer. */
function fitsPage(s) {
  const probe = document.createElement('div'), tabs = document.getElementById('tabs').cloneNode(true);
  probe.className = 'app one probe';
  probe.innerHTML = `<header class="topbar large">${headOf(s)}</header><main class="view">${s.body}</main>`;
  tabs.hidden = false;
  probe.append(tabs);
  document.body.append(probe);
  fitBars(probe);
  const view = probe.querySelector('.view'), ok = view.scrollHeight <= view.clientHeight;
  probe.remove();
  return ok;
}
/** L'écran a changé de taille (téléphone tourné, police arrivée) : l'accueil montre-t-il encore ce qu'il faut ? */
function refit() {
  if (route.name !== 'home') return;
  const s = SCREENS.home(), shows = document.querySelectorAll('#view .list > li').length;
  if (s.one !== document.querySelector('.app').classList.contains('one') || (s.rows || 0) !== shows) render();
}
/** L'écran `name` tel qu'on va le retrouver, en image, sans y aller (core/edge.js). */
function preview(name, params) {
  const was = { route, shown, gameId: setup && setup.gameId };
  let s = null;
  try { route = { name, params }; s = SCREENS[name](params, {}); } catch (e) { console.error(e); }
  ({ route, shown } = was);
  if (setup) setup.gameId = was.gameId;
  if (!s) return null;
  const under = shot(), part = c => under.querySelector(`.app > .${c}`), y = keeps(name) ? scrollMem[name] || 0 : 0;
  part('topbar').className = `topbar ${s.large ? 'large' : ''} ${y > 4 ? 'scrolled' : ''}`;
  part('topbar').innerHTML = headOf(s);
  part('view').className = 'view';
  part('view').innerHTML = s.body;
  part('bar').innerHTML = s.bar || '';
  part('tabs').hidden = !s.tab;
  part('tabs').style.setProperty('--tab', s.tab === 'players' ? 1 : 0);
  part('tabs').querySelectorAll('.tab').forEach((t, i) => t.classList.toggle('on', i === (s.tab === 'players' ? 1 : 0)));
  under.firstChild.classList.toggle('one', !!s.one);
  under.querySelectorAll('*').forEach(mute);
  fitBars(under.firstChild);
  lastRounds(part('view'));
  part('view').scrollTop = y;
  return under;
}
function paint(opts = {}) {
  const screen = SCREENS[route.name] || SCREENS.home;
  const s = screen(route.params, opts);
  if (!s) return;
  const enter = opts.enter === true ? 'fade' : opts.enter || '';
  const tb = document.getElementById('topbar'), view = document.getElementById('view');
  const live = !enter && !!view.firstElementChild;
  if (live) settleBig(); else settle();   // ce qui bougeait encore sur l'écran d'avant se termine
  tb.classList.toggle('large', !!s.large);
  const head = headOf(s);
  if (live) update(tb, head); else tb.innerHTML = head;
  fitBars();   // avant le contenu : ce qui bouge se mesure à sa vraie place
  if (live && s.live !== false) update(view, s.body); else view.innerHTML = s.body;
  if (!live) lastRounds(view);
  if (!live) arrive(opts.bare ? '' : enter);   // bare : une scène s'occupe de l'arrivée
  update(document.getElementById('bar'), s.bar || '', { play: !opts.bare });
  const tabs = document.getElementById('tabs'), away = tabs.hidden;
  tabs.hidden = !s.tab;
  document.querySelector('.app').classList.toggle('one', !!s.one);
  fitBars();
  if (s.tab) {
    ['home', 'players'].forEach(t => document.getElementById('tab-' + t).classList.toggle('on', t === s.tab));
    tabs.style.setProperty('--tab', s.tab === 'players' ? 1 : 0);
    chooseTab(s.tab === 'players' ? 1 : 0, away);
  }
  document.title = s.large ? 'Ardoise' : `${s.title.replace(/<[^>]+>/g, '')} · Ardoise`;
  keepAwake(['game', 'round'].includes(route.name));
  // les animations d'après affichage sont un plus : une erreur dedans ne casse pas l'écran ; si l'écran a déjà changé, on les oublie
  const turn = ++painted;
  if (s.after) requestAnimationFrame(() => { if (turn === painted) try { s.after(live, opts); } catch (e) { console.error(e); } });
}

/* ═══════════════ Filets de sécurité ═══════════════
   Un écran qui ne s'affiche pas renvoie à l'accueil ; si l'accueil non plus, un écran de secours
   permet de recharger ou d'exporter les données. Une action qui échoue est signalée, l'écran redessiné. */
let lastRenderFail = 0, lastActionFail = 0;
function render(opts = {}) {
  syncTournee();
  try { paint(opts); } catch (e) {
    console.error(e);
    const loop = Date.now() - lastRenderFail < 2000; lastRenderFail = Date.now();
    try { closeSheet(true); } catch (x) { /* rien */ }
    if (!loop && route.name !== 'home') {
      try { route = { name: 'home', params: {} }; paint({ enter: 'fade' }); toast('Cet écran n’a pas pu s’afficher', 3600); return; } catch (x) { console.error(x); }
    }
    crashScreen();
  }
}
function crashScreen() {
  const tb = document.getElementById('topbar');
  tb.className = 'topbar large';
  tb.innerHTML = `${LOGO}<div class="tb-txt"><h1 class="tb-title">Ardoise</h1></div>`;
  document.getElementById('view').innerHTML = `<div class="empty"><p><b>Un problème empêche l’affichage.</b><br>Vos parties restent enregistrées sur cet appareil.</p></div>
    <button class="btn btn-primary" data-act="reload">Recharger l’app</button>
    <button class="btn btn-secondary" data-act="export">Exporter une sauvegarde</button>`;
  document.getElementById('bar').innerHTML = '';
  document.getElementById('tabs').hidden = true;
}
setErrorHandler(e => {
  console.error(e);
  if (Date.now() - lastActionFail < 1500) return;
  lastActionFail = Date.now();
  toast('Cette action n’a pas abouti', 3000);
  render();   // l'écran reflète de nouveau l'état réel des données
});

/* Pendant une partie, l'écran reste allumé tant qu'on s'en sert : 2 minutes après le dernier toucher,
   le téléphone reprend sa mise en veille habituelle (l'écran allumé est ce qui use le plus la batterie).
   Un toucher le garde de nouveau allumé. */
const WAKE_IDLE = 2 * 60e3;
let wake = null, wakeWanted = false, wakeBusy = false, wakeFails = 0, lastUse = Date.now(), idleTimer = null;
const wakeNeeded = () => wakeWanted && document.visibilityState === 'visible' && Date.now() - lastUse < WAKE_IDLE;
async function syncWake() {
  if (wakeBusy || wakeFails > 2 || !('wakeLock' in navigator)) return;
  const want = wakeNeeded();
  if (want === !!wake) return;
  wakeBusy = true;
  try {
    if (want) {
      const w = await navigator.wakeLock.request('screen');
      wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; });
    } else { const w = wake; wake = null; await w.release(); }
  } catch (e) { wake = null; wakeFails++; } finally { wakeBusy = false; }
  if (wakeNeeded() !== !!wake) syncWake();   // l'écran ou la partie a changé pendant la demande
}
function keepAwake(on) {
  const was = wakeWanted;
  wakeWanted = on;
  if (on && !was) armIdle();
  syncWake();
}
// un seul minuteur, réarmé au plus une fois par toucher : rien ne tourne quand l'écran est posé
function armIdle() {
  clearTimeout(idleTimer);
  idleTimer = wakeWanted ? setTimeout(syncWake, WAKE_IDLE + 500) : null;
}
function used() {
  lastUse = Date.now();
  if (!wakeWanted) return;
  armIdle();
  if (!wake) syncWake();
}
document.addEventListener('pointerdown', used, { capture: true, passive: true });
document.addEventListener('keydown', used, { capture: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') used(); else { syncWake(); settle(); } });

page().addEventListener('scroll', () => {
  document.getElementById('topbar').classList.toggle('scrolled', page().scrollTop > 4);
}, { passive: true });

/* ═══════════════ Morceaux d'interface communs ═══════════════ */
// Vert / rouge seulement quand des points en plus sont une bonne nouvelle (Skull King) ;
// au Skyjo, où le plus petit score gagne, les points restent neutres.
const plainScore = (mod, game) => isDrink(mod) || winnerMode(mod, game) === 'lowest';
const tone = (mod, game, v) => (plainScore(mod, game) ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
/** Comment le classement écrit ses nombres. */
const rankFmt = (mod, game) => ({ num, delta: v => (isDrink(mod) || winsOf(mod, game) ? (v ? `+${num(v)}` : '') : sign(v)), tone: v => tone(mod, game, v), crown: !isDrink(mod) });
const roundsLabel = (mod, n, g) => (mod.roundsLabel ? mod.roundsLabel(n, g) : plural(n, 'manche', 'manches'));
/** Le classement. `after(live)` le met en mouvement : après une manche validée (`animate`), ou après une manche
    modifiée si l'écran était déjà là (`live`). */
function rankCard(game, animate) {
  const mod = modOf(game), names = namesOf(game), rows = ranking(mod, game), n = played(game), drink = isDrink(mod);
  // colonne Total à la largeur du plus long total affiché (celui d'avant la manche compris) : la place libérée revient aux prénoms
  const tw = Math.max(2, ...rows.map(r => Math.max(num(r.total).length, animate ? num(r.total - r.delta).length : 0)));
  const fmt = rankFmt(mod, game);
  const html = `<section class="section"><div class="section-h"><h2 class="label">${drink ? 'Gorgées' : 'Classement'}</h2><span class="label">${mod.totalLabel ? mod.totalLabel(game) : winsOf(mod, game) ? 'Victoires' : 'Total'}</span></div>
    <div class="card rank" style="--tw:${tw}">${rows.map(r => `
    <div class="rank-row ${r.rank === 1 ? 'first' : ''}" data-pi="${r.i}" data-key="r${r.i}"><div class="rr">
      <span class="rank-pos">${r.rank === 1 && n && !drink ? icon('crown', 20, 'role="img" aria-label="En tête"') : `<span>${r.rank}</span>`}</span>
      ${avatar(names[r.i], r.rank === 1 && n ? 'lead' : '')}
      <span class="rank-n">${esc(names[r.i])}</span>
      ${n ? `<span class="rank-d ${fmt.tone(r.delta)}">${fmt.delta(r.delta)}</span>` : ''}
      <span class="rank-total">${num(r.total)}</span>
    </div></div>`).join('')}</div></section>`;
  const last = shown;
  shown = { id: game.id, n, rows };
  const after = live => {
    const card = document.querySelector('#view .card.rank');
    if (!card || !n) return;
    if (animate) playBoard(card, ranking(mod, { ...game, status: 'playing', cur: n - 1 }), rows, { ...fmt, first: n === 1 });
    else if (live && last && last.id === game.id && last.n && rows.some((r, k) => r.i !== last.rows[k].i || r.total !== last.rows[k].total)) jumpBoard(card, last.rows, rows, fmt);
  };
  return { html, rows, fmt, after };
}

/** La feuille de score s'ouvre sur la dernière manche, sans colonne coupée : « +10 » à moitié caché se lirait « 0 ». */
const lastRounds = view => view.querySelectorAll('.sheet-wrap').forEach(e => {
  e.scrollLeft = e.scrollWidth;
  if (!e.scrollLeft) return;
  const [nm, ...cols] = e.querySelectorAll('th'), edge = nm.getBoundingClientRect().right, first = cols.find(c => c.getBoundingClientRect().left >= edge - 1);
  if (!first) return;
  e.style.paddingRight = `${16 + Math.ceil(first.getBoundingClientRect().left - edge)}px`;
  e.scrollLeft = e.scrollWidth;
});
function scoreSheet(game) {
  const mod = modOf(game), names = namesOf(game), n = played(game);
  if (!n) return '';
  const pts = Array.from({ length: n }, (_, r) => mod.roundPoints(game, r));
  let h = '<table class="tbl"><thead><tr><th class="nm" scope="col"><span class="sr">Joueur</span></th>';
  for (let r = 0; r < n; r++) {
    const hd = mod.roundHead(game, r);
    h += `<th scope="col"><button class="th-btn" data-act="edit" data-r="${r}" aria-label="Modifier la ${turnOf(mod, game)} ${r + 1}">${hd.label}<small>${hd.sub}</small></button></th>`;
  }
  h += '</tr></thead><tbody>';
  names.forEach((nm, i) => {
    h += `<tr><td class="nm">${esc(nm)}</td>${pts.map(p => `<td class="${tone(mod, game, p[i])}">${(isDrink(mod) || winsOf(mod, game)) && !p[i] ? '<span class="zero">·</span>' : winsOf(mod, game) ? icon('crown', 18, 'role="img" aria-label="Gagne"') : plainScore(mod, game) ? num(p[i]) : sign(p[i])}</td>`).join('')}</tr>`;
  });
  return `<section class="section"><div class="section-h"><h2 class="label">Feuille de score</h2></div>
    <div class="card pad"><div class="sheet-wrap">${h}</tbody></table></div>
    <p class="hint" style="margin-top:8px">Touchez une ${turnOf(mod, game)} pour la modifier.</p></div></section>`;
}

function gameRow(g) {
  const mod = modOf(g); if (!mod) return '';
  const names = namesOf(g), n = played(g), sub = `<span class="row-s wrap">${shortDate(g.startedAt)} · ${esc(playerNamesOf(g).join(', '))}`;
  let title, val = '';
  if (isFree(mod)) {
    return `<li data-key="${g.id}"><button class="row" data-act="open" data-id="${g.id}">
    <div class="row-txt"><span class="row-t wrap">${esc(titleOf(g))} · ${g.status === 'done' ? 'terminée' : 'En cours'}</span>
    ${sub}</span></div>
    ${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
  }
  if (g.status === 'done' && isDrink(mod)) {
    const w = winners(mod, g), t = gameTotals(g);
    title = `${w.map(i => esc(names[i])).join(' et ')} ${w.length > 1 ? 'ont' : 'a'} le plus bu`;
    val = `<span class="row-v">${num(t[w[0]])}</span>`;
  } else if (g.status === 'done') {
    const w = winners(mod, g), t = gameTotals(g);
    const res = resultOf(mod, g);
    title = `${w.map(i => esc(names[i])).join(' et ')} ${w.length > 1 ? 'à égalité' : teamGame(g) ? 'gagnent' : 'gagne'}`;
    val = `<span class="row-v">${num(res ? res.v : t[w[0]])}</span>`;
  } else title = 'En cours';
  return `<li data-key="${g.id}"><button class="row" data-act="open" data-id="${g.id}">
    <div class="row-txt"><span class="row-t wrap">${esc(titleOf(g))} · ${title}</span>
    ${sub}${g.status === 'done' ? '' : ` · ${roundsLabel(mod, n, g)}`}</span></div>
    ${val}${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
}

/* ═══════════════ Championnats ═══════════════
   Un groupe de joueurs suivi sur une année : qui gagne le plus de parties, tous jeux confondus.
   Le calcul est dans core/championship.js ; ici, les textes et l'écran. Rangé dans l'onglet Joueurs. */
const champById = id => db.championships.find(c => c.id === id);
const champStandings = c => standings(db, c, getGame);
/** « Ana », « Ana et Bob », « Ana, Bob et Cid » (noms déjà échappés). */
const andList = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}` : names.join(''));
/** Où en est l'année, en quelques mots. */
function champWhen(c) {
  const ph = phase(c.year);
  if (ph.state === 'soon') return ph.days > 1 ? `Commence dans ${ph.days} jours` : 'Commence demain';
  if (ph.state === 'live') return ph.days > 1 ? `Encore ${ph.days} jours` : 'Dernier jour';
  return 'Terminé';
}
/** Membres en tête (une victoire au moins), ex æquo compris. */
const champLeaders = s => s.rows.filter(r => r.rank === 1 && r.wins > 0);
/** Qui mène (ou qui a gagné), avec combien de victoires ; null tant que personne n'a gagné. HTML échappé. */
function champLead(c, s) {
  const lead = champLeaders(s), over = phase(c.year).state === 'over';
  if (!lead.length) return null;
  const who = lead.length > 2 ? `${lead.length} joueurs` : andList(lead.map(r => esc(nameOf(r.id))));
  const w = plural(lead[0].wins, 'victoire', 'victoires');
  if (lead.length > 1) return `${who} ${over ? 'ex æquo' : 'à égalité'} · ${w}`;
  return `${who} ${over ? 'a gagné' : 'mène'} · ${w}`;
}
/** Ligne de résumé (onglet Joueurs). */
function champLine(c, s) {
  const ph = phase(c.year), lead = champLead(c, s);
  if (ph.state === 'soon') return `${champWhen(c)} · ${plural(s.members.length, 'joueur', 'joueurs')}`;
  return lead || (ph.state === 'over' ? 'Aucune partie comptée' : 'Aucune partie pour l’instant');
}
function champRow(c) {
  return `<li><button class="row" data-act="champOpen" data-id="${c.id}"><span class="av champ-av">${icon('crown', 20)}</span>
    <div class="row-txt"><span class="row-t">${esc(c.name)}</span><span class="row-s">${champLine(c, champStandings(c))}</span></div>
    ${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
}
/** Fin de partie : une ligne discrète par championnat où la partie compte. */
function champLinks(g) {
  return db.championships.filter(c => champGames(db, c, getGame).some(e => e.g === g)).map(c => {
    const lead = champLead(c, champStandings(c));
    return `<button class="link center champ-link" data-act="champOpen" data-id="${c.id}">${icon('crown', 16)}<span>${esc(c.name)}${lead ? ` · ${lead}` : ''}</span></button>`;
  }).join('');
}
const celebrated = new Set();   // championnats terminés déjà fêtés pendant cette session

/* ═══════════════ Joueurs : les choisir, les retrouver ═══════════════ */
/** Les tuiles de « Nouvelle partie » : ceux de la dernière fois, ceux qu'on a ajoutés, et la porte vers tous les autres. */
function whoGrid() {
  const names = setup.tiles.map(nameOf), more = people(db).some(p => !setup.tiles.includes(p.id));
  return `<div class="crew ${names.some(n => n.length > 10) ? 'wide' : ''}" role="group" aria-label="Joueurs de la partie">${setup.tiles.map((id, k) => {
    const on = setup.playerIds.includes(id);
    return `<button class="crew-b ${on ? 'on' : ''}" data-key="${id}" data-act="setupPick" data-id="${id}" aria-pressed="${on}">${avatar(names[k])}<span>${esc(names[k])}</span>${tic()}</button>`;
  }).join('')}<button class="crew-b all" data-key="all" data-act="setupAll"><span class="av">${icon(more ? 'players' : 'plus', 22)}</span><span>${more ? 'Tous' : 'Ajouter'}</span></button></div>`;
}
/** Le champ qui cherche un joueur, et propose de le créer s'il n'existe pas. */
const finder = (q, input, enter) => `<div class="finder"><input class="field" id="find" type="text" maxlength="16" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" enterkeyhint="done"
  placeholder="Chercher ou ajouter un nom" aria-label="Chercher ou ajouter un nom" value="${esc(q)}" data-input="${input}" data-enter="${enter}"></div>`;
const newRow = (q, act) => (normName(q) && !sameName(people(db), q) ? `<ul class="card list" data-key="new"><li><button class="row" data-act="${act}"><span class="av">${icon('plus', 20)}</span>
  <div class="row-txt"><span class="row-t">Ajouter « ${esc(normName(q))} »</span><span class="row-s">Nouveau joueur</span></div></button></li></ul>` : '');
/** Ce que désigne la recherche quand on valide au clavier : le nom exact, ou le seul trouvé. */
const meant = q => { const hits = findPlayers(people(db), q); return sameName(people(db), q) || (hits.length === 1 ? hits[0] : null); };

/** Un joueur supprimé ne revient pas si quelqu'un d'autre porte son nom depuis. */
const nameTaken = p => { const taken = !!p.gone && !!sameName(people(db), p.name); if (taken) toast('Ce nom est déjà pris'); return taken; };

let findQ = '';
function whoSheet() {
  const last = lastPlayed(db), found = findPlayers(people(db), findQ).slice().sort(byName), n = setup.playerIds.length;
  const ul = away => {
    const ps = found.filter(p => !!p.away === away);
    return ps.length ? `<ul class="card list">${ps.map(p => {
      const on = setup.playerIds.includes(p.id);
      return `<li data-key="${p.id}"><button class="row" role="checkbox" aria-checked="${on}" data-act="whoPick" data-id="${p.id}">${avatar(p.name)}
        <div class="row-txt"><span class="row-t">${esc(p.name)}</span><span class="row-s">${shortDate(last[p.id]) || 'Pas encore joué'}</span></div><span class="tick-o ${on ? 'on' : ''}">${icon('check', 16)}</span>${tic()}</button></li>`;
    }).join('')}</ul>` : '';
  };
  const away = ul(true);
  openSheet({ title: 'Tous les joueurs',
    body: `${finder(findQ, 'whoFind', 'whoEnter')}${ul(false)}${newRow(findQ, 'whoCreate')}${away ? `<section class="section" data-key="away"><h3 class="label">Rangés</h3>${away}</section>` : ''}`,
    foot: `<button class="btn btn-primary" data-act="sheetClose"><span>OK${n ? ` · <span data-roll>${n}</span> joueur${n > 1 ? 's' : ''}` : ''}</span></button>`,
    onClose: () => { findQ = ''; render(); } });
}
/** L'ordre autour de la table, pour les jeux où il compte (qui donne, qui joue avec qui). */
function seatSheet() {
  const mod = getGame(setup.gameId);
  openSheet({ title: mod.seatRow(setup.playerIds.map(nameOf), setup.options)[0],
    body: `<ul class="card list">${setup.playerIds.map((id, k) => `<li class="prow" data-key="${id}"><div class="prow-main">${avatar(nameOf(id))}
      <div class="prow-txt"><span class="prow-n">${esc(nameOf(id))}</span>${mod.seatLabel(k, setup.options) ? `<span class="prow-s">${mod.seatLabel(k, setup.options)}</span>` : ''}</div>
      ${k ? `<button class="icon-btn" data-act="setupUp" data-k="${k}" aria-label="Faire monter ${esc(nameOf(id))}">${icon('up', 20)}</button>` : ''}</div></li>`).join('')}</ul>`,
    foot: '<button class="btn btn-primary" data-act="sheetClose">OK</button>', onClose: () => render() });
}
/** Fin de partie : on recommence avec les mêmes, ou on change la table. */
const againBar = label => `<div class="btn-row"><button class="btn btn-secondary" data-act="otherPlayers">Autres joueurs</button><button class="btn btn-primary" data-act="rematch">${label}</button></div>`;

/* ═══════════════ Écrans ═══════════════ */
const SCREENS = {
  home() {
    // Partie à reprendre : la dernière ouverte, sinon la plus récente encore en cours
    const cur = db.current && gameById(db.current);
    const playing = cur && cur.status === 'playing' && okGame(cur) ? cur
      : liveGames().filter(g => g.status === 'playing').sort((a, b) => b.startedAt - a.startedAt)[0] || null;
    let body = '';
    if (playing) {
      const mod = modOf(playing), rows = ranking(mod, playing), names = namesOf(playing), p = progressOf(playing);
      const lead = isFree(mod) || !played(playing) ? '' : rows[1] && rows[1].rank === 1 ? 'Égalité en tête' : isDrink(mod) ? `${esc(names[rows[0].i])} a le plus bu` : `${esc(names[rows[0].i])} mène`;
      body += `<button class="resume" data-key="${playing.id}" data-act="go" data-to="game" data-id="${playing.id}">
        <span class="resume-k">Partie en cours</span>
        <span class="resume-main"><span class="resume-l"><span class="resume-t">${esc(titleOf(playing))}</span><span class="resume-s">${p.label}</span>
            <span class="resume-s resume-who">${esc(playerNamesOf(playing).join(', '))}</span></span>
          ${lead ? `<span class="resume-r"><span class="resume-v">${num(rows[0].total)}</span><span class="resume-s">${lead}</span></span>` : ''}</span>
        ${progressHtml(p)}
        <span class="resume-go">Reprendre ${icon('next', 20)}</span>
      </button>`;
    } else body += saveCard();
    const others = liveGames().filter(g => g !== playing).sort((a, b) => b.startedAt - a.startedAt);
    const recent = n => `<section class="section"><div class="section-h"><h2 class="label">Dernières parties</h2>
        ${others.length > n ? '<button class="link" data-act="go" data-to="history">Tout voir</button>' : ''}</div>
        ${n ? `<ul class="card list">${others.slice(0, n).map(gameRow).join('')}</ul>` : ''}</section>`;
    const screen = { large: true, title: 'Ardoise', right: `<button class="icon-btn" data-act="settings" aria-label="Réglages">${icon('settings')}</button>`, body, tab: 'home',
      after: (live, o) => { if (!live && o.enter && !o.bare) dealFan(); } };
    // tout tient sur une page : autant de parties récentes que la place le permet, trois au plus ; le reste est dans « Tout voir »
    if (others.length) {
      const n = [3, 2, 1, 0].find(n => fitsPage({ ...screen, body: body + recent(n) + fanHtml() }));
      return { ...screen, body: body + recent(n ?? 3) + fanHtml(), one: n !== undefined, rows: Math.min(n ?? 3, others.length) };
    }
    if (!playing) body += '<div class="empty"><p>Aucune partie pour l’instant.<br>Touchez une carte pour lancer la première !</p></div>';
    body += fanHtml();
    return { ...screen, body, one: fitsPage({ ...screen, body }) };
  },

  newgame() {
    if (!setup) return SCREENS.home();
    if (!setup.gameId) {
      const li = e => `<li><button class="row" data-act="pickGame" data-g="${e.id}" ${e.t ? `data-t="${esc(e.t)}"` : ''}>
          <span class="row-ic ${e.ic === 'plus' ? '' : 'game'}">${icon(e.ic, 22)}</span><div class="row-txt"><span class="row-t">${esc(e.name)}</span><span class="row-s wrap">${esc(e.tagline)}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
      const { soft, drink, other } = pickerEntries();
      return { title: 'Nouvelle partie', sub: 'Choisir un jeu', back: { to: 'home' },
        body: `<ul class="card list">${soft.map(li).join('')}${other ? li(other) : ''}</ul>
          ${drink.length ? `<div class="divider" role="separator" aria-label="Jeux à boire"><span>Jeux à boire</span></div>
          <ul class="card list">${drink.map(li).join('')}</ul>` : ''}` };
    }
    const mod = getGame(setup.gameId), n = setup.playerIds.length, range = rangeOf(mod, setup.options);
    const seat = mod.seatRow && mod.seatRow(setup.playerIds.map(nameOf), setup.options);
    const line = (act, t, sub) => `<li data-key="${act}"><button class="row" data-act="${act}"><div class="row-txt"><span class="row-t">${t}</span><span class="row-s">${sub}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
    const rows = [seat && line('setupSeats', seat[0], esc(seat[1])),
      mod.formats.length > 1 && line('setupFormat', mod.formats.find(f => f.id === setup.format).name, mod.formatSummary(setup, Math.max(n, range.min))),
      mod.visibleOptions(setup.options, n).some(o => !o.prominent) && line('setupOptions', 'Règles et variantes', mod.optionsSummary(setup.options, n))].filter(Boolean).join('');
    const body = `
      <section class="section"><div class="section-h"><h2 class="label">Joueurs · <span data-roll>${n}</span></h2><span class="hint">${range.min === range.max ? `${range.max} joueurs` : `${range.min} à ${range.max}`}</span></div>
        ${whoGrid()}</section>
      ${mod.visibleOptions(setup.options, n, setup.playerIds).filter(o => o.prominent).map(mainOption).join('')}
      ${rows ? `<section class="section"><h2 class="label">Partie</h2><ul class="card list">${rows}</ul></section>` : ''}
      ${setup.template ? `<button class="link center" data-act="tplRemove">Retirer « ${esc(setup.template)} » de mes jeux</button>` : ''}`;
    const ok = n >= range.min && n <= range.max;
    // un module peut aussi retenir le départ (Tournée : aucun des jeux choisis ne se joue à n joueurs)
    const block = ok && mod.startBlock ? mod.startBlock(setup.options, n) : null;
    const need = n < range.min ? (range.min === range.max ? `Il faut ${range.min} joueurs` : `Ajoutez au moins ${range.min} joueur${range.min > 1 ? 's' : ''}`) : `${range.max} joueurs au maximum`;
    return { title: esc(mod.title ? mod.title({ options: setup.options }) : mod.name), sub: 'Nouvelle partie', back: GAMES.length > 1 ? { to: 'newgamePick' } : { to: 'home' }, body,
      bar: `<button class="btn btn-primary" data-act="startGame" ${ok && !block ? '' : 'disabled'}>${!ok ? need : block ? esc(block) : `<span>Commencer · <span data-roll>${n}</span> joueur${n > 1 ? 's' : ''}</span>`}</button>` };
  },

  game(p, opts) {
    const g = gameById(p.id);
    if (!g || !modOf(g)) return SCREENS.home();
    if (g.status === 'done') { route = { name: 'end', params: { id: g.id, ...originOf(p) } }; return SCREENS.end(route.params, opts); }
    if (isFree(modOf(g))) { route = { name: 'round', params: { id: g.id, ...originOf(p) } }; return SCREENS.round(route.params, opts); }
    const mod = modOf(g), pr = progressOf(g);
    const fresh = p.animate && pr.done > 0;   // une manche vient d'être validée
    const from = fresh && pr.track !== null ? progressOf({ ...g, cur: pr.done - 1 }).track ?? pr.track : pr.track;
    const rk = rankCard(g, p.animate);
    p.animate = false;
    return {
      title: esc(titleOf(g)), sub: pr.label, back: backFrom(p),
      right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
      body: `${progressHtml(pr, { label: 'Progression de la partie', from })}
        ${rk.html}${mod.rankNote ? mod.rankNote(g, namesOf(g)) : ''}${scoreSheet(g)}
        ${manualOf(mod, g) && played(g) ? `<button class="btn btn-secondary" data-act="endGame">Terminer la partie</button>` : ''}`,
      bar: `<button class="btn btn-primary" data-act="go" data-to="round" data-id="${g.id}">${mod.nextLabel(g)} ${icon('next', 20)}</button>`,
      after: live => {
        rk.after(live);
        if (!fresh) return;
        const prog = document.querySelector('#view .prog'), bar = prog && prog.querySelector('.track > i');
        // la manche est notée : on entend son bâton, même quand il n'y en a pas à tracer
        if (!pr.marks || !scene(t => drawMark(t, prog, pr.marks.done - 1, 160))) play('trait');
        if (bar) requestAnimationFrame(() => { bar.style.width = `${pr.track * 100}%`; });
      }
    };
  },

  round(p) {
    const g = gameById(p.id);
    if (!g || g.status === 'done' || !modOf(g)) return SCREENS.home();
    const s = modOf(g).roundScreen(api, g);
    if (isDrink(modOf(g)) && !s.live) s.live = false;   // jeux de cartes : chaque carte est redonnée
    s.back = isFree(modOf(g)) ? backFrom(p) : { to: 'game', id: g.id, label: isDrink(modOf(g)) ? 'Gorgées' : 'Classement' };
    return s;
  },

  end(p) {
    const g = gameById(p.id);
    if (!g || !modOf(g)) return SCREENS.home();
    const mod = modOf(g), names = namesOf(g), t = gameTotals(g), w = winners(mod, g);
    const tie = w.length > 1;
    const celebrate = p.celebrate; p.celebrate = false;
    const head = { title: 'Fin de partie', sub: `${esc(titleOf(g))} · ${shortDate(g.endedAt || g.startedAt)}`, back: backFrom(p),
      right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>` };
    const win = (ic, k, n, sub, chalk = celebrate) => `<section class="win ${chalk ? 'celebrate' : ''}">${chalkIcon(ic)}
        <span class="win-k">${k}</span><h2 class="win-n">${n}</h2><span class="win-p">${sub}</span></section>`;
    const who = w.map(i => underline(names[i])).join(' et ');
    if (isFree(mod)) {
      const s = mod.summary(g, names);
      return { ...head,
        body: `${win('glass', esc(titleOf(g)), s.title, s.sub)}
          <div class="tiles">${s.tiles.map(x => `<div class="tile"><b>${x.v}</b><span>${x.l}</span></div>`).join('')}</div>${s.body || ''}`,
        after: () => { if (celebrate) play('verre'); }, bar: againBar('Rejouer') };
    }
    const tiles = `<div class="tiles">${mod.endStats(g, names).map(s => `<div class="tile"><b>${typeof s.v === 'number' ? num(s.v) : s.v}</b><span>${s.l}</span></div>`).join('')}</div>`;
    if (isDrink(mod)) {
      return { ...head,
        body: `${win('glass', `${esc(titleOf(g))} · ${roundsLabel(mod, g.rounds.length, g)}`, who,
            `${tie ? 'ont' : 'a'} le plus bu · ${num(t[w[0]])} ${unitOf(mod, t[w[0]], g)}`)}
          ${rankCard(g, false).html}${filmHtml(played(g), roundWord(mod, g))}${tiles}${endCharts(g, p)}${scoreSheet(g)}`,
        after: () => { if (celebrate) play('verre'); }, bar: againBar('Rejouer') };
    }
    const res = resultOf(mod, g) || { v: t[w[0]], unit: unitOf(mod, t[w[0]], g) };
    const rk = rankCard(g, false), rivals = celebrate && !still() && !mod.result ? duelOf(rk.rows, { lowest: winnerMode(mod, g) === 'lowest' }) : null;
    const body = `${win('crown', `${esc(titleOf(g))} · ${roundsLabel(mod, g.rounds.length, g)}`,
        tie ? who : `${who} <span class="win-g">${teamGame(g) ? 'gagnent' : 'gagne'}</span>`,
        tie ? `Égalité à ${num(res.v)} ${res.unit}${mod.tieHint ? ` — ${mod.tieHint}` : ''}` : `${mod.result ? 'en ' : ''}<span class="win-pt">${num(res.v)}</span> <span class="win-pu">${res.unit}</span>`,
        celebrate && !rivals)}
      ${champLinks(g)}${rk.html}${filmHtml(played(g), roundWord(mod, g))}${tiles}${endCharts(g, p)}${scoreSheet(g)}`;
    // la partie vient de finir : le duel ; sinon (égalité en tête, écran rouvert), le vainqueur est déjà là
    return { ...head, body, after: rivals ? () => duel(rivals, rk.rows, { names, ...rk.fmt }) : live => { if (celebrate) play('victoire'); rk.after(live); }, bar: againBar('Revanche') };
  },

  players(p) {
    const list = recentPlayers(db), last = lastPlayed(db), many = list.length > 5, q = p.q || '', az = db.prefs.playerSort === 'az';
    // championnats : les plus récents d'abord, au-dessus des joueurs ; sinon, une simple invitation en bas de liste
    const champs = db.championships.slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt);
    const found = findPlayers(az ? list.slice().sort(byName) : list, q), group = away => found.filter(x => !!x.away === away);
    const ul = ps => `<ul class="card list">${ps.map(pl => {
      const n = playerStats(db, getGame, pl.id).played;
      return `<li data-key="${pl.id}"><button class="row" data-act="player" data-id="${pl.id}">${avatar(pl.name)}
        <div class="row-txt"><span class="row-t">${esc(pl.name)}</span><span class="row-s">${[n ? plural(n, 'partie', 'parties') : 'Aucune partie terminée', shortDate(last[pl.id])].filter(Boolean).join(' · ')}</span></div>
        ${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
    }).join('')}</ul>`;
    const rows = `${many ? finder(q, 'playersFind', 'playersEnter') : ''}
      ${many && !q ? segmented([['recent', 'Derniers joués'], ['az', 'De A à Z']], az ? 'az' : 'recent', 'playersSort', 'Trier les joueurs') : ''}
      ${group(false).length ? ul(group(false)) : ''}${newRow(q, 'playersCreate')}
      ${group(true).length ? `<section class="section" data-key="away"><h2 class="label">Rangés</h2>${ul(group(true))}</section>` : ''}`;
    const body = !list.length
      ? `<div class="empty"><p>Les joueurs ajoutés à une partie apparaissent ici, avec leurs statistiques.</p></div>`
      : champs.length
        ? `<section class="section"><div class="section-h"><h2 class="label">${champs.length > 1 ? 'Championnats' : 'Championnat'}</h2>
            <button class="link" data-act="champNew">Nouveau</button></div><ul class="card list">${champs.map(champRow).join('')}</ul></section>
          <section class="section"><h2 class="label">Joueurs</h2>${rows}</section>`
        : `${rows}${list.length > 1 && !q ? `<button class="link center" data-act="champNew">${icon('crown', 18)} Lancer un championnat</button>` : ''}`;
    return { title: 'Joueurs', body, tab: 'players',
      right: `<button class="icon-btn" data-act="playerNew" aria-label="Ajouter un joueur">${icon('plus')}</button>` };
  },

  champ(p) {
    const c = champById(p.id);
    if (!c) { route = { name: 'players', params: {} }; return SCREENS.players(); }
    const s = champStandings(c), ph = phase(c.year), lead = champLeaders(s), n = s.games.length;
    // un championnat terminé est fêté une fois par session : la couronne se trace à la craie
    const celebrate = ph.state === 'over' && lead.length > 0 && !celebrated.has(c.id);
    celebrated.add(c.id);
    const name = id => esc(nameOf(id)), members = andList(s.members.map(name));
    let kicker, head, sub;
    if (ph.state === 'soon' || !lead.length) {
      kicker = ph.state === 'soon' ? `Coup d’envoi le 1er janvier ${c.year}` : ph.state === 'over' ? 'Classement final' : 'Aucune partie comptée';
      head = ph.state === 'over' ? 'Aucune victoire' : 'Tout reste à jouer';
      sub = members;
    } else {
      kicker = `${ph.state === 'over' ? 'Classement final' : 'Classement'} après ${plural(n, 'partie', 'parties')}`;
      const w = plural(lead[0].wins, 'victoire', 'victoires'), next = s.rows.find(r => r.rank > 1);
      if (lead.length > 2) { head = `${lead.length} ex æquo`; sub = `${andList(lead.map(r => name(r.id)))} · ${w}`; }
      else if (lead.length > 1) { head = lead.map(r => underline(nameOf(r.id))).join(' et '); sub = `${ph.state === 'over' ? 'ex æquo' : 'à égalité'} · ${w} chacun`; }
      else {
        head = `${underline(nameOf(lead[0].id))} ${ph.state === 'over' ? 'gagne' : 'mène'}`;
        const gap = next ? lead[0].wins - next.wins : 0;
        sub = ph.state === 'over' ? `${w} en ${plural(lead[0].played, 'partie', 'parties')}`
          : gap ? `${w} · ${gap} d’avance` : next ? `${w}, comme ${name(next.id)}` : w;
      }
    }
    const hero = `<section class="win ${celebrate ? 'celebrate' : ''}">${chalkIcon('crown')}
      <span class="win-k">${kicker}</span><h2 class="win-n">${head}</h2><span class="win-p">${sub}</span></section>`;
    // classement : victoires, puis taux de victoire à égalité
    const tw = Math.max(2, ...s.rows.map(r => String(r.wins).length));
    const tieByRate = s.rows.some((r, k) => k > 0 && r.wins && r.wins === s.rows[k - 1].wins && r.rank !== s.rows[k - 1].rank);
    const ranks = `<section class="section"><div class="section-h"><h2 class="label">Classement</h2><span class="label">Victoires</span></div>
      <div class="card rank" style="--tw:${tw}">${s.rows.map(r => {
        const top = r.rank === 1 && r.wins > 0;
        return `<div class="rank-row ${top ? 'first' : ''}"><div class="rr"><span class="rank-pos">${top ? icon('crown', 20, 'role="img" aria-label="En tête"') : n ? r.rank : '–'}</span>
          ${avatar(nameOf(r.id), top ? 'lead' : '')}
          <span class="rank-n duo"><span>${name(r.id)}</span><span class="rank-s">${r.played ? `${plural(r.played, 'partie', 'parties')} · ${Math.round(r.rate * 100)} %` : 'Aucune partie'}</span></span>
          <span class="rank-total">${r.wins}</span></div></div>`;
      }).join('')}</div>
      ${tieByRate ? '<p class="hint">À égalité de victoires, le meilleur taux de victoire passe devant.</p>' : ''}</section>`;
    // repères : parties comptées, plus longue série de victoires, jours restants
    const best = s.rows.reduce((m, r) => (r.best >= 2 && (!m || r.best > m.best) ? r : m), null);
    const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
    const tiles = n ? `<div class="tiles">${tile(n, n > 1 ? 'parties comptées' : 'partie comptée')}
      ${best ? tile(best.best, `victoires de suite · ${name(best.id)}`) : ''}
      ${ph.state === 'live' ? tile(ph.days, ph.days > 1 ? 'jours restants' : 'jour restant') : ''}</div>` : '';
    // la course : victoires cumulées de chacun, partie après partie (le premier mis en avant)
    const focus = p.focus ?? Math.max(0, s.members.indexOf(s.rows[0].id));
    const animate = !p.chartsShown; p.chartsShown = true;
    const chart = n >= 2 ? `<section class="section"><h2 class="label">Victoires au fil des parties</h2>
      <div class="card pad">${lineChart({ id: 'ch-champ', series: s.members.map((id, i) => ({ name: nameOf(id), values: s.race[i] })), focus, animate,
        label: 'Victoires cumulées', roundLabel: r => `${s.games[r - 1].label} · ${shortDate(s.games[r - 1].at)}` })}</div></section>` : '';
    // par jeu : qui gagne quoi (le meilleur en gras)
    const perGame = s.byGame.length ? `<section class="section"><h2 class="label">Par jeu</h2><ul class="card list">${s.byGame.map(x => {
        const who = s.members.filter(id => x.plays[id]).sort((a, b) => (x.wins[b] || 0) - (x.wins[a] || 0));
        const top = x.wins[who[0]] || 0;
        return `<li><div class="row"><div class="row-txt"><span class="row-t">${esc(x.label)}</span>
          <span class="row-s wrap champ-g">${plural(x.played, 'partie', 'parties')} · ${who.map(id => { const v = x.wins[id] || 0; return v && v === top ? `<b>${name(id)} ${v}</b>` : `${name(id)} ${v}`; }).join(', ')}</span></div></div></li>`;
      }).join('')}</ul></section>` : '';
    const recent = s.games.slice().reverse(), shown = p.all ? recent : recent.slice(0, 5);
    const games = n ? `<section class="section"><div class="section-h"><h2 class="label">Parties comptées · ${n}</h2>
      ${n > shown.length ? '<button class="link" data-act="champAllGames">Tout voir</button>' : ''}</div>
      <ul class="card list">${shown.map(e => gameRow(e.g)).join('')}</ul></section>` : '';
    const rule = `<p class="hint center">Une partie compte quand elle se termine en ${c.year} avec ${c.all ? 'tout le groupe' : 'au moins deux joueurs du groupe'} à la table. Tous les jeux comptent, sauf les jeux à boire et Tournée.</p>`;
    return {
      // l'année passe dans le sous-titre : « Championnat 2026 » tient alors sur un petit écran
      title: esc(c.name.replace(new RegExp(`\\s*${c.year}$`), '') || c.name), sub: `${c.year} · ${champWhen(c).toLowerCase()}`,
      back: p.from === 'end' && p.gid && gameById(p.gid) ? { to: 'end', id: p.gid, label: 'Fin de partie' } : { to: 'players', label: 'Joueurs' },
      right: `<button class="icon-btn" data-act="champMenu" aria-label="Options du championnat">${icon('more')}</button>`,
      body: `${hero}${ranks}${tiles}${chart}${perGame}${games}${rule}`,
      after: () => { if (celebrate) play('victoire'); }
    };
  },

  /* Face-à-face de deux joueurs : qui finit devant l'autre quand ils jouent ensemble, puis leurs chiffres côte à côte. */
  compare(p) {
    if (!p.a && cmpPair) Object.assign(p, cmpPair);   // retour depuis une partie ouverte d'ici
    if (!playerById(p.a) || !playerById(p.b) || p.a === p.b) { route = { name: 'players', params: {} }; return SCREENS.players(); }
    cmpPair = { a: p.a, b: p.b, all: !!p.all, card: p.card };
    const c = faceToFace(db, getGame, p.a, p.b), [na, nb] = c.ahead, ids = [p.a, p.b];
    const lead = na > nb ? 0 : nb > na ? 1 : -1, versus = c.together - c.team;
    // les deux noms se touchent pour changer de joueur ; celui qui mène est souligné
    const pick = k => `<button class="duel-p" data-act="cmpPick" data-side="${'ab'[k]}" aria-haspopup="dialog" aria-label="${esc(nameOf(ids[k]))}, choisir un autre joueur">
      ${lead === k ? underline(nameOf(ids[k])) : esc(nameOf(ids[k]))}${icon('caret', 16)}</button>`;
    const score = c.together
      ? `<b class="duel-sc ${na >= nb ? 'lead' : ''}">${na}</b><i aria-hidden="true">–</i><b class="duel-sc ${nb >= na ? 'lead' : ''}">${nb}</b>`
      : '<p class="duel-none">Pas encore de partie ensemble</p>';
    const sub = !c.together ? '' : !versus ? `${plural(c.team, 'partie', 'parties')} dans la même équipe`
      : ['fois devant l’autre', c.ties ? plural(c.ties, 'égalité', 'égalités') : '', c.team ? `${c.team} en équipe` : '']
        .filter(Boolean).map(t => t.replace(/ /g, '\u00a0')).join('\u00a0· ');   // on ne coupe qu'après un point médian
    const hero = `<section class="win">${chalkIcon('duo')}${c.together ? `<span class="win-k">${plural(c.together, 'partie', 'parties')} ensemble</span>` : ''}
      <div class="duel">${pick(0)}<span></span>${pick(1)}${score}</div>${sub ? `<span class="win-p">${sub}</span>` : ''}</section>`;
    // côte à côte : le meilleur chiffre de chaque ligne en gras (pas pour le nombre de parties)
    const [sa, sb] = c.stats, rate = s => (s.played ? s.winRate : -1), pct = s => (s.played ? `${s.winRate} %` : '–');
    const line = (label, x, y, shown = [x, y], best = true) => `<div class="vs-r"><span class="vs-l">${label}</span>
      <span class="vs-v ${best && x > y ? 'on' : ''}">${shown[0]}</span><span class="vs-v ${best && y > x ? 'on' : ''}">${shown[1]}</span></div>`;
    const table = `<section class="section"><h2 class="label">Côte à côte</h2><div class="card vs">
      <div class="vs-r vs-h"><span></span><span class="vs-n">${esc(nameOf(p.a))}</span><span class="vs-n">${esc(nameOf(p.b))}</span></div>
      ${c.together ? `<div class="vs-g">Ensemble</div>${line('Victoires', c.wins[0], c.wins[1])}` : ''}
      <div class="vs-g">Toutes leurs parties</div>${line('Parties', sa.played, sb.played, undefined, false)}${line('Victoires', sa.wins, sb.wins)}
      ${line('Taux de victoire', rate(sa), rate(sb), [pct(sa), pct(sb)])}</div></section>`;
    const perGame = c.together ? `<section class="section cmp-g"><h2 class="label">Par jeu, ensemble</h2><ul class="card list">${c.byGame.map(x =>
      `<li><div class="row"><div class="row-txt"><span class="row-t">${esc(x.label)}</span>
        <span class="row-s">${[plural(x.played, 'partie', 'parties'), x.ties ? plural(x.ties, 'égalité', 'égalités') : '', x.team ? `${x.team} en équipe` : ''].filter(Boolean).join(' · ')}</span></div>
        <span class="row-v">${x.ahead[0]}&nbsp;–&nbsp;${x.ahead[1]}</span></div></li>`).join('')}</ul></section>` : '';
    const shown = p.all ? c.games : c.games.slice(0, 5);
    const list = c.together ? `<section class="section cmp-list"><div class="section-h"><h2 class="label">Parties ensemble · ${c.together}</h2>
      ${c.together > shown.length ? '<button class="link" data-act="cmpAll">Tout voir</button>' : ''}</div>
      <ul class="card list">${shown.map(g => gameRow(g)).join('')}</ul></section>` : '';
    const rule = '<p class="hint center">Le face-à-face compte les parties terminées jouées ensemble, sauf les jeux à boire et Tournée.</p>';
    return { title: 'Face-à-face', back: p.card && playerById(p.card.id) ? toCard(p.card) : { to: 'players', label: 'Joueurs' }, body: `${hero}${table}${perGame}${list}${rule}` };
  },

  history(p) {
    const all = liveGames().sort((a, b) => b.startedAt - a.startedAt);
    const f = { game: p.game || null, player: p.player && playerById(p.player) ? p.player : null };
    const list = all.filter(g => (!f.game || gameKey(g) === f.game) && (!f.player || g.playerIds.includes(f.player)));
    const pill = (act, label, on) => `<button class="pill ${on ? 'on' : ''}" data-act="${act}" aria-haspopup="dialog">${esc(label)}${icon('caret', 16)}</button>`;
    const pills = all.length > 1 ? `<div class="pills" role="group" aria-label="Filtrer l’historique">
        ${pill('hfGame', f.game ? keyLabel(f.game) : 'Tous les jeux', !!f.game)}${pill('hfPlayer', f.player ? nameOf(f.player) : 'Tout le monde', !!f.player)}</div>` : '';
    // une section par mois
    const months = [];
    list.forEach(g => { const m = monthLabel(g.startedAt); if (!months.length || months.at(-1).m !== m) months.push({ m, l: [] }); months.at(-1).l.push(g); });
    const games = months.map(({ m, l }) => `<section class="section" data-key="${m}"><h2 class="label">${m}</h2><ul class="card list">${l.map(gameRow).join('')}</ul></section>`).join('') || '<div class="empty"><p>Aucune partie.</p></div>';
    const stats = f.game || f.player ? histStats(list, f) : '';
    return { title: 'Historique', sub: plural(list.length, 'partie', 'parties'), back: p.card && playerById(p.card.id) ? toCard(p.card) : { to: 'home', label: 'Accueil' },
      body: pills + stats + games };
  }
};
SCREENS.newgamePick = () => { if (setup) setup.gameId = null; route = { name: 'newgame', params: {} }; return SCREENS.newgame(); };

/* ═══════════════ Historique : filtres et statistiques ═══════════════ */
const keyLabel = k => { const g = liveGames().find(x => gameKey(x) === k); return g ? titleOf(g) : '?'; };
/** Feuille de choix d'un filtre (jeu ou joueur), avec le nombre de parties de chaque choix. */
function filterSheet(kind) {
  const f = route.params, isGame = kind === 'game';
  const base = liveGames().filter(g => (isGame ? (!f.player || g.playerIds.includes(f.player)) : (!f.game || gameKey(g) === f.game)));
  const m = new Map();
  base.forEach(g => (isGame ? [gameKey(g)] : g.playerIds).forEach(v => {
    const e = m.get(v) || { v, label: isGame ? titleOf(g) : nameOf(v), n: 0, at: 0 };
    e.n++; e.at = Math.max(e.at, g.startedAt || 0); m.set(v, e);
  }));
  const opts = [...m.values()].sort((a, b) => b.n - a.n || b.at - a.at);
  const cur = (isGame ? f.game : f.player) || '';
  const row = (v, label, n) => `<li><button class="opt-row ${v === cur ? 'on' : ''}" style="width:100%;text-align:left" data-act="hfSet" data-kind="${kind}" data-v="${esc(v)}" role="radio" aria-checked="${v === cur}">
      <span class="radio"></span><span class="row-txt"><span class="row-t">${esc(label)}</span><span class="row-s">${plural(n, 'partie', 'parties')}</span></span></button></li>`;
  openSheet({ title: isGame ? 'Filtrer par jeu' : 'Filtrer par joueur',
    body: `<ul class="card list" role="radiogroup">${row('', isGame ? 'Tous les jeux' : 'Tout le monde', base.length)}${opts.map(o => row(o.v, o.label, o.n)).join('')}</ul>` });
}
/** Statistiques des parties filtrées : victoires, record, gorgées pour les jeux à boire. */
function histStats(list, f) {
  const done = list.filter(g => g.status === 'done' && !isFree(modOf(g)));
  if (!done.length) return '';
  const agg = new Map(), byKey = new Map();
  let record = null, sips = 0;
  for (const g of done) {
    const mod = modOf(g), names = namesOf(g), t = gameTotals(g), drink = isDrink(mod);
    const w = drink ? [] : winners(mod, g), sideOf = i => (mod.sideOf ? mod.sideOf(g, i) : i);
    g.playerIds.forEach((id, i) => {
      const a = agg.get(id) || { played: 0, wins: 0, sips: 0, drink: 0 };
      if (drink) { a.drink++; a.sips += t[sideOf(i)] || 0; } else { a.played++; if (w.includes(sideOf(i))) a.wins++; }
      agg.set(id, a);
    });
    if (drink) sips += t.reduce((x, y) => x + y, 0);
    if (f.player && !drink) {
      const k = gameKey(g), e = byKey.get(k) || { label: titleOf(g), played: 0, wins: 0 };
      e.played++; if (w.includes(sideOf(g.playerIds.indexOf(f.player)))) e.wins++; byKey.set(k, e);
    }
    if (f.game && !drink && !mod.noRecord && !winsOf(mod, g)) {
      const low = winnerMode(mod, g) === 'lowest';
      const sides = f.player ? [sideOf(g.playerIds.indexOf(f.player))] : t.map((_, i) => i);
      sides.forEach(i => { if (record === null || (low ? t[i] < record.v : t[i] > record.v)) record = { v: t[i], who: names[i] }; });
    }
  }
  const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
  const bars = (title, rows, hint) => {
    if (rows.length < 2 && !hint) return '';
    const max = Math.max(1, ...rows.map(r => r.v));
    return `<section class="section"><h3 class="label">${title}</h3><div class="card pad bars">${rows.slice(0, 8).map(r =>
      `<div class="bar-row"><span class="bar-l">${esc(r.label)}</span><span class="track"><i style="width:${r.v / max * 100}%"></i></span><span class="num">${r.txt}</span></div>`).join('')}</div>${hint ? `<p class="hint">${hint}</p>` : ''}</section>`;
  };
  const ranked = key => [...agg.entries()].map(([id, a]) => ({ label: nameOf(id), v: a[key], a })).filter(r => r.a[key === 'sips' ? 'drink' : 'played']).sort((a, b) => b.v - a.v);
  let tiles = [], extra = '';
  const onlyDrink = done.every(g => isDrink(modOf(g)));
  if (f.player) {
    const a = agg.get(f.player) || { played: 0, wins: 0, sips: 0, drink: 0 };
    if (a.played) {
      tiles = [tile(a.played, a.played > 1 ? 'parties terminées' : 'partie terminée'), tile(a.wins, a.wins > 1 ? 'victoires' : 'victoire'),
        record ? tile(num(record.v), 'meilleur score') : tile(`${Math.round(a.wins / a.played * 100)} %`, 'de victoires')];
    } else tiles = [tile(a.drink, a.drink > 1 ? 'parties' : 'partie'), tile(a.sips, a.sips > 1 ? 'gorgées' : 'gorgée'), tile(num(Math.round(a.sips / Math.max(1, a.drink) * 10) / 10), 'gorgées par partie')];
    if (!f.game) extra = bars('Par jeu', [...byKey.values()].sort((x, y) => y.played - x.played).map(e => ({ label: e.label, v: e.wins / e.played, txt: `${e.wins}/${e.played}` })), byKey.size ? 'Victoires / parties' : '');
  } else if (onlyDrink) {
    const r = ranked('sips');
    tiles = [tile(done.length, done.length > 1 ? 'parties' : 'partie'), tile(sips, sips > 1 ? 'gorgées en tout' : 'gorgée'), r.length ? tile(r[0].v, `gorgées · ${esc(r[0].label)}`) : ''];
    extra = bars('Gorgées', r.map(x => ({ label: x.label, v: x.v, txt: num(x.v) })));
  } else {
    const r = ranked('wins').sort((x, y) => y.v - x.v || y.v / y.a.played - x.v / x.a.played);
    const top = r.filter(x => x.v && x.v === r[0].v);   // ex æquo : on les cite tous (au-delà de deux, leur nombre)
    const who = top.length > 2 ? `${top.length} ex æquo` : top.map(x => esc(x.label)).join(', ');
    tiles = [tile(done.length, done.length > 1 ? 'parties terminées' : 'partie terminée'),
      top.length ? tile(top[0].v, `${top[0].v > 1 ? 'victoires' : 'victoire'} · ${who}`) : tile(0, 'victoire'),
      record ? tile(num(record.v), `record · ${esc(record.who)}`) : ''];
    // la barre montre le taux de victoire : « 1/2 » remplit la moitié
    extra = bars('Victoires', r.map(x => ({ label: x.label, v: x.v / x.a.played, txt: `${x.v}/${x.a.played}` })), 'Victoires / parties jouées');
  }
  return `<section class="section"><h2 class="label">Statistiques</h2><div class="tiles">${tiles.join('')}</div></section>${extra}`;
}

/* Fin de partie : l'icône se trace comme un trait de craie (pathLength normalise la longueur des traits),
   le nom du gagnant reçoit le trait ocre du logo. */
const chalkIcon = name => icon(name, 40).replace(/<(path|circle) /g, '<$1 pathLength="1" ');
const underline = name => `<span class="win-nm"><span class="win-tx">${esc(name)}</span><svg class="win-ul" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M1.5 6.6C24 4.4 58 3.5 98.5 5.2"/></svg></span>`;

/* ═══════════════ Graphiques ═══════════════ */
const roundWord = (mod, g) => { const w = roundsLabel(mod, 1, g).replace(/^1 /, ''); return w[0].toUpperCase() + w.slice(1); };
function endCharts(g, p) {
  const mod = modOf(g), names = namesOf(g), n = played(g);
  if (n < 1) return '';
  const focus = p.focus ?? winners(mod, g)[0] ?? 0;
  const animate = !p.chartsShown; p.chartsShown = true;
  const cum = Array.from({ length: n + 1 }, (_, r) => totals(mod, g, r));   // un calcul par manche
  const series = names.map((name, i) => ({ name, values: cum.map(t => t[i]) }));
  const per = Array.from({ length: n }, (_, r) => mod.roundPoints(g, r)[focus]);
  const rl = r => `${roundWord(mod, g)} ${r}`;
  return `<section class="section"><div class="section-h"><h2 class="label">${isDrink(mod) ? 'Gorgées au fil de la partie' : 'Évolution du score'}</h2></div>
      <div class="card pad">${lineChart({ id: 'ch-total', series, focus, animate, label: 'Score cumulé', roundLabel: rl })}</div></section>
    ${n > 1 && mod.roundChart !== false && !winsOf(mod, g) ? `<section class="section"><div class="section-h"><h2 class="label">${roundWord(mod, g)}s de ${esc(names[focus])}</h2></div>
      <div class="card pad">${barChart({ id: 'ch-rounds', values: per, polarity: !plainScore(mod, g), animate, roundLabel: rl })}</div></section>` : ''}`;
}
function playerPlaces(id) {
  return liveGames().filter(g => g.status === 'done' && g.playerIds.includes(id) && !isDrink(modOf(g)) && !isFree(modOf(g)))
    .sort((a, b) => (a.endedAt || a.startedAt) - (b.endedAt || b.startedAt)).slice(-10)
    .map(g => {
      const mod = modOf(g), i = g.playerIds.indexOf(id), side = mod.sideOf ? mod.sideOf(g, i) : i;
      const rows = ranking(mod, g), row = rows.find(r => r.i === side);
      return { place: row ? row.rank : rows.length, of: rows.length, label: `${titleOf(g)} · ${shortDate(g.endedAt || g.startedAt)}` };
    });
}

/* ═══════════════ Règles : un raccourci par partie ═══════════════ */
const ruleHeads = html => [...html.matchAll(/<div class="rule-h"(?:[^>]*?data-s="([^"]*)")?[^>]*>([^<]*)/g)].map(m => m[1] || m[2]);
function markRule(box) {
  const nav = document.querySelector('#sheet .sh-nav'); if (!nav || !box.isConnected) return;
  const top = box.getBoundingClientRect().top + 60, end = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
  const heads = [...box.querySelectorAll('.rule-h')], k = end ? heads.length - 1 : Math.max(0, heads.filter(h => h.getBoundingClientRect().top <= top).length - 1);
  const chip = nav.children[k]; if (!chip || chip.classList.contains('on')) return;
  [...nav.children].forEach(c => c.classList.toggle('on', c === chip));
  nav.scrollTo({ left: chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2, behavior: still() ? 'auto' : 'smooth' });
}

/* ═══════════════ Modification d'une manche validée ═══════════════ */
function openEditor(gameId, r) {
  const g = gameById(gameId);
  if (!g || r >= played(g)) { toast('Cette manche n’a pas encore été jouée'); return; }
  draft = { gameId, r, round: JSON.parse(JSON.stringify(g.rounds[r])), open: {} };
  renderEditor();
}
function renderEditor() {
  if (!draft) return;
  const g = gameById(draft.gameId), mod = modOf(g);
  const preview = { ...g, rounds: g.rounds.map((x, k) => k === draft.r ? draft.round : x) };
  draft.after = totals(mod, preview);
  const { body, status, pad = '' } = mod.editorBody(api, g, draft);
  openSheet({
    title: `Modifier la ${turnOf(mod, g)} ${draft.r + 1}`,
    sub: [mod.roundHead(g, draft.r).long, 'les totaux seront recalculés'].filter(Boolean).join(' · '),
    body,
    foot: `<div class="tally ${status.ok ? 'ok' : 'ko'}" id="ed-tally" role="status">${status.html}</div>${pad}
      <div class="btn-row"><button class="btn btn-secondary" data-act="sheetClose">Annuler</button>
      <button class="btn btn-primary" data-act="edSave">Enregistrer</button></div>`,
    onClose: () => { draft = null; }
  });
}

/* ═══════════════ Feuilles : réglages, menu, options… ═══════════════ */
function applyTheme() {
  const t = db.prefs.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => {
    m.content = t === 'dark' ? '#000000' : t === 'light' ? '#F5F2EB' : (m.media.includes('dark') ? '#000000' : '#F5F2EB');
  });
}

const ruleRow = m => `<li><button class="row" data-act="rules" data-game="${m.id}"><div class="row-txt"><span class="row-t">${m.name}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
/** Où en est la sauvegarde, en une ligne. */
function savedLabel() {
  const { at, since } = backupState(db);
  if (!at) return 'Jamais faite · un fichier à garder dans Fichiers';
  return `Dernière : ${shortDate(at)} · ${since ? `${plural(since, 'partie', 'parties')} depuis` : 'tout y est'}`;
}
/** Le rappel de l'accueil : seulement après une dizaine de parties, et une fois par mois au plus. */
function saveCard() {
  const { at, since, due } = backupState(db);
  return due ? `<div class="card save-card" data-key="save"><button class="row" data-act="export"><span class="row-ic">${icon('share', 20)}</span><div class="row-txt"><span class="row-t">Sauvegarder mes parties</span>
    <span class="row-s wrap">${plural(since, 'partie', 'parties')} ${at ? 'depuis la dernière fois' : 'sur ce téléphone seulement'}</span></div></button>
    <button class="icon-btn" data-act="saveLater" aria-label="Plus tard">${icon('close', 20)}</button></div>` : '';
}
/** La sauvegarde est faite : la date s'affiche, le rappel s'en va. */
function markSaved() {
  db.prefs.savedAt = Date.now(); save();
  if (route.name === 'home') render();
  if (sheetOpen() && document.querySelector('#sheet [data-act="export"]')) settingsSheet();
}

function settingsSheet() {
  const broken = db.games.length - liveGames().length;
  openSheet({
    title: 'Réglages',
    body: `<section class="section"><h3 class="label">Sauvegarde</h3>
        <ul class="card list">
          <li><button class="row" data-act="export"><div class="row-txt"><span class="row-t">Sauvegarder mes parties</span><span class="row-s wrap">${savedLabel()}</span></div>${icon('share', 20, 'class="ic chev"')}</button></li>
          <li><button class="row" data-act="importPick"><div class="row-txt"><span class="row-t">Restaurer une sauvegarde</span><span class="row-s">Reprendre les parties d’un fichier</span></div>${icon('down', 20, 'class="ic chev"')}</button></li>
        </ul></section>
      <section class="section"><h3 class="label">Apparence</h3>
        ${segmented([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], db.prefs.theme, 'theme', 'Thème')}
        <div class="card pad-x"><div class="opt-row"><div class="row-txt"><span class="row-t">Sons</span><span class="row-s">Craie, cartes et victoires</span></div>${toggle(soundOn(), 'sound', {}, 'Sons')}</div></div></section>
      <section class="section"><h3 class="label">Jeux</h3>
        <ul class="card list">
          <li><button class="row" data-act="rulesAll"><div class="row-txt"><span class="row-t">Règles des jeux</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>
          <li><button class="row" data-act="go" data-to="history"><div class="row-txt"><span class="row-t">Historique des parties</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>
        </ul>
        ${broken ? `<div class="note">${plural(broken, 'partie illisible est mise', 'parties illisibles sont mises')} de côté (données abîmées ou jeu disparu).
          <button class="link" data-act="purgeBroken">${broken > 1 ? 'Les effacer' : 'L’effacer'}</button></div>` : ''}
        <button class="btn btn-danger" data-act="wipe">Effacer toutes les données</button></section>
      <p class="hint center">Ardoise ${VERSION} · tout reste sur cet appareil</p>`
  });
}

const rulesListSheet = () => openSheet({
  title: 'Règles des jeux',
  body: `<ul class="card list">${GAMES.filter(m => !isDrink(m)).map(ruleRow).join('')}</ul>
    <div class="divider" role="separator"><span>Jeux à boire</span></div>
    <ul class="card list">${GAMES.filter(isDrink).map(ruleRow).join('')}</ul>`
});

function menuSheet() {
  const g = gameById(route.params.id); if (!g) return;
  const done = g.status === 'done';
  openSheet({
    title: esc(titleOf(g)),
    sub: playerNamesOf(g).map(esc).join(', '),
    body: `<ul class="card list">
        <li><button class="row" data-act="rules" data-game="${g.gameId}">${icon('book')}<div class="row-txt"><span class="row-t">Règles du jeu</span></div></button></li>
        ${isFree(modOf(g)) ? '' : `<li><button class="row" data-act="share">${icon('share')}<div class="row-txt"><span class="row-t">Partager les scores</span></div></button></li>`}
        ${!done && (isFree(modOf(g)) || ((isDrink(modOf(g)) || manualOf(modOf(g), g)) && played(g))) ? `<li><button class="row" data-act="endGame">${icon('check')}<div class="row-txt"><span class="row-t">Terminer la partie</span></div></button></li>` : ''}
        ${played(g) && !isFree(modOf(g)) ? `<li><button class="row" data-act="editList">${icon('edit')}<div class="row-txt"><span class="row-t">Modifier une ${turnOf(modOf(g), g)}</span></div></button></li>` : ''}
      </ul>
      <button class="btn btn-danger" data-act="deleteGame">${done ? 'Supprimer cette partie' : 'Abandonner la partie'}</button>`
  });
}

function editListSheet() {
  const g = gameById(route.params.id), mod = modOf(g), names = namesOf(g), t = turnOf(mod, g), word = t[0].toUpperCase() + t.slice(1);
  const rows = Array.from({ length: played(g) }, (_, r) => r).reverse().map(r => {
    const pts = mod.roundPoints(g, r);
    return `<li><button class="row" data-act="edit" data-r="${r}"><div class="row-txt"><span class="row-t">${word} ${r + 1}</span>
      <span class="row-s">${winsOf(mod, g) ? `${esc(names[pts.indexOf(1)] || '—')} gagne` : names.map((n, i) => `${esc(n)} ${mod.result ? num(pts[i]) : sign(pts[i])}`).join(' · ')}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
  }).join('');
  openSheet({ title: `Modifier une ${turnOf(mod, g)}`, body: `<ul class="card list">${rows}</ul>` });
}

function formatSheet() {
  const mod = getGame(setup.gameId), n = Math.max(setup.playerIds.length, rangeOf(mod, setup.options).min);
  openSheet({
    title: 'Format',
    body: `<ul class="card list">${mod.formats.map(f => `<li><button class="opt-row ${f.id === setup.format ? 'on' : ''}" style="width:100%;text-align:left" data-act="setFormat" data-v="${f.id}" role="radio" aria-checked="${f.id === setup.format}">
      <span class="radio"></span><span class="row-txt"><span class="row-t">${f.name}</span><span class="row-s">${mod.formatSummary({ ...setup, format: f.id }, n)}</span></span></button></li>`).join('')}</ul>`
  });
}

function optionsSheet() {
  const mod = getGame(setup.gameId), o = setup.options, n = setup.playerIds.length;
  const rows = mod.visibleOptions(o, n).filter(d => !d.prominent).map(d => d.type === 'choice'
    ? `<section class="section" data-key="o-${d.key}"><h3 class="label">${d.label}</h3>${segmented(d.choices, o[d.key], 'setOpt', d.label, { k: d.key })}<p class="hint">${fr(d.desc(o))}</p></section>`
    : `<div class="opt-row" data-key="o-${d.key}"><div class="row-txt"><span class="row-t">${d.label}</span><span class="row-s" style="white-space:normal">${fr(d.desc(o))}</span></div>${toggle(!!o[d.key], 'setOpt', { k: d.key }, d.label)}</div>`);
  const first = rows.findIndex(r => r.startsWith('<div'));
  const choices = rows.filter(r => r.startsWith('<section')).join('');
  const toggles = rows.filter(r => r.startsWith('<div'));
  openSheet({
    title: 'Règles et variantes',
    sub: mod.optionsSub || 'Tout est désactivé par défaut : règles de base',
    body: choices + (first >= 0 ? `<section class="section"><h3 class="label">Variantes</h3><div class="card list pad-x">${toggles.join('')}</div></section>` : ''),
    foot: '<button class="btn btn-primary" data-act="sheetClose">OK</button>',
    onClose: () => render()
  });
}

const statRow = (id, key, name, val) => `<button class="bar-row" data-act="playerGame" data-id="${id}" data-k="${esc(key)}"><span class="bar-l">${esc(name)}</span>${val}</button>`;
const statTile = t => `<div class="tile"><b>${typeof t.v === 'number' ? num(t.v) : t.v}</b><span>${t.l}</span></div>`;
/** Un joueur dans un jeu : ses victoires, les chiffres propres à ce jeu, puis ses dernières parties. */
function playerGameSheet(id, key) {
  const p = playerById(id), list = p ? gamesOf(db, getGame, id, key) : []; if (!list.length) return;
  reading = { id, k: key };
  const n = list.length, won = list.filter(t => t.won).length, drink = isDrink(list[0].mod), { tiles, bars } = gameStats(list), sips = list.reduce((a, t) => a + t.total, 0);
  const how = t => (drink ? plural(t.total, 'gorgée', 'gorgées') : t.won ? 'Gagnée' : t.of > 2 ? `${t.place}e sur ${t.of}` : 'Perdue');
  openSheet({
    title: `${esc(p.name)} · ${esc(titleOf(list[0].g))}`,
    body: `<div class="tiles stat">${[...(drink ? [{ v: sips, l: `${sips > 1 ? 'gorgées' : 'gorgée'} sur ${plural(n, 'partie', 'parties')}` }]
      : [{ v: `${won} sur ${n}`, l: won > 1 ? 'parties gagnées' : 'partie gagnée' }]), ...tiles].map(statTile).join('')}</div>
      ${bars ? `<section class="section"><h3 class="label">${bars.title}</h3><div class="card pad bars stat">${bars.rows.map(b =>
        `<div class="bar-row"><span class="bar-l">${b.l}</span><span class="track"><i style="width:${b.n / b.of * 100}%"></i></span><span class="num">${b.n}<small>${Math.round(b.n / b.of * 100)}\u202f%</small></span></div>`).join('')}
        </div><p class="hint">Sur ${plural(bars.rows[0].of, bars.title === 'Ses mains' ? 'main' : 'manche', bars.title === 'Ses mains' ? 'mains' : 'manches')}</p></section>` : ''}
      <section class="section"><h3 class="label">${n > 5 ? 'Ses dernières parties' : n > 1 ? 'Ses parties' : 'Sa partie'}</h3><ul class="card list">${list.slice(0, 5).map(t =>
        `<li><button class="row" data-act="open" data-id="${t.g.id}"><div class="row-txt"><span class="row-t">${shortDate(t.g.endedAt || t.g.startedAt)}</span>
          <span class="row-s">${esc(playerNamesOf(t.g).filter((_, i) => i !== t.i).join(', ')) || 'En solo'}</span></div><span class="stat-r ${t.won && !drink ? 'won' : ''}">${t.won && !drink ? icon('crown', 16) : ''}${how(t)}</span>${icon('chevron', 18, 'class="ic chev"')}</button></li>`).join('')}
        ${n > 5 ? `<li><button class="row" data-act="histOf" data-id="${id}" data-k="${esc(key)}"><div class="row-txt"><span class="row-t">Voir les ${n} parties</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>` : ''}</ul></section>`,
    onClose: () => { reading = { id }; }
  });
}

function playerSheet(id) {
  const p = playerById(id); if (!p) return;
  reading = { id };
  const s = playerStats(db, getGame, id);
  const inGames = db.games.some(g => g.playerIds.includes(id));
  const most = o => Object.entries(o).sort(([, x], [, y]) => y.played - x.played), byGame = most(s.byGame), drinks = most(s.byDrink);
  openSheet({
    title: esc(p.name),
    body: `<div class="tiles"><div class="tile"><b>${s.played}</b><span>parties terminées</span></div>
        <div class="tile"><b>${s.wins}</b><span>victoires</span></div><div class="tile"><b>${s.winRate} %</b><span>taux de victoire</span></div></div>
      ${s.played > 1 ? `<section class="section"><h3 class="label">Places sur les dernières parties</h3>
        <div class="card pad">${placeChart({ id: 'ch-places', points: playerPlaces(id), name: p.name, animate: true })}</div></section>` : ''}
      ${byGame.length || drinks.length ? `<section class="section"><h3 class="label">Par jeu</h3><div class="card pad bars tap">${byGame.map(([gid, v]) =>
        statRow(id, gid, v.label, `<span class="track"><i style="width:${v.wins / v.played * 100}%"></i></span><span class="num">${v.wins}/${v.played}</span>`)).join('')}
        ${drinks.map(([gid, v]) => statRow(id, gid, v.label, `<span class="num">${plural(v.sips, 'gorgée', 'gorgées')}</span>`)).join('')}</div>
        <p class="hint">${byGame.length ? 'Victoires / parties · touchez' : 'Touchez'} un jeu pour le détail</p></section>` : ''}
      ${inGames ? `<ul class="card list"><li><button class="row" data-act="histOf" data-id="${id}">${icon('history')}<div class="row-txt"><span class="row-t">Voir ses parties</span><span class="row-s">Historique et statistiques</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>
        ${people(db).length > 1 ? `<li><button class="row" data-act="cmpOpen" data-id="${id}">${icon('duo')}<div class="row-txt"><span class="row-t">Comparer avec…</span><span class="row-s">Face-à-face et statistiques</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>` : ''}</ul>` : ''}
      <section class="section"><h3 class="label">Nom</h3><div class="add-row">
        <input class="field" id="pname" type="text" maxlength="16" value="${esc(p.name)}" aria-label="Nom du joueur" data-enter="playerRename" data-id="${id}">
        <button class="icon-btn" data-act="playerRename" data-id="${id}" aria-label="Enregistrer le nom">${icon('check')}</button></div></section>
      ${p.gone ? '' : `<ul class="card list">
        ${people(db).length > 1 ? `<li><button class="row" data-act="mergeOpen" data-id="${id}">${icon('split')}<div class="row-txt"><span class="row-t">Fusionner avec…</span><span class="row-s">Si cette personne a deux fiches</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>` : ''}
        <li><button class="row" data-act="playerAway" data-id="${id}">${icon(p.away ? 'again' : 'down')}<div class="row-txt"><span class="row-t">${p.away ? 'Ne plus ranger' : 'Ranger ce joueur'}</span><span class="row-s">${p.away ? 'Il revient avec les autres' : 'À part, en bas de la liste. Ses parties restent.'}</span></div></button></li></ul>`}
      ${p.gone ? `<button class="btn btn-secondary" data-act="playerBack" data-id="${id}">Remettre dans les joueurs</button>`
        : `<div class="section"><button class="btn btn-danger" data-act="playerDelete" data-id="${id}">Supprimer ce joueur</button>
        ${inGames ? '<p class="hint center">Ses parties restent dans l’historique, avec son nom.</p>' : ''}</div>`}`,
    foot: `<button class="btn btn-primary" data-act="playWith" data-id="${id}">Jouer avec ${esc(p.name)}</button>`
  });
}

/** Réunir deux fiches : d'abord celles qui portent le même nom ; ceux qui ont joué ensemble sont deux personnes. */
function mergeSheet(id) {
  const p = playerById(id), flat = flatName(p.name), twin = o => flatName(o.name) === flat;
  const list = people(db).filter(o => o.id !== id && !metInGame(db, id, o.id)).sort((a, b) => twin(b) - twin(a) || byName(a, b));
  openSheet({ title: `Fusionner ${esc(p.name)} avec…`,
    sub: list.length ? `Les parties de ${esc(p.name)} iront sur la fiche choisie` : '',
    body: list.length ? `<ul class="card list">${list.map(o => `<li><button class="row" data-act="mergeDo" data-id="${id}" data-v="${o.id}">${avatar(o.name)}<div class="row-txt"><span class="row-t">${esc(o.name)}</span>
        <span class="row-s">${twin(o) ? 'Même nom · ' : ''}${plural(playerStats(db, getGame, o.id).played, 'partie', 'parties')}</span></div></button></li>`).join('')}</ul>`
      : `<p class="ask-t">${esc(p.name)} a déjà joué avec tous les autres : ce sont des personnes différentes.</p>` });
  document.querySelector('#sheet .sh-body').scrollTop = 0;
}

/** Face-à-face : choix de l'autre joueur, ceux qui ont le plus joué avec « fixed » d'abord. side : la place à remplir (a ou b). */
function comparePicker(fixed, current, side) {
  const row = o => `<li><button class="opt-row ${o.id === current ? 'on' : ''}" style="width:100%;text-align:left" data-act="cmpSet" data-f="${esc(fixed)}" data-side="${side}" data-v="${esc(o.id)}" role="radio" aria-checked="${o.id === current}">
      <span class="radio"></span><span class="row-txt"><span class="row-t">${esc(nameOf(o.id))}</span><span class="row-s">${o.together ? `${plural(o.together, 'partie', 'parties')} ensemble` : 'Jamais ensemble'}</span></span></button></li>`;
  openSheet({ title: `Comparer ${esc(nameOf(fixed))} avec…`, body: `<ul class="card list" role="radiogroup">${opponents(db, getGame, fixed).map(row).join('')}</ul>` });
  document.querySelector('#sheet .sh-body').scrollTop = 0;   // la liste remplace la fiche du joueur, peut-être défilée
}

/* Championnat : création et modification (nom, année, joueurs, parties comptées). */
let champDraft = null;
function champSheet() {
  const d = champDraft; if (!d) return;
  const y = new Date().getFullYear();
  const years = [...new Set([y, y + 1, d.year])].sort((a, b) => a - b);
  const opt = (all, t, sub) => `<li><button class="opt-row ${d.all === all ? 'on' : ''}" style="width:100%;text-align:left" data-act="champRule" data-v="${all ? 1 : 0}" role="radio" aria-checked="${d.all === all}">
    <span class="radio"></span><span class="row-txt"><span class="row-t">${t}</span><span class="row-s" style="white-space:normal">${sub}</span></span></button></li>`;
  const few = d.playerIds.length < 2;
  openSheet({
    title: d.id ? 'Modifier le championnat' : 'Nouveau championnat',
    sub: 'Qui gagnera le plus de parties, tous jeux confondus ?',
    body: `<section class="section"><h3 class="label"><label for="ch-name">Nom</label></h3>
        <input class="field" id="ch-name" type="text" maxlength="32" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"
          value="${esc(d.name)}" data-input="champName" data-enter="blurField"></section>
      <section class="section"><h3 class="label">Année</h3>${segmented(years.map(v => [String(v), String(v)]), String(d.year), 'champYear', 'Année')}</section>
      <section class="section"><div class="section-h"><h3 class="label">Joueurs · ${d.playerIds.length}</h3><span class="hint">2 au moins</span></div>
        <div class="chips" role="group" aria-label="Joueurs du championnat">${[...recentPlayers(db), ...db.players.filter(pl => pl.gone && d.playerIds.includes(pl.id))].filter(pl => !pl.away || d.playerIds.includes(pl.id)).map(pl => {
          const on = d.playerIds.includes(pl.id);
          return `<button class="chip ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" data-act="champPlayer" data-id="${pl.id}">${on ? icon('check', 16) : ''}${esc(pl.name)}</button>`;
        }).join('')}</div></section>
      <section class="section"><h3 class="label">Parties comptées</h3><ul class="card list" role="radiogroup" aria-label="Parties comptées">
        ${opt(false, 'Dès deux joueurs du groupe', 'Une partie compte dès que deux d’entre vous y jouent, même avec des invités')}
        ${opt(true, 'Tout le groupe à la table', 'Seules les parties où vous êtes tous là comptent')}</ul></section>`,
    foot: `<button class="btn btn-primary" data-act="champSave" ${few ? 'disabled' : ''}>${few ? 'Choisissez au moins 2 joueurs' : d.id ? 'Enregistrer' : 'Lancer le championnat'}</button>`,
    onClose: () => { champDraft = null; }
  });
}
function champMenu() {
  const c = champById(route.params.id); if (!c) return;
  openSheet({
    title: esc(c.name),
    sub: andList(champStandings(c).members.map(id => esc(nameOf(id)))),
    body: `<ul class="card list">
        <li><button class="row" data-act="champEdit">${icon('edit')}<div class="row-txt"><span class="row-t">Modifier le championnat</span><span class="row-s">Nom, année, joueurs, parties comptées</span></div></button></li>
        <li><button class="row" data-act="champShare">${icon('share')}<div class="row-txt"><span class="row-t">Partager le classement</span></div></button></li>
      </ul>
      <button class="btn btn-danger" data-act="champDelete">Supprimer le championnat</button>
      <p class="hint center">Les parties, elles, restent dans l’historique.</p>`
  });
}

function shareText(g) {
  const mod = modOf(g), names = namesOf(g), rows = ranking(mod, g), unit = v => (mod.result ? 'restants' : winsOf(mod, g) ? unitOf(mod, v, g) : 'pts');
  return `${titleOf(g)} — ${progressOf(g).label}\n\n` + rows.map(r => `${r.rank}. ${names[r.i]} — ${num(r.total)} ${unit(r.total)}`).join('\n') + '\n\nAvec Ardoise';
}

/* ═══════════════ API offerte aux modules de jeu ═══════════════ */
/** Une manche déjà jouée a changé : cela peut terminer la partie, ou la relancer (Skyjo : passer ou non la barre des 100 points).
    `undo` : ce que fait « Annuler », proposé dans le message. */
function roundEdited(g, msg, { tail = '', undo = null } = {}) {
  const mod = modOf(g), over = mod.isOver(g);
  const say = end => toast(msg + end, undo ? { ms: 6000, action: { label: 'Annuler', fn: () => run(() => { undo(); roundEdited(g, 'Échange annulé'); }) } } : {});
  buzz(16);
  if (g.status === 'playing' && over && mod.prepareRound) {
    g.rounds.length = g.cur; g.status = 'done'; g.endedAt = Date.now();
    if (db.current === g.id) db.current = null;
    save(); say(' · la partie est terminée');
    go('end', { id: g.id });
    return;
  }
  // une partie arrêtée à la main (« Terminer la partie ») reste terminée
  if (g.status === 'done' && !over && mod.prepareRound && !manualOf(mod, g)) {
    g.status = 'playing'; g.endedAt = null; g.cur = g.rounds.length; mod.prepareRound(g); db.current = g.id;
    save(); say(' · la partie reprend');
    go('game', { id: g.id });
    return;
  }
  save(); say(tail);
  render();
}
const api = {
  game: () => gameById(route.params.id),
  names: playerNamesOf,
  sideNames: namesOf,
  totals: (g, upto) => gameTotals(g, upto),
  save,
  render: anim => render({ enter: !!anim }),
  toast,
  shake: id => shake(document.getElementById(id)),
  sheet: openSheet,
  closeSheet: () => closeSheet(true),
  draft: () => draft,
  editorRefresh: renderEditor,
  roundEdited,
  finishRound(g) {
    const mod = modOf(g);
    g.cur++; g.step = 'bid';
    if (mod.isOver(g)) {
      g.status = 'done'; g.endedAt = Date.now();
      if (db.current === g.id) db.current = null;
      save(); buzz(30);
      go('end', { id: g.id, celebrate: true });
    } else {
      if (mod.prepareRound) mod.prepareRound(g);
      save(); buzz(16);
      go('game', { id: g.id, animate: true });
    }
  },
  /** Termine la partie tout de suite (jeux sans fin prévue). */
  endGame(g) {
    g.status = 'done'; g.endedAt = Date.now();
    if (db.current === g.id) db.current = null;
    save(); buzz(30);
    go('end', { id: g.id, celebrate: true });
  },
  previewTotals: (g, r, round) => totals(modOf(g), { ...g, rounds: g.rounds.map((x, k) => (k === r ? round : x)) })
};
GAMES.forEach(m => on(m.actions(api)));

/* ═══════════════ Actions ═══════════════ */
/** Option principale de l'écran « Nouvelle partie » : choix, texte (nom du jeu) ou nombre avec raccourcis. */
function mainOption(o) {
  const v = setup.options[o.key];
  const lbl = `<h2 class="label"><label for="opt-${o.key}">${o.label}</label></h2>`;
  if (o.type === 'text') return `<section class="section" data-key="o-${o.key}">${lbl}
    <input class="field" id="opt-${o.key}" type="text" maxlength="${o.max || 20}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"
      placeholder="${esc(o.placeholder || '')}" value="${esc(v || '')}" data-input="setOptText" data-k="${o.key}" data-enter="blurField">
    ${o.models && !setup.template ? `<div class="models" role="group" aria-label="Jeux déjà réglés">${o.models.map(m => `<button class="chip ${v === m.name ? 'on' : ''}" data-act="setOptModel" data-v="${esc(m.name)}" aria-pressed="${v === m.name}">${esc(m.name)}</button>`).join('')}</div>` : ''}</section>`;
  if (o.type === 'number') return `<section class="section" data-key="o-${o.key}">${lbl}
    <div class="num-pick"><input class="field num" id="opt-${o.key}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done"
      value="${esc(v ?? '')}" data-input="setOptNum" data-k="${o.key}" data-enter="blurField">
      ${(o.presets || []).map(p => `<button class="chip ${+v === p ? 'on' : ''}" data-act="setOptPreset" data-k="${o.key}" data-v="${p}" aria-pressed="${+v === p}">${num(p)}</button>`).join('')}</div></section>`;
  if (o.type === 'multi') {
    const sel = Array.isArray(v) ? v : [], n = setup.playerIds.length;
    const fits = c => !o.fits || o.fits(c.id, n);   // jeu possible au nombre de joueurs actuel ?
    const item = c => {
      const on = sel.includes(c.id);
      return `<button class="pack ${on ? 'on' : ''} ${c.hot ? 'hot' : ''} ${fits(c) ? '' : 'off'}" role="checkbox" aria-checked="${on}" data-act="setOptMulti" data-k="${o.key}" data-v="${c.id}">
        ${icon(c.icon || 'cards', 22)}<span class="pack-t"><b>${c.name}</b><span class="pack-d">${c.desc}</span></span><span class="pack-ok">${icon('check', 16)}</span></button>`;
    };
    // choix regroupés (c.group) : chaque groupe se replie, son en-tête dit ce qui y est coché ;
    // un choix seul dans son groupe reste à découvert
    const groups = [];
    o.choices.forEach(c => { const g = groups[groups.length - 1]; if (g && g.name === (c.group || '')) g.items.push(c); else groups.push({ name: c.group || '', items: [c] }); });
    const open = setup.open || [];
    const block = g => {
      if (!g.name || g.items.length === 1) return g.items.map(item).join('');
      const on = g.items.filter(c => sel.includes(c.id)), isOpen = open.includes(g.name);
      const summary = on.length ? on.map(c => c.name).join(', ')
        : n >= 2 && !g.items.some(fits) ? `Pas à ${n} joueurs` : g.items.map(c => c.name).join(', ');
      return `<div class="packs-c ${isOpen ? 'open' : ''} ${setup.opening === g.name ? 'opening' : ''}">
        <button class="pack-g" data-act="setOptGroup" data-g="${esc(g.name)}" aria-expanded="${isOpen}">
          <span class="pack-t"><b>${esc(g.name)}</b><span class="pack-d ${on.length ? 'sel' : ''}">${summary}</span></span>
          ${on.length ? `<span class="pack-n" aria-label="${plural(on.length, 'jeu coché', 'jeux cochés')}">${on.length}</span>` : ''}<span class="pack-c">${icon('caret', 20)}</span></button>
        ${isOpen ? g.items.map(item).join('') : ''}</div>`;
    };
    return `<section class="section" data-key="o-${o.key}"><div class="section-h"><h2 class="label">${o.label}</h2>${groups.length > 1 ? `<span class="hint">${plural(sel.length, 'jeu choisi', 'jeux choisis')}</span>` : ''}</div>
      <div class="packs" role="group" aria-label="${esc(o.label)}">${groups.map(block).join('')}</div>${o.desc ? `<p class="hint">${fr(o.desc(setup.options))}</p>` : ''}</section>`;
  }
  return `<section class="section" data-key="o-${o.key}"><h2 class="label">${o.label}</h2>
    ${segmented(o.choices, v, 'setOptMain', o.label, { k: o.key })}${o.desc && o.desc(setup.options) ? `<p class="hint">${fr(o.desc(setup.options))}</p>` : ''}</section>`;
}
/** Jeux proposés dans « Nouvelle partie » : les plus récents d'abord, les jeux enregistrés parmi eux. */
function pickerEntries() {
  const last = {};
  db.games.forEach(g => { const k = gameKey(g); last[k] = Math.max(last[k] || 0, g.startedAt || 0); });
  const libre = getGame('libre');
  const mods = GAMES.filter(m => m !== libre).map(m => ({ id: m.id, name: m.name, tagline: m.tagline, ic: m.icon, drink: isDrink(m), at: last[m.id] || 0 }));
  const mine = libre ? (db.prefs.customGames || []).map(t => ({ id: 'libre', t: t.name, name: t.name, tagline: libre.describe(t.options), ic: libre.icon,
    at: Math.max(t.at || 0, last[`libre:${t.name.toLowerCase()}`] || 0) })) : [];
  const byRecency = (a, b) => b.at - a.at;
  return {
    soft: [...mods.filter(e => !e.drink), ...mine].sort(byRecency),
    drink: mods.filter(e => e.drink).sort(byRecency),
    other: libre ? { id: 'libre', name: libre.name, tagline: libre.tagline, ic: 'plus' } : null
  };
}
/** Compteur libre : reprend un jeu enregistré, ou part de zéro. */
function applyTemplate(name) {
  const mod = getGame('libre'), key = String(name || '').toLowerCase();
  const t = key ? (db.prefs.customGames || []).find(x => x.name.toLowerCase() === key) : null;
  setup.options = { ...mod.defaultOptions(), ...(t ? t.options : {}), name: t ? t.name : '' };
  setup.template = t ? t.name : null;
}
/** Un jeu libre nommé est gardé avec ses réglages (12 au plus, le plus récent d'abord). */
function saveTemplate(o) {
  const { name, ...options } = o;
  const list = (db.prefs.customGames || []).filter(t => t.name.toLowerCase() !== name.toLowerCase());
  list.unshift({ name, options, at: Date.now() });
  db.prefs.customGames = list.slice(0, 12);
}
const byLast = () => db.games.slice().sort((a, b) => b.startedAt - a.startedAt);
/** Prépare une partie : les joueurs de la dernière (ou de `from`) sont déjà là. */
function startSetup(gameId, from = null) {
  const last = from || byLast()[0], gid = gameId || (GAMES.length === 1 ? GAMES[0].id : null);
  const ids = last ? last.playerIds.filter(id => playerById(id) && !playerById(id).gone) : [];
  setup = { gameId: gid, playerIds: ids, tiles: ids.length ? ids.slice() : recentPlayers(db).filter(p => !p.away).slice(0, 8).map(p => p.id) };
  if (gid) initSetupGame(gid, from);
}
/** Chaque jeu retrouve ses derniers réglages, même si l'on a joué à autre chose depuis. */
function initSetupGame(gid, from = null) {
  const last = from || byLast().find(g => g.gameId === gid);
  const mod = getGame(gid);
  setup.gameId = gid;
  setup.format = last && mod.formats.some(f => f.id === last.format) ? last.format : mod.defaultFormat;
  setup.options = last ? { ...mod.defaultOptions(), ...last.options } : mod.defaultOptions();
  if (mod.cleanOptions) setup.options = mod.cleanOptions(setup.options);
  // jeu de cartes possédé (36 ou 54) : on reprend le dernier choix, quel que soit le jeu
  if (db.prefs.deck && mod.options.some(o => o.key === 'deck')) setup.options.deck = db.prefs.deck;
  // un choix qui n'existe plus (ex. Tournée « 40 cartes », devenu Court / Moyen / Long) revient à sa valeur par défaut
  mod.options.forEach(o => { if (o.type === 'choice' && !o.choices.some(([v]) => v === setup.options[o.key])) setup.options[o.key] = o.def; });
}
/* Le mot de passe : taper « sexe » comme nom de joueur fait apparaître les jeux coquins de Tournée (ou les cache à nouveau).
   Aucun joueur n'est créé, et rien dans l'app n'en parle tant qu'ils sont cachés. */
function syncTournee() { const t = getGame('tournee'); t.unlock(db.prefs.spicy); t.remember(db); }
function secret(name) {
  if (!['sexe', 'sex'].includes(flatName(name))) return false;
  const on = db.prefs.spicy = !db.prefs.spicy;
  save(); syncTournee();
  if (setup && setup.gameId === 'tournee') {
    setup.options = getGame('tournee').cleanOptions(setup.options);
    if (on) setup.open = [...(setup.open || []), 'Interdit'];   // la surprise attend, dépliée
  }
  toast(on ? 'Chut… Les jeux interdits sont débloqués' : 'Ni vu ni connu : tout est de nouveau caché', { ms: 4500 });
  return true;
}
/** Depuis la recherche de l'onglet Joueurs. */
function newPlayer(name) {
  if (secret(name)) { route.params.q = ''; render(); return; }
  const p = playerByName(db, name); save(); route.params.q = ''; render(); toast(`${p.name} est ajouté`);
}
/** Ajoute à la partie le joueur trouvé, ou un nouveau. */
function addFound(p, name) {
  if (secret(name)) return;
  const max = rangeOf(getGame(setup.gameId), setup.options).max;
  if (setup.playerIds.length >= max) { toast(`${max} joueurs au maximum`); return; }
  const pl = p || playerByName(db, name);
  if (!p) save();
  toggleSetupPlayer(pl.id);
}
/** Met un joueur dans la partie, ou l'en retire. Autour de la table, l'ordre est celui des tuiles. */
function toggleSetupPlayer(id) {
  const max = rangeOf(getGame(setup.gameId), setup.options).max, on = setup.playerIds.includes(id);
  if (!on && setup.playerIds.length >= max) { toast(`${max} joueurs au maximum`); return false; }
  if (!setup.tiles.includes(id)) setup.tiles.push(id);
  setup.playerIds = setup.tiles.filter(x => (x === id ? !on : setup.playerIds.includes(x)));
  return true;
}

/** La fiche de joueur d'où l'on part, si l'on en lit une. */
const cardOpen = () => (route.name === 'players' && sheetOpen() && reading) || undefined;
/** Où mène un bouton « go ». */
const leads = d => [d.to, d.id ? { id: d.id } : d.card ? { card: { id: d.card, k: d.k } } : d.to === 'history' && d.keep ? { ...histFilters } : {}];
on({
  go: d => go(...leads(d)),
  reload: () => location.reload(),
  open: d => {
    const g = gameById(d.id); if (!g || !okGame(g)) return;
    if (g.status === 'playing') { db.current = g.id; save(); }
    // le retour ramène d'où l'on vient : historique, championnat, face-à-face ou fiche d'un joueur
    const card = cardOpen(), from = ['history', 'champ', 'compare'].includes(route.name) ? route.name : card ? 'card' : undefined;
    go(g.status === 'done' ? 'end' : 'game', { id: g.id, from, champ: from === 'champ' ? route.params.id : undefined, card });
  },
  newGame: () => { const from = gripFan(); startSetup(); go('newgame', {}, { via: from && (ghost => throwCard(ghost, from)) }); },
  pickGame: d => {
    setup.template = null;
    initSetupGame(d.g);
    if (d.g === 'libre') applyTemplate(d.t);
    render({ enter: true });
    page().scrollTop = 0;   // la liste des jeux a pu être défilée
  },
  setupPick: d => { if (toggleSetupPlayer(d.id)) render(); },
  setupAll: () => { findQ = ''; whoSheet(); },
  setupSeats: seatSheet,
  setupUp: d => {
    const t = setup.tiles, a = setup.playerIds, k = +d.k, i = t.indexOf(a[k - 1]), j = t.indexOf(a[k]);
    [t[i], t[j]] = [t[j], t[i]]; setup.playerIds = t.filter(x => a.includes(x)); seatSheet();
  },
  whoFind: v => { findQ = v; whoSheet(); },
  // au doigt, la recherche est finie : le clavier se ferme et le bouton OK revient
  whoPick: d => { if (!toggleSetupPlayer(d.id)) return; if (findQ) { findQ = ''; document.getElementById('find').blur(); } whoSheet(); },
  // au clavier, on enchaîne les noms
  whoEnter: (v, el) => {
    const q = normName(v); if (!q) { el.blur(); return; }
    if (secret(q)) { findQ = ''; el.blur(); whoSheet(); return; }
    const p = meant(q);
    if (!p && findPlayers(people(db), q).length) return;
    if (p && setup.playerIds.includes(p.id)) toast(`${p.name} est déjà dans la partie`); else addFound(p, q);
    findQ = ''; whoSheet();
  },
  whoCreate: () => { addFound(null, normName(findQ)); findQ = ''; document.getElementById('find').blur(); whoSheet(); },
  otherPlayers: () => {
    const old = gameById(route.params.id); if (!old) return;
    startSetup(old.gameId, old);
    setup.template = old.gameId === 'libre' && (db.prefs.customGames || []).some(t => t.name === old.options.name) ? old.options.name : null;
    go('newgame');
  },
  setupFormat: formatSheet,
  setFormat: d => { setup.format = d.v; closeSheet(true); render(); },
  setupOptions: optionsSheet,
  setOptMain: d => { setup.options[d.k] = d.v; render(); },
  setOptText: (v, el) => {
    setup.options[el.dataset.k] = v;
    const mod = getGame(setup.gameId), t = document.querySelector('.tb-title');   // titre en direct (« Autre jeu » → « Mölkky »)
    if (mod.title && t) t.textContent = mod.title({ options: { ...setup.options, name: String(v).trim() } });
  },
  // un jeu connu : son nom et ses réglages d'un coup ; le toucher à nouveau efface tout
  setOptModel: d => {
    const mod = getGame(setup.gameId), m = mod.options.find(o => o.models).models.find(x => x.name === d.v);
    setup.options = { ...mod.defaultOptions(), ...(setup.options.name === m.name ? {} : { name: m.name, ...m.options }) };
    render();
  },
  setOptNum: (v, el) => {
    const n = parseInt(String(v).replace(/\D/g, ''), 10);
    setup.options[el.dataset.k] = Number.isFinite(n) ? n : '';
    document.querySelectorAll(`.chip[data-act="setOptPreset"][data-k="${el.dataset.k}"]`).forEach(c => {
      const on = +c.dataset.v === n; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on);
    });
  },
  setOptPreset: d => { setup.options[d.k] = +d.v; render(); },
  setOptMulti: d => {
    const cur = Array.isArray(setup.options[d.k]) ? setup.options[d.k] : [];
    const next = cur.includes(d.v) ? cur.filter(x => x !== d.v) : [...cur, d.v];
    if (!next.length) { toast('Gardez au moins un jeu'); return; }
    setup.options[d.k] = next; render();
  },
  // ouvrir ou replier un groupe de jeux (Tournée) ; ses jeux apparaissent en douceur
  setOptGroup: d => {
    const open = setup.open || [];
    const was = open.includes(d.g);
    setup.open = was ? open.filter(x => x !== d.g) : [...open, d.g];
    setup.opening = was ? null : d.g;
    render(); setup.opening = null;
  },
  blurField: (v, el) => el.blur(),
  tplRemove: () => {
    const name = setup.template; if (!name) return;
    db.prefs.customGames = (db.prefs.customGames || []).filter(t => t.name.toLowerCase() !== name.toLowerCase());
    save(); toast(`« ${name} » retiré de vos jeux`);
    setup.gameId = null; setup.template = null; render({ enter: 'back' });
  },
  endGame: async () => {
    const g = gameById(route.params.id);
    if (!g) return;
    closeSheet(true);   // « Continuer » ramène à la partie, pas au menu
    const ok = await ask({ title: 'Terminer la partie ?', text: isFree(modOf(g)) ? 'La tournée s’arrête sur cette carte.' : 'Le classement actuel devient le résultat final.',
      ok: 'Terminer', cancel: 'Continuer' });
    if (!ok || gameById(g.id) !== g || g.status !== 'playing') return;
    closeSheet(true);
    if (!isFree(modOf(g))) { g.rounds.length = Math.min(g.cur, g.rounds.length); g.cur = g.rounds.length; }
    g.status = 'done'; g.endedAt = Date.now();
    if (db.current === g.id) db.current = null;
    save(); buzz(30);
    go('end', { id: g.id, celebrate: true });
  },
  setOpt: d => {
    const def = getGame(setup.gameId).options.find(o => o.key === d.k);
    setup.options[d.k] = def.type === 'choice' ? d.v : !setup.options[d.k];
    optionsSheet();
  },
  startGame: () => {
    const mod = getGame(setup.gameId);
    if (mod.startBlock && mod.startBlock(setup.options, setup.playerIds.length)) return;
    if (setup.options.deck) db.prefs.deck = setup.options.deck;
    const g = { id: uid('g'), gameId: mod.id, status: 'playing', startedAt: Date.now(), endedAt: null,
      playerIds: setup.playerIds.slice(), format: setup.format, options: { ...setup.options }, dealer: 0 };
    mod.setup(g);
    if (mod.id === 'libre' && g.options.name) saveTemplate(g.options);
    g.playerIds.forEach(id => { delete playerById(id).away; });   // il rejoue : il n'est plus rangé
    db.games.push(g); db.current = g.id; setup = null; save();
    go('round', { id: g.id });
  },
  rematch: () => {
    const old = gameById(route.params.id), mod = modOf(old);
    const g = { id: uid('g'), gameId: old.gameId, status: 'playing', startedAt: Date.now(), endedAt: null,
      playerIds: old.playerIds.slice(), format: old.format, options: { ...old.options }, dealer: (old.dealer + 1) % old.playerIds.length };
    mod.setup(g);
    g.playerIds.forEach(id => { delete playerById(id).gone; });   // il rejoue : il revient dans les joueurs
    db.games.push(g); db.current = g.id; save();
    if (still()) toast(isDrink(mod) || isFree(mod) ? 'C’est reparti !' : 'Revanche !');   // sinon, l'éponge le dit : le titre s'écrit là où serait le message
    go('round', { id: g.id }, { via: sponge });
  },
  edit: d => openEditor(route.params.id, +d.r),
  editList: editListSheet,
  edSave: () => {
    const g = gameById(draft.gameId), v = modOf(g).validateRound(g, draft.round, draft.r);
    if (!v.ok) { toast(v.msg); shake(document.getElementById('ed-tally')); return; }
    const r = draft.r;
    g.rounds[r] = draft.round; draft = null;
    closeSheet(true);
    roundEdited(g, `${turnOf(modOf(g), g) === 'manche' ? 'Manche' : 'Volée'} ${r + 1} modifiée`, { tail: ' · totaux recalculés' });
  },
  menu: menuSheet,
  hfGame: () => filterSheet('game'),
  hfPlayer: () => filterSheet('player'),
  hfSet: d => { route.params[d.kind] = d.v || null; closeSheet(true); render({ enter: 'fade' }); page().scrollTop = 0; },
  histOf: d => go('history', { player: d.id, game: d.k, card: cardOpen() }),
  // face-à-face : depuis la fiche d'un joueur ; avec un seul autre joueur, pas besoin de choisir
  cmpOpen: d => {
    const others = people(db).filter(x => x.id !== d.id);
    if (others.length === 1) go('compare', { a: d.id, b: others[0].id, card: cardOpen() });
    else comparePicker(d.id, null, 'b');
  },
  cmpPick: d => { const p = route.params, other = d.side === 'a' ? 'b' : 'a'; comparePicker(p[other], p[d.side], d.side); },
  cmpSet: d => {
    if (route.name !== 'compare') { go('compare', { a: d.f, b: d.v, card: cardOpen() }); return; }
    Object.assign(route.params, { [d.side]: d.v, all: false });
    closeSheet(true); render({ enter: 'fade' }); page().scrollTop = 0;
  },
  cmpAll: () => { route.params.all = true; render(); },
  chartFocus: d => { route.params.focus = +d.i; render(); },
  rules: d => {
    const m = getGame(d.game);
    const heads = ruleHeads(m.rulesHtml);
    openSheet({ title: `Règles · ${m.name}`, body: `<div class="rules">${m.rulesHtml}</div>`,
      nav: heads.length > 3 ? `<nav class="sh-nav" aria-label="Aller à">${heads.map((h, k) => `<button class="chip ${k ? '' : 'on'}" data-act="ruleGo" data-k="${k}">${h}</button>`).join('')}</nav>` : '' });
    const box = document.querySelector('#sheet .sh-body');
    box.scrollTop = 0;
    // le raccourci de la partie qu'on lit reste marqué
    if (heads.length > 3) box.addEventListener('scroll', () => markRule(box), { passive: true });
  },
  ruleGo: d => {
    const box = document.querySelector('#sheet .sh-body'), h = box.querySelectorAll('.rule-h')[+d.k];
    if (h) box.scrollTo({ top: box.scrollTop + h.getBoundingClientRect().top - box.getBoundingClientRect().top - 8, behavior: still() ? 'auto' : 'smooth' });
  },
  share: () => {
    const g = gameById(route.params.id), txt = shareText(g);
    closeSheet(true);
    if (navigator.share) navigator.share({ title: 'Ardoise', text: txt }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Scores copiés')).catch(() => toast('Copie impossible'));
  },
  // pas de confirmation : la suppression s'annule depuis le message qui suit
  deleteGame: () => {
    const g = gameById(route.params.id); if (!g) return;
    const k = db.games.indexOf(g), wasCurrent = db.current === g.id, done = g.status === 'done';
    const { from, card } = route.params, champ = from === 'champ' && route.params.champ;
    // l'écran d'arrivée la montre encore, le temps d'un coup d'éponge à sa place ; puis la liste se resserre
    if (champ && champById(champ)) go('champ', { id: champ }, { plain: true });
    else if (from === 'compare') go('compare', {}, { plain: true });
    else if (from === 'card') go('players', {}, { plain: true });
    else go(from === 'history' ? 'history' : 'home', from === 'history' ? { ...histFilters } : {}, { plain: true });
    const place = document.querySelector(`#view [data-key="${g.id}"]`);
    if (place) place.dataset.wipe = 300;
    db.games.splice(k, 1);
    if (wasCurrent) db.current = null;
    save(); render();
    if (card) { route.params.card = card; reopenCard(); }
    toast(done ? 'Partie supprimée' : 'Partie abandonnée', { ms: 6000, action: { label: 'Annuler', fn: () => run(() => {
      if (gameById(g.id)) return;
      db.games.splice(Math.min(k, db.games.length), 0, g);
      if (wasCurrent && !db.current) db.current = g.id;
      save(); render(); toast(done ? 'Partie restaurée' : 'Partie reprise');
    }) } });
  },
  settings: settingsSheet,
  rulesAll: rulesListSheet,
  sound: () => { db.prefs.sound = !soundOn(); save(); settingsSheet(); if (soundOn()) soundReady(); },
  theme: d => { db.prefs.theme = d.v; save(); applyTheme(); settingsSheet(); },
  export: exportData,
  purgeBroken: async () => {
    const bad = db.games.filter(g => !okGame(g));
    if (!bad.length) return;
    const ok = await ask({ title: bad.length > 1 ? `Effacer ${bad.length} parties illisibles ?` : 'Effacer la partie illisible ?',
      text: 'Elles ne peuvent plus être affichées. Pensez à exporter une sauvegarde d’abord si vous voulez les garder.', ok: 'Effacer', danger: true });
    if (!ok) return;
    db.games = db.games.filter(g => !bad.includes(g));
    if (db.current && !gameById(db.current)) db.current = null;
    save(); toast(bad.length > 1 ? 'Parties illisibles effacées' : 'Partie illisible effacée'); render();
  },
  importPick: () => {
    // un champ fichier caché, réutilisé ; la restauration demande confirmation
    let inp = document.getElementById('imp-file');
    if (!inp) {
      inp = Object.assign(document.createElement('input'), { type: 'file', id: 'imp-file', accept: '.json,application/json', hidden: true });
      inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) run(importFile, f); });
      document.body.appendChild(inp);
    }
    inp.click();
  },
  saveLater: () => { db.prefs.saveLater = Date.now(); save(); render(); toast('Rappel dans un mois'); },
  wipe: async () => {
    const ok = await ask({ title: 'Tout effacer ?', text: `${plural(db.games.length, 'partie', 'parties')} et ${plural(people(db).length, 'joueur', 'joueurs')} seront supprimés de cet appareil.`,
      ok: 'Tout effacer', danger: true });
    if (!ok) return;
    const old = db;
    db = { ...emptyDb(), prefs: { theme: old.prefs.theme, sound: old.prefs.sound }, legacyImported: true };
    save(); go('home');
    toast('Données effacées', { ms: 7000, action: { label: 'Annuler', fn: () => run(() => { db = old; save(); applyTheme(); render(); toast('Données rétablies'); }) } });
  },
  player: d => playerSheet(d.id),
  playerGame: d => playerGameSheet(d.id, d.k),
  playersFind: v => { route.params.q = v; render(); },
  playersEnter: (v, el) => { if (['sexe', 'sex'].includes(flatName(v)) || normName(v) && !findPlayers(people(db), v).length) newPlayer(v); el.blur(); },
  playersCreate: () => { newPlayer(route.params.q); document.getElementById('find').blur(); },
  playersSort: d => { db.prefs.playerSort = d.v; save(); render(); },
  playWith: d => {
    if (nameTaken(playerById(d.id))) return;
    delete playerById(d.id).gone;
    closeSheet(true); startSetup();
    if (!setup.tiles.includes(d.id)) setup.tiles.push(d.id);
    if (!setup.playerIds.includes(d.id)) setup.playerIds = setup.tiles.filter(x => x === d.id || setup.playerIds.includes(x));
    go('newgame');
  },
  playerAway: d => {
    const p = playerById(d.id); if (!p) return;
    if (p.away) delete p.away; else p.away = true;
    save(); closeSheet(true); render(); toast(p.away ? `${p.name} est rangé en bas de la liste` : `${p.name} est de retour`);
  },
  mergeOpen: d => mergeSheet(d.id),
  mergeDo: d => {
    const from = nameOf(d.id), undo = mergePlayers(db, d.id, d.v); if (!undo) return;
    save(); closeSheet(true); route.params.q = ''; render();
    toast(`${from} et ${nameOf(d.v)} : une seule fiche`, { ms: 7000, action: { label: 'Annuler', fn: () => run(() => { undo(); save(); render(); }) } });
  },
  playerNew: () => openSheet({
    title: 'Nouveau joueur',
    body: `<div class="add-row"><input class="field" id="pnew" type="text" maxlength="16" autocapitalize="words" placeholder="Nom" aria-label="Nom du joueur" data-enter="playerCreate">
      <button class="icon-btn" data-act="playerCreate" aria-label="Ajouter">${icon('check')}</button></div>`
  }),
  playerCreate: () => {
    const name = normName(document.getElementById('pnew').value);
    if (!name) return;
    if (secret(name)) { closeSheet(true); render(); return; }
    if (sameName(people(db), name)) { toast('Ce joueur existe déjà'); return; }
    playerByName(db, name); save(); closeSheet(true); render();
  },
  playerRename: (d, el) => {
    const id = d.id || (el && el.dataset.id);
    const name = normName(document.getElementById('pname').value);
    if (!name) return;
    if (sameName(people(db).filter(p => p.id !== id), name)) { toast('Ce nom est déjà pris'); return; }
    playerById(id).name = name; save(); closeSheet(true); toast('Nom enregistré'); render();
  },
  champOpen: d => go('champ', { id: d.id, from: route.name, ...(route.name === 'end' ? { gid: route.params.id, origin: originOf(route.params) } : {}) }),
  champAllGames: () => { route.params.all = true; render(); },
  champMenu,
  champNew: () => {
    const y = defaultYear();
    // joueurs proposés : le groupe du dernier championnat (l'année suivante, souvent la même bande),
    // sinon ceux de la dernière partie
    const prev = db.championships.slice().sort((a, b) => b.year - a.year || b.createdAt - a.createdAt)[0];
    const last = db.games.slice().sort((a, b) => b.startedAt - a.startedAt)[0];
    const ids = (prev ? prev.playerIds : last ? last.playerIds : []).filter(playerById);
    champDraft = { name: `Championnat ${y}`, year: y, all: false,
      playerIds: ids.length >= 2 ? ids.slice(0, 8) : recentPlayers(db).slice(0, 4).map(p => p.id) };
    champSheet();
  },
  champEdit: () => {
    const c = champById(route.params.id); if (!c) return;
    champDraft = { id: c.id, name: c.name, year: c.year, playerIds: c.playerIds.filter(playerById), all: c.all };
    champSheet();
  },
  champName: v => { if (champDraft) champDraft.name = v; },
  champYear: d => {
    const c = champDraft; if (!c) return;
    if (c.name.trim() === `Championnat ${c.year}`) c.name = `Championnat ${d.v}`;   // le nom par défaut suit l'année
    c.year = +d.v; champSheet();
  },
  champPlayer: d => {
    const c = champDraft; if (!c) return;
    const k = c.playerIds.indexOf(d.id);
    if (k >= 0) c.playerIds.splice(k, 1); else c.playerIds.push(d.id);
    champSheet();
  },
  champRule: d => { if (champDraft) { champDraft.all = d.v === '1'; champSheet(); } },
  champSave: () => {
    const d = champDraft; if (!d || d.playerIds.length < 2) return;
    const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 32) || `Championnat ${d.year}`;
    const fields = { name, year: d.year, playerIds: d.playerIds.slice(), all: d.all };
    champDraft = null;
    if (d.id) {
      const c = champById(d.id); if (!c) return;
      Object.assign(c, fields); save(); closeSheet(true); toast('Championnat enregistré'); render();
      return;
    }
    const c = { id: uid('c'), ...fields, createdAt: Date.now() };
    db.championships.push(c); save(); closeSheet(true);
    go('champ', { id: c.id, from: 'players' });
  },
  // pas de confirmation : la suppression s'annule depuis le message qui suit (les parties ne bougent pas)
  champDelete: () => {
    const c = champById(route.params.id); if (!c) return;
    const k = db.championships.indexOf(c);
    db.championships.splice(k, 1); save(); go('players');
    toast('Championnat supprimé', { ms: 6000, action: { label: 'Annuler', fn: () => run(() => {
      if (champById(c.id)) return;
      db.championships.splice(Math.min(k, db.championships.length), 0, c); save(); render(); toast('Championnat rétabli');
    }) } });
  },
  champShare: () => {
    const c = champById(route.params.id); if (!c) return;
    const s = champStandings(c);
    const txt = `${c.name} — ${champWhen(c)}\n\n${s.rows.map(r => `${r.rank}. ${nameOf(r.id)} — ${plural(r.wins, 'victoire', 'victoires')} en ${plural(r.played, 'partie', 'parties')}`).join('\n')}\n\nAvec Ardoise`;
    closeSheet(true);
    if (navigator.share) navigator.share({ title: c.name, text: txt }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Classement copié')).catch(() => toast('Copie impossible'));
  },
  playerDelete: d => {
    const p = playerById(d.id); if (!p) return;
    const undo = removePlayer(db, d.id);
    save(); closeSheet(true); render();
    toast(`${p.name} : joueur supprimé`, { ms: 6000, action: { label: 'Annuler', fn: () => run(() => {
      if (people(db).includes(p)) return;
      undo(); save(); render();
    }) } });
  },
  playerBack: d => { const p = playerById(d.id); if (!p || nameTaken(p)) return; delete p.gone; save(); closeSheet(true); render(); toast(`${p.name} est de retour`); }
});

/* ═══════════════ Sauvegarde : export (feuille de partage d'iOS) et restauration ═══════════════ */
function exportData() {
  const name = `ardoise-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, text = JSON.stringify(db, null, 2);
  // iPhone : la feuille de partage propose « Enregistrer dans Fichiers », AirDrop, Messages…
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: 'Sauvegarde Ardoise' }).then(markSaved, e => { if (!e || e.name !== 'AbortError') download(text, name); });
    }
  } catch (e) { /* pas de partage de fichiers : téléchargement classique */ }
  download(text, name);
}
function download(text, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  markSaved();
  toast('Sauvegarde téléchargée');
}
async function importFile(f) {
  if (f.size > 20e6) { toast('Ce fichier est bien trop gros pour une sauvegarde'); return; }
  let next;
  try { next = parseBackup(await f.text()); } catch (e) { toast(e.message || 'Fichier illisible', 3600); return; }
  const ok = await ask({ title: 'Restaurer la sauvegarde ?',
    text: `Elle contient ${plural(next.games.length, 'partie', 'parties')} et ${plural(next.players.length, 'joueur', 'joueurs')}. Elle remplace les données actuelles de cet appareil.`,
    ok: 'Restaurer', danger: true });
  if (!ok) return;
  const old = db;
  db = next; db.prefs.savedAt = Date.now();   // ce fichier est la sauvegarde
  save(); applyTheme(); go('home');
  toast('Sauvegarde restaurée', { ms: 7000, action: { label: 'Annuler', fn: () => run(() => { db = old; save(); applyTheme(); render(); toast('Données d’avant rétablies'); }) } });
}

/* ═══════════════ Démarrage ═══════════════ */
installSound(document, soundOn);
installDispatcher();
installDeck(document);
// une barre change de hauteur toute seule (police arrivée, état d'une saisie) : le contenu suit
if ('ResizeObserver' in window) { const ro = new ResizeObserver(() => fitBars()); ['topbar', 'bar', 'tabs'].forEach(id => ro.observe(document.getElementById(id))); }
installEdge(document, { preview: b => preview(...leads(b.dataset)), leave: b => run(() => go(...leads(b.dataset), { plain: true, bare: true })) });
installFan(document);
installGlass(document, tab => { if (!tab.classList.contains('on')) tab.click(); noClick(); });
const film = installFilm(document.getElementById('view'), () => {
  const g = route.name === 'end' ? gameById(route.params.id) : null, mod = g && modOf(g);
  return mod ? { frames: frames(mod, g), names: namesOf(g), word: roundWord(mod, g), ...rankFmt(mod, g) } : null;
});
on({ film: () => film.play() });
installChartTips();
window.addEventListener('resize', () => run(refit));
if (document.fonts) document.fonts.ready.then(() => run(refit));
applyTheme();
render();
if (store.recovered) setTimeout(() => toast('Données illisibles mises de côté : Ardoise repart d’une page blanche', 6000), 900);
// formats de date prêts avant le premier passage à l'historique
(window.requestIdleCallback || (f => setTimeout(f, 1200)))(() => { try { warmDates(); } catch (e) { /* un plus */ } });
const splash = document.getElementById('splash');
const justUpdated = (() => { try { const v = sessionStorage.getItem('ardoise.updated'); sessionStorage.removeItem('ardoise.updated'); return !!v; } catch (e) { return false; } })();
if (justUpdated) { splash.remove(); setTimeout(() => toast('Ardoise est à jour'), 300); }
else {
  // l'ouverture ne se joue qu'au premier lancement de la session ; sinon, l'ardoise s'efface tout de suite
  let seen = false;
  try { seen = !!sessionStorage.getItem('ardoise.seen'); sessionStorage.setItem('ardoise.seen', '1'); } catch (e) { /* rien */ }
  if (seen || !opening(splash, () => dealFan({ full: true, delay: 160 }))) { splash.classList.add('out'); setTimeout(() => splash.remove(), 400); dealFan({ full: true }); }
}

/* ═══════════════ Mise à jour automatique (comme Zeste et ASCEN) ═══════════════
   Le service worker sert l'app depuis la copie locale et télécharge la dernière version en
   arrière-plan. Au lancement, si une nouvelle version arrive avant le premier toucher, l'app
   se recharge d'elle-même ; ensuite, un message propose « Recharger » (et la nouvelle version
   s'appliquera de toute façon au prochain lancement). Pas de service worker sur claude.ai ni
   en fichier local. */
const SW_OK = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')
  && !/claude\.ai|claudeusercontent/.test(location.hostname);
const bootAt = Date.now();
let touched = false, updTimer = null, updShown = false, lastCheck = Date.now();
document.addEventListener('pointerdown', () => { touched = true; }, { capture: true, once: true });
function onUpdateReady() {
  clearTimeout(updTimer);
  // on laisse les autres fichiers finir d'arriver avant d'appliquer
  updTimer = setTimeout(() => {
    if (!touched && !justUpdated && Date.now() - bootAt < 8000) {
      try { sessionStorage.setItem('ardoise.updated', '1'); } catch (e) { /* rien */ }
      location.reload();
      return;
    }
    if (updShown) return;
    updShown = true;
    toast('Nouvelle version d’Ardoise prête', { ms: 9000, action: { label: 'Recharger', fn: () => { try { sessionStorage.setItem('ardoise.updated', '1'); } catch (e) { /* rien */ } location.reload(); } } });
  }, 900);
}
if (SW_OK) {
  try {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'ardoise-updated') onUpdateReady(); });
    // l'app installée reste souvent ouverte longtemps : on revérifie au retour au premier plan (au plus toutes les 30 min)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 30 * 60e3 || !navigator.onLine) return;
      lastCheck = Date.now();
      navigator.serviceWorker.ready.then(r => { if (r.active) r.active.postMessage({ type: 'ardoise-check' }); r.update().catch(() => {}); }).catch(() => {});
    });
  } catch (e) { /* le service worker est un plus, jamais un prérequis */ }
}
