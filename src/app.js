/* Ardoise — coquille de l'application : navigation, écrans communs, modification des manches.
   Chaque jeu (src/games/<jeu>/) fournit sa logique de points et son écran de saisie. */
import { createStore, playerByName, normName, uid } from './core/store.js';
import { played, totals, ranking, winners, playerStats, recentPlayers, winnerMode } from './core/scoring.js';
import { GAMES, getGame } from './games/registry.js';
import { lineChart, barChart, placeChart, installChartTips } from './core/charts.js';
import {
  on, installDispatcher, esc, sign, num, plural, icon, LOGO, avatar, toggle, segmented,
  toast, openSheet, closeSheet, shake, buzz, shortDate
} from './core/ui.js';

const VERSION = '1.9';
const store = createStore(localStorage);
let db = store.load();
let route = { name: 'home', params: {} };
let setup = null;      // brouillon de nouvelle partie
let draft = null;      // brouillon de modification de manche
const lastOrder = {};  // ordre du classement affiché, pour animer les changements de place

const save = () => { if (!store.save(db)) toast('Enregistrement impossible : stockage plein ?'); };
const gameById = id => db.games.find(g => g.id === id);
const playerById = id => db.players.find(p => p.id === id);
const nameOf = id => (playerById(id) || { name: '?' }).name;
const playerNamesOf = game => game.playerIds.map(nameOf);
// Concurrents classés : les joueurs, ou les équipes dans les jeux en équipes (Jass)
const namesOf = game => { const m = modOf(game), p = playerNamesOf(game); return m && m.sides ? m.sides(game, p) : p; };
const teamGame = game => { const m = modOf(game); return !!(m && m.sides && m.sides(game, playerNamesOf(game)).length !== game.playerIds.length); };
// Nombre de joueurs autorisé (il peut dépendre de la variante choisie, ex. Jass)
const rangeOf = (mod, options) => (typeof mod.players === 'function' ? mod.players(options || {}) : mod.players);
const unitOf = (mod, n) => (mod.unit ? mod.unit(n) : (Math.abs(n) > 1 ? 'points' : 'point'));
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
function progressOf(game) {
  const p = modOf(game).progress(game, gameTotals(game));
  return { ...p, ratio: 'ratio' in p ? p.ratio : played(game) / p.total };
}

/* ═══════════════ Navigation et rendu ═══════════════ */
// Profondeur de navigation : on glisse vers la gauche en avançant, vers la droite en revenant
const DEPTH = { home: 0, players: 0, history: 1, newgame: 1, newgamePick: 1, game: 1, end: 1, round: 2 };
function go(name, params = {}) {
  closeSheet(true);
  const from = DEPTH[route.name] ?? 0, to = DEPTH[name] ?? 0;
  route = { name, params };
  render({ enter: to > from ? 'fwd' : to < from ? 'back' : 'fade' });
  window.scrollTo(0, 0);
}
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Compteur animé (totaux du classement) : de from à to, en ralentissant à l'arrivée. */
function countUp(el, from, to, ms = 700) {
  if (reducedMotion() || from === to) { el.textContent = num(to); return; }
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    const v = from + (to - from) * e;
    el.textContent = num(Number.isInteger(from) && Number.isInteger(to) ? Math.round(v) : Math.round(v * 10) / 10);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let pendingTick = null;
document.addEventListener('click', e => {
  const b = e.target.closest('.step-b');
  pendingTick = b ? { act: b.dataset.act, i: b.dataset.i, k: b.dataset.k } : null;
  if (b) buzz();
}, true);
function applyTick() {
  if (!pendingTick) return;
  const { act, i, k } = pendingTick;
  let sel = `.step-b[data-act="${act}"]`;
  if (i !== undefined) sel += `[data-i="${i}"]`;
  if (k !== undefined) sel += `[data-k="${k}"]`;
  const b = document.querySelector(sel);
  const v = b && b.closest('.step').querySelector('.step-v');
  if (v) { v.classList.remove('tick'); void v.offsetWidth; v.classList.add('tick'); }
  pendingTick = null;
}

function render(opts = {}) {
  const screen = SCREENS[route.name] || SCREENS.home;
  const s = screen(route.params, opts);
  if (!s) return;
  const tb = document.getElementById('topbar');
  tb.classList.toggle('large', !!s.large);
  tb.innerHTML = s.large
    ? `${LOGO}<div class="tb-txt"><h1 class="tb-title">${s.title}</h1></div>${s.right || ''}`
    : `${s.back ? `<button class="icon-btn" data-act="go" data-to="${s.back.to}" ${s.back.id ? `data-id="${s.back.id}"` : ''} aria-label="${s.back.label || 'Retour'}">${icon('back')}</button>` : ''}
       <div class="tb-txt">${s.sub ? `<span class="tb-sub">${s.sub}</span>` : ''}<h1 class="tb-title">${s.title}</h1></div>${s.right || ''}`;
  const view = document.getElementById('view');
  view.innerHTML = s.body;
  view.classList.remove('enter', 'fwd', 'back', 'fade');
  if (opts.enter) { void view.offsetWidth; view.classList.add('enter', opts.enter === true ? 'fade' : opts.enter); }
  document.getElementById('bar').innerHTML = s.bar || '';
  const tabs = document.getElementById('tabs');
  tabs.hidden = !s.tab;
  if (s.tab) ['home', 'players'].forEach(t => document.getElementById('tab-' + t).classList.toggle('on', t === s.tab));
  document.title = s.large ? 'Ardoise' : `${s.title.replace(/<[^>]+>/g, '')} · Ardoise`;
  applyTick();
  if (s.after) requestAnimationFrame(s.after);
}

window.addEventListener('scroll', () => {
  document.getElementById('topbar').classList.toggle('scrolled', window.scrollY > 4);
}, { passive: true });

/* ═══════════════ Morceaux d'interface communs ═══════════════ */
// Vert / rouge seulement quand des points en plus sont une bonne nouvelle (Skull King) ;
// au Skyjo, où le plus petit score gagne, les points restent neutres.
const plainScore = (mod, game) => isDrink(mod) || winnerMode(mod, game) === 'lowest';
const tone = (mod, game, v) => (plainScore(mod, game) ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const roundsLabel = (mod, n, g) => (mod.roundsLabel ? mod.roundsLabel(n, g) : plural(n, 'manche', 'manches'));
function rankCard(game, animate) {
  const mod = modOf(game), names = namesOf(game), rows = ranking(mod, game), n = played(game);
  const html = `<section class="section"><div class="section-h"><h2 class="label">${isDrink(mod) ? 'Gorgées' : 'Classement'}</h2><span class="label">Total</span></div>
    <div class="card rank">${rows.map((r, k) => `
    <div class="rank-row ${r.rank === 1 ? 'first' : ''}" data-pi="${r.i}">
      <span class="rank-pos">${r.rank === 1 && n && !isDrink(mod) ? icon('crown', 20, 'role="img" aria-label="En tête"') : r.rank}</span>
      ${avatar(names[r.i], r.rank === 1 && n ? 'lead' : '')}
      <span class="rank-n">${esc(names[r.i])}</span>
      ${n ? `<span class="rank-d ${tone(mod, game, r.delta)}">${isDrink(mod) ? (r.delta ? `+${num(r.delta)}` : '') : sign(r.delta)}</span>` : ''}
      <span class="rank-total">${num(animate ? r.total - r.delta : r.total)}</span>
    </div>`).join('')}</div></section>`;
  const order = rows.map(r => r.i);
  const before = animate && n > 0 ? ranking(mod, { ...game, status: 'playing', cur: n - 1 }) : null;
  const prev = before ? before.map(r => r.i) : lastOrder[game.id];
  lastOrder[game.id] = order;
  const after = () => {
    if (!animate || !prev) return;
    document.querySelectorAll('.rank-row').forEach((el, k) => {
      const i = +el.dataset.pi, from = prev.indexOf(i), to = order.indexOf(i);
      el.classList.add('flash');
      const tot = el.querySelector('.rank-total'), d = el.querySelector('.rank-d'), row = rows.find(r => r.i === i);
      if (tot && row) countUp(tot, row.total - row.delta, row.total);
      if (d) { d.style.animationDelay = `${120 + k * 70}ms`; d.classList.add('pop'); }
      if (from >= 0 && from !== to) {
        el.style.transform = `translateY(${(from - to) * el.offsetHeight}px)`;
        el.style.transition = 'none';
        requestAnimationFrame(() => requestAnimationFrame(() => {
          el.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; el.style.transform = '';
        }));
      }
    });
  };
  return { html, after };
}

function scoreSheet(game) {
  const mod = modOf(game), names = namesOf(game), n = played(game);
  if (!n) return '';
  const pts = Array.from({ length: n }, (_, r) => mod.roundPoints(game, r));
  let h = '<table class="tbl"><thead><tr><th class="nm" scope="col"><span class="sr">Joueur</span></th>';
  for (let r = 0; r < n; r++) {
    const hd = mod.roundHead(game, r);
    h += `<th scope="col"><button class="th-btn" data-act="edit" data-r="${r}" aria-label="Modifier la manche ${r + 1}">${hd.label}<small>${hd.sub}</small></button></th>`;
  }
  h += '</tr></thead><tbody>';
  names.forEach((nm, i) => {
    h += `<tr><td class="nm">${esc(nm)}</td>${pts.map(p => `<td class="${tone(mod, game, p[i])}">${isDrink(mod) && !p[i] ? '<span class="zero">·</span>' : plainScore(mod, game) ? p[i] : sign(p[i])}</td>`).join('')}</tr>`;
  });
  return `<section class="section"><div class="section-h"><h2 class="label">Feuille de score</h2></div>
    <div class="card pad"><div class="sheet-wrap">${h}</tbody></table></div>
    <p class="hint" style="margin-top:8px">Touchez une manche pour la modifier.</p></div></section>`;
}

function gameRow(g) {
  const mod = modOf(g); if (!mod) return '';
  const names = namesOf(g), n = played(g);
  let title, val = '';
  if (isFree(mod)) {
    return `<li><button class="row" data-act="open" data-id="${g.id}">
    <div class="row-txt"><span class="row-t">${esc(titleOf(g))} · ${g.status === 'done' ? 'terminée' : 'En cours'}</span>
    <span class="row-s">${shortDate(g.startedAt)} · ${plural(names.length, 'joueur', 'joueurs')} · ${mod.progress(g).label}</span></div>
    ${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
  }
  if (g.status === 'done' && isDrink(mod)) {
    const w = winners(mod, g), t = gameTotals(g);
    title = `${w.map(i => esc(names[i])).join(' et ')} ${w.length > 1 ? 'ont' : 'a'} le plus bu`;
    val = `<span class="row-v">${num(t[w[0]])}</span>`;
  } else if (g.status === 'done') {
    const w = winners(mod, g), t = gameTotals(g);
    title = `${w.map(i => esc(names[i])).join(' et ')} ${w.length > 1 ? 'à égalité' : teamGame(g) ? 'gagnent' : 'gagne'}`;
    val = `<span class="row-v">${num(t[w[0]])}</span>`;
  } else title = 'En cours';
  return `<li><button class="row" data-act="open" data-id="${g.id}">
    <div class="row-txt"><span class="row-t">${esc(titleOf(g))} · ${title}</span>
    <span class="row-s">${shortDate(g.startedAt)} · ${plural(names.length, 'joueur', 'joueurs')} · ${roundsLabel(mod, n, g)}</span></div>
    ${val}${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
}

/* ═══════════════ Écrans ═══════════════ */
const SCREENS = {
  home() {
    // Partie à reprendre : la dernière ouverte, sinon la plus récente encore en cours
    const cur = db.current && gameById(db.current);
    const playing = cur && cur.status === 'playing' ? cur
      : db.games.filter(g => g.status === 'playing').sort((a, b) => b.startedAt - a.startedAt)[0] || null;
    let body = '';
    if (playing) {
      const mod = modOf(playing), rows = ranking(mod, playing), names = namesOf(playing), p = progressOf(playing);
      const lead = isFree(mod) ? '' : !played(playing) ? 'Aucune manche jouée' : isDrink(mod) ? `${esc(names[rows[0].i])} a le plus bu` : `${esc(names[rows[0].i])} mène`;
      body += `<button class="resume" data-act="go" data-to="game" data-id="${playing.id}">
        <span class="resume-k">Partie en cours</span>
        <span class="resume-main"><span><span class="resume-t">${esc(titleOf(playing))}</span><br><span class="resume-s">${p.label} · ${esc(playerNamesOf(playing).join(', '))}</span></span>
          <span><span class="resume-s">${lead}</span><br><span class="resume-v">${played(playing) && !isFree(mod) ? num(rows[0].total) : ''}</span></span></span>
        ${p.ratio === null ? '' : `<span class="track"><i style="width:${p.ratio * 100}%"></i></span>`}
        <span class="resume-go">Reprendre ${icon('next', 20)}</span>
      </button>`;
    }
    body += `<button class="btn ${playing ? 'btn-secondary' : 'btn-primary'}" data-act="newGame">${icon('plus', 22)} Nouvelle partie</button>`;
    const others = db.games.filter(g => g !== playing).sort((a, b) => b.startedAt - a.startedAt);
    if (others.length) {
      body += `<section class="section"><div class="section-h"><h2 class="label">Dernières parties</h2>
        ${others.length > 3 ? '<button class="link" data-act="go" data-to="history">Tout voir</button>' : ''}</div>
        <ul class="card list">${others.slice(0, 3).map(gameRow).join('')}</ul></section>`;
    } else if (!playing) {
      body += `<div class="empty">${LOGO}<p>Aucune partie pour l’instant.<br>Lancez la première !</p></div>`;
    }
    return { large: true, title: 'Ardoise', right: `<button class="icon-btn" data-act="settings" aria-label="Réglages">${icon('settings')}</button>`, body, tab: 'home' };
  },

  newgame() {
    if (!setup) return SCREENS.home();
    if (!setup.gameId) {
      const li = e => `<li><button class="row" data-act="pickGame" data-g="${e.id}" ${e.t ? `data-t="${esc(e.t)}"` : ''}>
          ${e.ic ? `<span class="row-ic">${icon(e.ic, 20)}</span>` : ''}<div class="row-txt"><span class="row-t">${esc(e.name)}</span><span class="row-s">${esc(e.tagline)}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
      const { soft, drink, other } = pickerEntries();
      return { title: 'Nouvelle partie', sub: 'Choisir un jeu', back: { to: 'home' },
        body: `<ul class="card list">${soft.map(li).join('')}${other ? li(other) : ''}</ul>
          ${drink.length ? `<div class="divider" role="separator" aria-label="Jeux à boire"><span>Jeux à boire · 18+</span></div>
          <ul class="card list">${drink.map(li).join('')}</ul>
          <p class="hint center">L’abus d’alcool est dangereux pour la santé. Buvez avec modération, et de l’eau entre deux tournées.</p>` : ''}` };
    }
    const mod = getGame(setup.gameId), n = setup.playerIds.length, range = rangeOf(mod, setup.options);
    const sel = setup.playerIds.map((id, k) => `<li class="prow"><div class="prow-main">${avatar(nameOf(id))}
      <div class="prow-txt"><span class="prow-n">${esc(nameOf(id))}</span>${mod.seatLabel && mod.seatLabel(k, setup.options) ? `<span class="prow-s">${mod.seatLabel(k, setup.options)}</span>` : ''}</div>
      ${k > 0 && mod.seatLabel ? `<button class="icon-btn plain" data-act="setupUp" data-k="${k}" aria-label="Faire monter ${esc(nameOf(id))}"><svg class="ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>` : ''}
      <button class="icon-btn plain" data-act="setupRemove" data-k="${k}" aria-label="Retirer ${esc(nameOf(id))}">${icon('close', 20)}</button></div></li>`).join('');
    const sugg = recentPlayers(db).filter(p => !setup.playerIds.includes(p.id)).slice(0, 6);
    const full = n >= range.max;
    const body = `
      <section class="section"><div class="section-h"><h2 class="label">Joueurs · ${n}</h2><span class="hint">${range.min === range.max ? `${range.max} joueurs` : `${range.min} à ${range.max}`}</span></div>
        ${n ? `<ul class="card list">${sel}</ul>` : ''}
        ${full ? '' : `<div class="add-row"><input class="field" id="np" type="text" maxlength="16" autocomplete="off" autocapitalize="words" enterkeyhint="done"
            placeholder="Nom d’un joueur" aria-label="Nom d’un joueur" data-input="setupName" data-enter="setupAdd" value="${esc(setup.typing || '')}">
          <button class="icon-btn" data-act="setupAdd" aria-label="Ajouter le joueur">${icon('plus')}</button></div>
          ${sugg.length ? `<div class="row-extra" style="padding-left:0">${sugg.map(p => `<button class="chip add" data-act="setupPick" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}`}
      </section>
      ${mod.visibleOptions(setup.options, n).filter(o => o.prominent).map(mainOption).join('')}
      <section class="section"><h2 class="label">Partie</h2>
        <ul class="card list">
          ${mod.formats.length > 1 ? `<li><button class="row" data-act="setupFormat"><div class="row-txt"><span class="row-t">${mod.formats.find(f => f.id === setup.format).name}</span>
            <span class="row-s">${mod.formatSummary(setup, Math.max(n, range.min))}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>` : ''}
          ${mod.visibleOptions(setup.options, n).some(o => !o.prominent) ? `<li><button class="row" data-act="setupOptions"><div class="row-txt"><span class="row-t">Règles et variantes</span>
            <span class="row-s">${mod.optionsSummary(setup.options, n)}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>` : ''}
        </ul></section>
      ${setup.template ? `<button class="link center" data-act="tplRemove">Retirer « ${esc(setup.template)} » de mes jeux</button>` : ''}`;
    const ok = n >= range.min && n <= range.max;
    const need = n < range.min ? (range.min === range.max ? `Il faut ${range.min} joueurs` : `Ajoutez au moins ${range.min} joueur${range.min > 1 ? 's' : ''}`) : `${range.max} joueurs au maximum`;
    return { title: esc(mod.title ? mod.title({ options: setup.options }) : mod.name), sub: 'Nouvelle partie', back: GAMES.length > 1 ? { to: 'newgamePick' } : { to: 'home' }, body,
      bar: `<button class="btn btn-primary" data-act="startGame" ${ok ? '' : 'disabled'}>${ok ? `Commencer · ${plural(n, 'joueur', 'joueurs')}` : need}</button>` };
  },

  game(p, opts) {
    const g = gameById(p.id);
    if (!g) return SCREENS.home();
    if (g.status === 'done') { route = { name: 'end', params: { id: g.id } }; return SCREENS.end(route.params, opts); }
    if (isFree(modOf(g))) { route = { name: 'round', params: { id: g.id } }; return SCREENS.round(route.params, opts); }
    const mod = modOf(g), pr = progressOf(g);
    const prevRatio = p.animate && played(g) > 0 ? progressOf({ ...g, cur: played(g) - 1 }).ratio : pr.ratio;
    const rk = rankCard(g, p.animate);
    p.animate = false;
    return {
      title: esc(titleOf(g)), sub: pr.label, back: { to: 'home', label: 'Accueil' },
      right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
      body: `${pr.ratio === null ? '' : `<div class="track" role="progressbar" aria-label="Progression de la partie" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pr.ratio * 100)}"><i id="prog" style="width:${(prevRatio ?? pr.ratio) * 100}%"></i></div>`}
        ${rk.html}${scoreSheet(g)}
        ${manualOf(mod, g) && played(g) ? `<button class="btn btn-secondary" data-act="endGame">Terminer la partie</button>` : ''}`,
      bar: `<button class="btn btn-primary" data-act="go" data-to="round" data-id="${g.id}">${mod.nextLabel(g)} ${icon('next', 20)}</button>`,
      after: () => { rk.after(); const bar = document.getElementById('prog'); if (bar && pr.ratio !== null) requestAnimationFrame(() => { bar.style.width = `${pr.ratio * 100}%`; }); }
    };
  },

  round(p) {
    const g = gameById(p.id);
    if (!g || g.status === 'done') return SCREENS.home();
    const s = modOf(g).roundScreen(api, g);
    s.back = isFree(modOf(g)) ? { to: 'home', label: 'Accueil' } : { to: 'game', id: g.id, label: isDrink(modOf(g)) ? 'Gorgées' : 'Classement' };
    return s;
  },

  end(p) {
    const g = gameById(p.id);
    if (!g) return SCREENS.home();
    const mod = modOf(g), names = namesOf(g), t = gameTotals(g), w = winners(mod, g);
    const tie = w.length > 1;
    const celebrate = p.celebrate; p.celebrate = false;
    const head = { title: 'Fin de partie', sub: `${esc(titleOf(g))} · ${shortDate(g.endedAt || g.startedAt)}`, back: { to: 'home', label: 'Accueil' },
      right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>` };
    if (isFree(mod)) {
      const s = mod.summary(g, names);
      return { ...head,
        body: `<section class="win">${icon('glass', 40)}<span class="win-k">${esc(titleOf(g))}</span>
            <h2 class="win-n">${s.title}</h2><span class="win-p">${s.sub}</span></section>
          <div class="tiles">${s.tiles.map(x => `<div class="tile"><b>${x.v}</b><span>${x.l}</span></div>`).join('')}</div>${s.body || ''}`,
        bar: `<button class="btn btn-primary" data-act="rematch">Rejouer</button>` };
    }
    if (isDrink(mod)) {
      return { ...head,
        body: `<section class="win">${celebrate ? '<div class="conf" id="conf"></div>' : ''}${icon('glass', 40)}
            <span class="win-k">${esc(titleOf(g))} · ${roundsLabel(mod, g.rounds.length, g)}</span>
            <h2 class="win-n">${w.map(i => esc(names[i])).join(' et ')}</h2>
            <span class="win-p">${tie ? 'ont' : 'a'} le plus bu · ${num(t[w[0]])} ${unitOf(mod, t[w[0]])}</span></section>
          ${rankCard(g, false).html}
          <div class="tiles">${mod.endStats(g, names).map(s => `<div class="tile"><b>${s.v}</b><span>${s.l}</span></div>`).join('')}</div>
          ${endCharts(g, p)}${scoreSheet(g)}`,
        bar: `<button class="btn btn-primary" data-act="rematch">Rejouer</button>`,
        after: celebrate ? confetti : null };
    }
    const body = `
      <section class="win">${celebrate ? '<div class="conf" id="conf"></div>' : ''}
        ${icon('crown', 40)}
        <span class="win-k">${esc(titleOf(g))} · ${roundsLabel(mod, g.rounds.length, g)}</span>
        <h2 class="win-n">${tie ? `${w.map(i => esc(names[i])).join(' et ')}` : `${esc(names[w[0]])} ${teamGame(g) ? 'gagnent' : 'gagne'}`}</h2>
        <span class="win-p">${tie ? `Égalité à ${num(t[w[0]])} ${unitOf(mod, t[w[0]])}${mod.tieHint ? ` — ${mod.tieHint}` : ''}` : `${num(t[w[0]])} ${unitOf(mod, t[w[0]])}`}</span>
      </section>
      ${rankCard(g, false).html}
      <div class="tiles">${mod.endStats(g, names).map(s => `<div class="tile"><b>${s.v}</b><span>${s.l}</span></div>`).join('')}</div>
      ${endCharts(g, p)}
      ${scoreSheet(g)}`;
    return { ...head,
      body,
      bar: `<button class="btn btn-primary" data-act="rematch">Revanche</button>`,
      after: celebrate ? confetti : null
    };
  },

  players() {
    const list = recentPlayers(db);
    const body = list.length
      ? `<ul class="card list">${list.map(p => {
          const s = playerStats(db, getGame, p.id);
          return `<li><button class="row" data-act="player" data-id="${p.id}">${avatar(p.name)}
            <div class="row-txt"><span class="row-t">${esc(p.name)}</span><span class="row-s">${s.played ? `${plural(s.played, 'partie', 'parties')} · ${plural(s.wins, 'victoire', 'victoires')}` : 'Aucune partie terminée'}</span></div>
            ${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
        }).join('')}</ul>`
      : `<div class="empty"><p>Les joueurs ajoutés à une partie apparaissent ici, avec leurs statistiques.</p></div>`;
    return { title: 'Joueurs', body, tab: 'players',
      right: `<button class="icon-btn" data-act="playerNew" aria-label="Ajouter un joueur">${icon('plus')}</button>` };
  },

  history(p) {
    const all = db.games.filter(g => modOf(g)).sort((a, b) => b.startedAt - a.startedAt);
    const f = { game: p.game || null, player: p.player && playerById(p.player) ? p.player : null };
    const list = all.filter(g => (!f.game || gameKey(g) === f.game) && (!f.player || g.playerIds.includes(f.player)));
    const pill = (act, label, on) => `<button class="pill ${on ? 'on' : ''}" data-act="${act}" aria-haspopup="dialog">${esc(label)}${icon('caret', 16)}</button>`;
    const pills = all.length > 1 ? `<div class="pills" role="group" aria-label="Filtrer l’historique">
        ${pill('hfGame', f.game ? keyLabel(f.game) : 'Tous les jeux', !!f.game)}${pill('hfPlayer', f.player ? nameOf(f.player) : 'Tout le monde', !!f.player)}</div>` : '';
    const games = list.length ? `<ul class="card list">${list.map(gameRow).join('')}</ul>` : '<div class="empty"><p>Aucune partie.</p></div>';
    const stats = f.game || f.player ? histStats(list, f) : '';
    return { title: 'Historique', sub: plural(list.length, 'partie', 'parties'), back: { to: 'home', label: 'Accueil' },
      body: pills + (stats ? `${stats}<section class="section"><h2 class="label">Parties</h2>${games}</section>` : games) };
  }
};
SCREENS.newgamePick = () => { if (setup) setup.gameId = null; route = { name: 'newgame', params: {} }; return SCREENS.newgame(); };

/* ═══════════════ Historique : filtres et statistiques ═══════════════ */
const keyLabel = k => { const g = db.games.find(x => modOf(x) && gameKey(x) === k); return g ? titleOf(g) : '?'; };
/** Feuille de choix d'un filtre (jeu ou joueur), avec le nombre de parties de chaque choix. */
function filterSheet(kind) {
  const f = route.params, isGame = kind === 'game';
  const base = db.games.filter(g => modOf(g) && (isGame ? (!f.player || g.playerIds.includes(f.player)) : (!f.game || gameKey(g) === f.game)));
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
    if (f.game && !drink) {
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

function confetti() {
  const box = document.getElementById('conf'); if (!box) return;
  const cols = ['#E3B04B', '#F3EFE6', '#C9D1D8'];
  for (let k = 0; k < 28; k++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = cols[k % cols.length];
    c.style.animationDelay = (Math.random() * .6) + 's';
    c.style.animationDuration = (1.2 + Math.random() * .8) + 's';
    box.appendChild(c);
  }
}

/* ═══════════════ Graphiques ═══════════════ */
const roundWord = mod => { const w = roundsLabel(mod, 1).replace(/^1 /, ''); return w[0].toUpperCase() + w.slice(1); };
function endCharts(g, p) {
  const mod = modOf(g), names = namesOf(g), n = played(g);
  if (n < 1) return '';
  const focus = p.focus ?? winners(mod, g)[0] ?? 0;
  const animate = !p.chartsShown; p.chartsShown = true;
  const cum = Array.from({ length: n + 1 }, (_, r) => totals(mod, g, r));   // un calcul par manche
  const series = names.map((name, i) => ({ name, values: cum.map(t => t[i]) }));
  const per = Array.from({ length: n }, (_, r) => mod.roundPoints(g, r)[focus]);
  const rl = r => `${roundWord(mod)} ${r}`;
  return `<section class="section"><div class="section-h"><h2 class="label">${isDrink(mod) ? 'Gorgées au fil de la partie' : 'Évolution du score'}</h2></div>
      <div class="card pad">${lineChart({ id: 'ch-total', series, focus, animate, label: 'Score cumulé', roundLabel: rl })}</div></section>
    ${n > 1 && mod.roundChart !== false ? `<section class="section"><div class="section-h"><h2 class="label">${roundWord(mod)}s de ${esc(names[focus])}</h2></div>
      <div class="card pad">${barChart({ id: 'ch-rounds', values: per, polarity: !plainScore(mod, g), animate, roundLabel: rl })}</div></section>` : ''}`;
}
function playerPlaces(id) {
  return db.games.filter(g => g.status === 'done' && g.playerIds.includes(id) && modOf(g) && !isDrink(modOf(g)) && !isFree(modOf(g)))
    .sort((a, b) => (a.endedAt || a.startedAt) - (b.endedAt || b.startedAt)).slice(-10)
    .map(g => {
      const mod = modOf(g), i = g.playerIds.indexOf(id), side = mod.sideOf ? mod.sideOf(g, i) : i;
      const rows = ranking(mod, g), row = rows.find(r => r.i === side);
      return { place: row ? row.rank : rows.length, of: rows.length, label: `${titleOf(g)} · ${shortDate(g.endedAt || g.startedAt)}` };
    });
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
  const { body, status } = mod.editorBody(api, g, draft);
  openSheet({
    title: `Modifier la manche ${draft.r + 1}`,
    sub: [mod.roundHead(g, draft.r).long, 'les totaux seront recalculés'].filter(Boolean).join(' · '),
    body,
    foot: `<div class="tally ${status.ok ? 'ok' : 'ko'}" id="ed-tally" role="status">${status.html}</div>
      <div class="btn-row"><button class="btn btn-secondary" data-act="sheetClose">Annuler</button>
      <button class="btn btn-primary" data-act="edSave">Enregistrer</button></div>`,
    onClose: () => { draft = null; }
  });
  applyTick();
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
function settingsSheet() {
  openSheet({
    title: 'Réglages',
    body: `<section class="section"><h3 class="label">Apparence</h3>
        ${segmented([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], db.prefs.theme, 'theme', 'Thème')}</section>
      <section class="section"><h3 class="label">Règles des jeux</h3>
        <ul class="card list">${GAMES.filter(m => !isDrink(m)).map(ruleRow).join('')}</ul>
        <div class="divider" role="separator"><span>Jeux à boire</span></div>
        <ul class="card list">${GAMES.filter(isDrink).map(ruleRow).join('')}</ul></section>
      <section class="section"><h3 class="label">Données</h3>
        <ul class="card list">
          <li><button class="row" data-act="go" data-to="history"><div class="row-txt"><span class="row-t">Historique des parties</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>
          <li><button class="row" data-act="export"><div class="row-txt"><span class="row-t">Exporter une sauvegarde</span><span class="row-s">Fichier à conserver en lieu sûr</span></div>${icon('share', 20, 'class="ic chev"')}</button></li>
        </ul>
        <button class="btn btn-danger" data-act="wipe">Effacer toutes les données</button></section>
      <p class="hint center">Ardoise ${VERSION} · données enregistrées sur cet appareil uniquement</p>`
  });
}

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
        ${played(g) && !isFree(modOf(g)) ? `<li><button class="row" data-act="editList">${icon('edit')}<div class="row-txt"><span class="row-t">Modifier une manche</span></div></button></li>` : ''}
      </ul>
      <button class="btn btn-danger" data-act="deleteGame">${done ? 'Supprimer cette partie' : 'Abandonner la partie'}</button>`
  });
}

function editListSheet() {
  const g = gameById(route.params.id), mod = modOf(g), names = namesOf(g);
  const rows = Array.from({ length: played(g) }, (_, r) => r).reverse().map(r => {
    const pts = mod.roundPoints(g, r);
    return `<li><button class="row" data-act="edit" data-r="${r}"><div class="row-txt"><span class="row-t">Manche ${r + 1}</span>
      <span class="row-s">${names.map((n, i) => `${esc(n)} ${sign(pts[i])}`).join(' · ')}</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li>`;
  }).join('');
  openSheet({ title: 'Modifier une manche', body: `<ul class="card list">${rows}</ul>` });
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
    ? `<section class="section"><h3 class="label">${d.label}</h3>${segmented(d.choices, o[d.key], 'setOpt', d.label, { k: d.key })}<p class="hint">${d.desc(o)}</p></section>`
    : `<div class="opt-row"><div class="row-txt"><span class="row-t">${d.label}</span><span class="row-s" style="white-space:normal">${d.desc(o)}</span></div>${toggle(!!o[d.key], 'setOpt', { k: d.key }, d.label)}</div>`);
  const first = rows.findIndex(r => r.startsWith('<div'));
  const choices = rows.filter(r => r.startsWith('<section')).join('');
  const toggles = rows.filter(r => r.startsWith('<div'));
  openSheet({
    title: 'Règles et variantes',
    sub: mod.optionsSub || 'Tout est désactivé par défaut : règles de base',
    body: choices + (first >= 0 ? `<section class="section"><h3 class="label">Variantes</h3><div class="card list" style="padding:0 16px">${toggles.join('')}</div></section>` : ''),
    foot: '<button class="btn btn-primary" data-act="sheetClose">OK</button>',
    onClose: () => render()
  });
}

function playerSheet(id) {
  const p = playerById(id); if (!p) return;
  const s = playerStats(db, getGame, id);
  const inGames = db.games.some(g => g.playerIds.includes(id));
  const byGame = Object.entries(s.byGame).sort(([, x], [, y]) => y.played - x.played);
  openSheet({
    title: esc(p.name),
    body: `<div class="tiles"><div class="tile"><b>${s.played}</b><span>parties terminées</span></div>
        <div class="tile"><b>${s.wins}</b><span>victoires</span></div><div class="tile"><b>${s.winRate} %</b><span>taux de victoire</span></div></div>
      ${s.drinkGames ? `<p class="hint">Jeux à boire : ${plural(s.sips, 'gorgée', 'gorgées')} sur ${plural(s.drinkGames, 'partie', 'parties')}.</p>` : ''}
      ${s.played > 1 ? `<section class="section"><h3 class="label">Places sur les dernières parties</h3>
        <div class="card pad">${placeChart({ id: 'ch-places', points: playerPlaces(id), animate: true })}</div></section>` : ''}
      ${byGame.length ? `<section class="section"><h3 class="label">Par jeu</h3><div class="card pad bars">${byGame.map(([gid, v]) =>
        `<div class="bar-row"><span class="bar-l">${esc(v.label || (getGame(gid) || { name: gid }).name)}</span><span class="track"><i style="width:${v.wins / v.played * 100}%"></i></span><span class="num">${v.wins}/${v.played}</span></div>`).join('')}
        </div><p class="hint">Victoires / parties</p></section>` : ''}
      ${inGames ? `<ul class="card list"><li><button class="row" data-act="histOf" data-id="${id}">${icon('history')}<div class="row-txt"><span class="row-t">Voir ses parties</span><span class="row-s">Historique et statistiques</span></div>${icon('chevron', 18, 'class="ic chev"')}</button></li></ul>` : ''}
      <section class="section"><h3 class="label">Nom</h3><div class="add-row">
        <input class="field" id="pname" type="text" maxlength="16" value="${esc(p.name)}" aria-label="Nom du joueur" data-enter="playerRename" data-id="${id}">
        <button class="icon-btn" data-act="playerRename" data-id="${id}" aria-label="Enregistrer le nom">${icon('check')}</button></div></section>
      ${inGames ? '' : `<button class="btn btn-danger" data-act="playerDelete" data-id="${id}">Supprimer ce joueur</button>`}`
  });
}

function shareText(g) {
  const mod = modOf(g), names = namesOf(g), rows = ranking(mod, g);
  return `${titleOf(g)} — ${progressOf(g).label}\n\n` + rows.map(r => `${r.rank}. ${names[r.i]} — ${r.total} pts`).join('\n') + '\n\nAvec Ardoise';
}

/* ═══════════════ API offerte aux modules de jeu ═══════════════ */
const api = {
  game: () => gameById(route.params.id),
  names: playerNamesOf,
  sideNames: namesOf,
  totals: (g, upto) => gameTotals(g, upto),
  save,
  render: anim => render({ enter: !!anim }),
  toast,
  shake: id => shake(document.getElementById(id)),
  sheet: o => { openSheet(o); applyTick(); },
  closeSheet: () => closeSheet(true),
  draft: () => draft,
  editorRefresh: renderEditor,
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
  if (o.type === 'text') return `<section class="section">${lbl}
    <input class="field" id="opt-${o.key}" type="text" maxlength="${o.max || 20}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done"
      placeholder="${esc(o.placeholder || '')}" value="${esc(v || '')}" data-input="setOptText" data-k="${o.key}" data-enter="blurField"></section>`;
  if (o.type === 'number') return `<section class="section">${lbl}
    <div class="num-pick"><input class="field num" id="opt-${o.key}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done"
      value="${esc(v ?? '')}" data-input="setOptNum" data-k="${o.key}" data-enter="blurField">
      ${(o.presets || []).map(p => `<button class="chip ${+v === p ? 'on' : ''}" data-act="setOptPreset" data-k="${o.key}" data-v="${p}" aria-pressed="${+v === p}">${num(p)}</button>`).join('')}</div></section>`;
  if (o.type === 'multi') {
    const sel = Array.isArray(v) ? v : [];
    // choix regroupés (c.group) : un intertitre discret à chaque nouveau groupe
    const head = (c, k) => (c.group && c.group !== (o.choices[k - 1] || {}).group ? `<p class="packs-g">${esc(c.group)}</p>` : '');
    return `<section class="section"><h2 class="label">${o.label}</h2>
      <div class="packs" role="group" aria-label="${esc(o.label)}">${o.choices.map((c, k) => {
        const on = sel.includes(c.id);
        return `${head(c, k)}<button class="pack ${on ? 'on' : ''} ${c.hot ? 'hot' : ''}" role="checkbox" aria-checked="${on}" data-act="setOptMulti" data-k="${o.key}" data-v="${c.id}">
          ${icon(c.icon || 'cards', 22)}<span class="pack-t"><b>${c.name}</b><span class="pack-d">${c.desc}</span></span><span class="pack-ok">${icon('check', 16)}</span></button>`;
      }).join('')}</div>${o.desc ? `<p class="hint">${o.desc(setup.options)}</p>` : ''}</section>`;
  }
  return `<section class="section"><h2 class="label">${o.label}</h2>
    ${segmented(o.choices, v, 'setOptMain', o.label, { k: o.key })}${o.desc && o.desc(setup.options) ? `<p class="hint">${o.desc(setup.options)}</p>` : ''}</section>`;
}
/** Jeux proposés dans « Nouvelle partie » : les plus récents d'abord, les jeux enregistrés parmi eux. */
function pickerEntries() {
  const last = {};
  db.games.forEach(g => { const k = gameKey(g); last[k] = Math.max(last[k] || 0, g.startedAt || 0); });
  const libre = getGame('libre');
  const mods = GAMES.filter(m => m !== libre).map(m => ({ id: m.id, name: m.name, tagline: m.tagline, drink: isDrink(m), at: last[m.id] || 0 }));
  const mine = libre ? (db.prefs.customGames || []).map(t => ({ id: 'libre', t: t.name, name: t.name, tagline: libre.describe(t.options),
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
function startSetup(gameId) {
  const last = db.games.slice().sort((a, b) => b.startedAt - a.startedAt)[0];
  const gid = gameId || (GAMES.length === 1 ? GAMES[0].id : null);
  setup = { gameId: gid, playerIds: last ? last.playerIds.filter(playerById) : [], typing: '' };
  if (gid) initSetupGame(gid, last);
}
function initSetupGame(gid, last) {
  const mod = getGame(gid);
  const same = last && last.gameId === gid;
  setup.gameId = gid;
  setup.format = same ? last.format : mod.defaultFormat;
  setup.options = same ? { ...mod.defaultOptions(), ...last.options } : mod.defaultOptions();
  // jeu de cartes possédé (36 ou 54) : on reprend le dernier choix, quel que soit le jeu
  if (db.prefs.deck && mod.options.some(o => o.key === 'deck')) setup.options.deck = db.prefs.deck;
}
function addSetupPlayer(id) {
  const mod = getGame(setup.gameId);
  if (setup.playerIds.includes(id)) { toast('Déjà dans la partie'); return false; }
  const max = rangeOf(mod, setup.options).max;
  if (setup.playerIds.length >= max) { toast(`${max} joueurs au maximum`); return false; }
  setup.playerIds.push(id);
  return true;
}

on({
  go: d => go(d.to, d.id ? { id: d.id } : {}),
  open: d => { const g = gameById(d.id); if (!g) return; if (g.status === 'playing') db.current = g.id, save(); go(g.status === 'done' ? 'end' : 'game', { id: g.id }); },
  newGame: () => { startSetup(); go('newgame'); },
  pickGame: d => {
    setup.template = null;
    if (isDrink(getGame(d.g)) && !db.prefs.adult) {
      openSheet({ title: 'Jeux à boire',
        body: `<p class="rule-p">Ces jeux sont réservés aux personnes majeures.</p>
          <p class="rule-p">L’abus d’alcool est dangereux pour la santé. Personne n’est obligé de boire : de l’eau ou un soft comptent aussi. Et on ne prend pas le volant.</p>`,
        foot: `<div class="btn-row"><button class="btn btn-secondary" data-act="sheetClose">Annuler</button>
          <button class="btn btn-primary" data-act="adultOk" data-g="${d.g}">J’ai 18 ans ou plus</button></div>` });
      return;
    }
    initSetupGame(d.g, db.games.slice().sort((a, b) => b.startedAt - a.startedAt)[0]);
    if (d.g === 'libre') applyTemplate(d.t);
    render({ enter: true });
  },
  adultOk: d => { db.prefs.adult = true; save(); closeSheet(true); initSetupGame(d.g, db.games.slice().sort((a, b) => b.startedAt - a.startedAt)[0]); render({ enter: true }); },
  setupName: v => { setup.typing = v; },
  setupAdd: () => {
    const name = normName(setup.typing || (document.getElementById('np') || {}).value);
    if (!name) { document.getElementById('np')?.focus(); return; }
    const p = playerByName(db, name);
    if (addSetupPlayer(p.id)) { setup.typing = ''; save(); render(); document.getElementById('np')?.focus(); }
  },
  setupPick: d => { if (addSetupPlayer(d.id)) render(); },
  setupRemove: d => { setup.playerIds.splice(+d.k, 1); render(); },
  setupUp: d => { const k = +d.k, a = setup.playerIds; [a[k - 1], a[k]] = [a[k], a[k - 1]]; render(); },
  setupFormat: formatSheet,
  setFormat: d => { setup.format = d.v; closeSheet(true); render(); },
  setupOptions: optionsSheet,
  setOptMain: d => { setup.options[d.k] = d.v; render(); },
  setOptText: (v, el) => {
    setup.options[el.dataset.k] = v;
    const mod = getGame(setup.gameId), t = document.querySelector('.tb-title');   // titre en direct (« Autre jeu » → « Mölkky »)
    if (mod.title && t) t.textContent = mod.title({ options: { ...setup.options, name: String(v).trim() } });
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
  blurField: (v, el) => el.blur(),
  tplRemove: () => {
    const name = setup.template; if (!name) return;
    db.prefs.customGames = (db.prefs.customGames || []).filter(t => t.name.toLowerCase() !== name.toLowerCase());
    save(); toast(`« ${name} » retiré de vos jeux`);
    setup.gameId = null; setup.template = null; render({ enter: 'back' });
  },
  endGame: () => {
    const g = gameById(route.params.id);
    if (!g || !confirm(isFree(modOf(g)) ? 'Terminer la partie maintenant ?' : 'Terminer la partie maintenant ? Le classement actuel devient le résultat final.')) return;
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
    if (setup.options.deck) db.prefs.deck = setup.options.deck;
    const g = { id: uid('g'), gameId: mod.id, status: 'playing', startedAt: Date.now(), endedAt: null,
      playerIds: setup.playerIds.slice(), format: setup.format, options: { ...setup.options }, dealer: 0 };
    mod.setup(g);
    if (mod.id === 'libre' && g.options.name) saveTemplate(g.options);
    db.games.push(g); db.current = g.id; setup = null; save();
    go('round', { id: g.id });
  },
  rematch: () => {
    const old = gameById(route.params.id), mod = modOf(old);
    const g = { id: uid('g'), gameId: old.gameId, status: 'playing', startedAt: Date.now(), endedAt: null,
      playerIds: old.playerIds.slice(), format: old.format, options: { ...old.options }, dealer: (old.dealer + 1) % old.playerIds.length };
    mod.setup(g);
    db.games.push(g); db.current = g.id; save();
    toast(isDrink(mod) || isFree(mod) ? 'C’est reparti !' : 'Revanche !');
    go('round', { id: g.id });
  },
  edit: d => openEditor(route.params.id, +d.r),
  editList: editListSheet,
  edSave: () => {
    const g = gameById(draft.gameId), v = modOf(g).validateRound(g, draft.round, draft.r);
    if (!v.ok) { toast(v.msg); shake(document.getElementById('ed-tally')); return; }
    const r = draft.r, mod = modOf(g);
    g.rounds[r] = draft.round; draft = null;
    closeSheet(true); buzz(16);
    // Une modification peut changer la fin de partie (Skyjo : passer ou non la barre des 100 points)
    const over = mod.isOver(g);
    if (g.status === 'playing' && over && mod.prepareRound) {
      g.rounds.length = g.cur; g.status = 'done'; g.endedAt = Date.now();
      if (db.current === g.id) db.current = null;
      save(); toast(`Manche ${r + 1} modifiée · la partie est terminée`);
      go('end', { id: g.id });
      return;
    }
    // une partie arrêtée à la main (« Terminer la partie ») reste terminée
    const manual = manualOf(mod, g);
    if (g.status === 'done' && !over && mod.prepareRound && !manual) {
      g.status = 'playing'; g.endedAt = null; g.cur = g.rounds.length; mod.prepareRound(g); db.current = g.id;
      save(); toast(`Manche ${r + 1} modifiée · la partie reprend`);
      go('game', { id: g.id });
      return;
    }
    save();
    toast(`Manche ${r + 1} modifiée · totaux recalculés`);
    render();
  },
  menu: menuSheet,
  hfGame: () => filterSheet('game'),
  hfPlayer: () => filterSheet('player'),
  hfSet: d => { route.params[d.kind] = d.v || null; closeSheet(true); render({ enter: 'fade' }); window.scrollTo(0, 0); },
  histOf: d => go('history', { player: d.id }),
  chartFocus: d => { route.params.focus = +d.i; render(); },
  rules: d => {
    const m = getGame(d.game);
    openSheet({ title: `Règles · ${m.name}`, body: `<div class="rules">${m.rulesHtml}</div>` });
  },
  share: () => {
    const g = gameById(route.params.id), txt = shareText(g);
    closeSheet(true);
    if (navigator.share) navigator.share({ title: 'Ardoise', text: txt }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Scores copiés')).catch(() => toast('Copie impossible'));
  },
  deleteGame: () => {
    const g = gameById(route.params.id);
    if (!confirm(g.status === 'done' ? 'Supprimer cette partie de l’historique ?' : 'Abandonner la partie en cours ? Les scores seront perdus.')) return;
    db.games = db.games.filter(x => x !== g);
    if (db.current === g.id) db.current = null;
    save(); toast(g.status === 'done' ? 'Partie supprimée' : 'Partie abandonnée');
    go('home');
  },
  settings: settingsSheet,
  theme: d => { db.prefs.theme = d.v; save(); applyTheme(); settingsSheet(); },
  export: () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ardoise-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  wipe: () => {
    if (!confirm('Effacer toutes les parties et tous les joueurs ? Cette action est définitive.')) return;
    const theme = db.prefs.theme;
    db = { schema: 1, players: [], games: [], current: null, prefs: { theme }, legacyImported: true };
    save(); toast('Données effacées'); go('home');
  },
  player: d => playerSheet(d.id),
  playerNew: () => openSheet({
    title: 'Nouveau joueur',
    body: `<div class="add-row"><input class="field" id="pnew" type="text" maxlength="16" autocapitalize="words" placeholder="Nom" aria-label="Nom du joueur" data-enter="playerCreate">
      <button class="icon-btn" data-act="playerCreate" aria-label="Ajouter">${icon('check')}</button></div>`
  }),
  playerCreate: () => {
    const name = normName(document.getElementById('pnew').value);
    if (!name) return;
    if (db.players.some(p => p.name.toLowerCase() === name.toLowerCase())) { toast('Ce joueur existe déjà'); return; }
    playerByName(db, name); save(); closeSheet(true); render();
  },
  playerRename: (d, el) => {
    const id = d.id || (el && el.dataset.id);
    const name = normName(document.getElementById('pname').value);
    if (!name) return;
    if (db.players.some(p => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) { toast('Ce nom est déjà pris'); return; }
    playerById(id).name = name; save(); closeSheet(true); toast('Nom enregistré'); render();
  },
  playerDelete: d => {
    db.players = db.players.filter(p => p.id !== d.id);
    save(); closeSheet(true); render();
  }
});

/* ═══════════════ Démarrage ═══════════════ */
installDispatcher();
installChartTips();
applyTheme();
if (db.current && gameById(db.current)?.status === 'playing') route = { name: 'home', params: {} };
render();
const splash = document.getElementById('splash');
const justUpdated = (() => { try { const v = sessionStorage.getItem('ardoise.updated'); sessionStorage.removeItem('ardoise.updated'); return !!v; } catch (e) { return false; } })();
if (justUpdated) { splash.remove(); setTimeout(() => toast('Ardoise est à jour'), 300); }
else {
  // l'ouverture ne se joue qu'au premier lancement de la session, et brièvement
  let seen = false;
  try { seen = !!sessionStorage.getItem('ardoise.seen'); sessionStorage.setItem('ardoise.seen', '1'); } catch (e) { /* rien */ }
  const ms = seen || reducedMotion() ? 0 : 850;
  setTimeout(() => splash.classList.add('out'), ms);
  setTimeout(() => splash.remove(), ms + 400);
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
