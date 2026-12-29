/* D'un écran à l'autre. L'écran quitté est photographié avant d'être remplacé ; le nouveau est déjà là,
   complet, et répond au doigt : la scène ne fait que montrer le chemin, et se coupe à tout instant. */
import { scene, photo, flight, stroke, wipe, wiping, clamp, lerp, S, EASE } from './motion.js';
import { noClick, page } from './ui.js';
import { Board } from './board.js';
import { play, cue } from './sound.js';

const live = () => document.querySelector('.app');
const one = (root, s) => (root ? root.querySelector(s) : null), all = (root, s) => [...root.querySelectorAll(s)];
const rect = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
/** Une couche de passage : muette, elle laisse passer le doigt. */
export function pane(cls) {
  const e = document.createElement('div');
  e.className = cls;
  e.dataset.fx = '';
  e.setAttribute('aria-hidden', 'true');
  e.inert = true;
  return e;
}
/** Une copie ne répond à rien. */
export const mute = e => ['id', 'data-act', 'data-input', 'data-enter', 'data-hold', 'data-swipe-l', 'data-swipe-r'].forEach(k => e.removeAttribute(k));

/** Photo de l'écran, posée à la même place, au même défilement ; ce qui bougeait est figé là où il en était. */
export function shot() {
  const app = live(), copy = app.cloneNode(true), box = pane('shot');
  const from = [app, ...all(app, '*')], to = [copy, ...all(copy, '*')];
  const busy = new Set((document.getAnimations ? document.getAnimations() : []).map(a => a.effect && a.effect.target));
  to.forEach((e, i) => {
    mute(e);
    if (!i || !busy.has(from[i])) return;
    const s = getComputedStyle(from[i]);
    e.style.opacity = s.opacity;
    e.style.transform = s.transform;
  });
  box.appendChild(copy);
  document.body.appendChild(box);
  from.forEach((e, i) => { if (e.scrollLeft) to[i].scrollLeft = e.scrollLeft; if (e.scrollTop) to[i].scrollTop = e.scrollTop; });
  return box;
}

/** Montre d'un élément le seul rectangle qui va de `a` (coins r0) à `b` (coins r1). */
function cut(el, a, b, r0, r1) {
  const o = el.getBoundingClientRect(), px = v => `${v.toFixed(1)}px`;
  return p => ({ clipPath: `inset(${px(lerp(a.y, b.y, p) - o.top)} ${px(o.right - lerp(a.x + a.w, b.x + b.w, p))} ${px(o.bottom - lerp(a.y + a.h, b.y + b.h, p))} ${px(lerp(a.x, b.x, p) - o.left)} round ${px(lerp(r0, r1, p))})` });
}
/** Va d'une place à une autre en changeant de taille ; `own` : la place de l'élément dans la page. */
const shift = (own, a, b) => p => ({
  transformOrigin: '0 0',
  transform: `translate(${(lerp(a.x, b.x, p) - own.x).toFixed(2)}px,${(lerp(a.y, b.y, p) - own.y).toFixed(2)}px) scale(${(lerp(a.w, b.w, p) / own.w).toFixed(4)},${(lerp(a.h, b.h, p) / own.h).toFixed(4)})`
});

/** Ce qui arrive à l'écran. */
const enter = (t, e, delay, from, duration = 360) => t.play(e, [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration, delay, easing: EASE.in });
/** Un toucher sur `el` passe tout de suite à la fin, sans rien déclencher dessous ; `until` : jusqu'à quel moment. */
export function skippable(t, el, until) {
  const skip = e => { e.stopPropagation(); noClick(true); t.finish(); }, off = () => el.removeEventListener('pointerdown', skip, true);
  el.addEventListener('pointerdown', skip, true);
  t.clean(off);
  if (until) t.at(until, off);
}

/* ═══ L'ouverture ═══ Les bâtons se tracent avant que l'app soit chargée (index.html, styles.css). Ici, l'ardoise se
   replie dans le logo de l'accueil, déjà prêt dessous, puis `then` : la main de cartes arrive (core/fan.js).
   Faux si elle ne se joue pas. */
const DRAWN = 700;   // les bâtons sont barrés, le nom est lu
export function opening(splash, then) {
  const logo = one(live(), '.topbar .logo'), title = one(live(), '.tb-title'), name = one(splash, '.splash-n');
  return !!(logo && title) && !!scene(t => {
    const first = name.getAnimations ? name.getAnimations()[0] : null, since = first && first.startTime !== null ? document.timeline.currentTime - first.startTime : 0;
    t.clean(() => splash.remove());
    skippable(t, splash);
    t.at(DRAWN - clamp(since, 0, DRAWN), () => { fold(t, splash, { logo, title, name }); then(); });
  }, { big: true });
}
function fold(t, splash, { logo, title, name }) {
  const big = one(splash, '.splash-l'), full = { x: 0, y: 0, w: innerWidth, h: innerHeight }, q = rect(big), to = rect(logo), a = photo(name), b = photo(title), sp = S.ample;
  // le nom est écrit deux fois au même endroit, à la craie sur l'ardoise et à l'encre dessous : il change de couleur pile au bord
  const ride = (el, me) => {
    const own = rect(el);
    return p => {
      const k = lerp(a.size, b.size, p) / me.size, x = lerp(a.x, b.x, p) - own.x - k * (me.x - own.x), y = lerp(a.cy, b.cy, p) - own.y - k * (me.cy - own.y);
      return { transformOrigin: '0 0', transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(4)})` };
    };
  };
  const rides = [[name, ride(name, a)], [title, ride(title, b)]], bg = e => getComputedStyle(e).backgroundColor;
  // en sombre, l'ardoise est noire comme la page : seuls le logo et le nom voyagent, et rien ne cache ce qui arrive
  if (bg(splash) === bg(document.body)) { splash.style.background = 'none'; t.play(name, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 240, fill: 'both' }); }
  t.play(logo, [{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' });   // le vrai logo attend le sien
  t.spring(splash, sp, cut(splash, full, to, 28, 9.4), 0, 'forwards');
  t.spring(big, sp, shift(q, q, to), 0, 'forwards');
  rides.forEach(([el, f]) => t.spring(el, sp, f, 0, 'forwards'));
  // l'accueil attend que le titre soit passé
  enter(t, one(live(), '.tabs'), 0, 'none', 260);
  all(live(), '.topbar .icon-btn').forEach(e => enter(t, e, 230, 'scale(.7)', 320));
  all(live(), '.view > :not(.fan)').forEach((e, i) => enter(t, e, 230 + 40 * Math.min(i, 8), 'translateY(30px)', 360));
}

/* ═══ La carte qui s'ouvre ═══ La partie s'ouvre depuis sa carte d'accueil, dont l'ardoise glisse en bas pour
   devenir le bouton. Au retour tout se replie, même si l'on change d'avis en route. */
let trip = null;
/** Où en est la carte, si elle bouge encore. À lire avant de changer d'écran. */
export const tripNow = () => (trip ? trip() : null);

/** `ghost` : photo de l'écran quitté ; `back` : on referme ; `at` : le tripNow() d'avant. Faux si la carte n'y est pas. */
export function openCard({ ghost, back = false, at = null }) {
  const home = back ? live() : ghost.firstChild, game = back ? ghost.firstChild : live(), card = one(home, '.view > .resume');
  const take = card && scene(t => {
    t.clean(() => ghost.remove());
    unfold(t, { home, game, card, ghost, back, at });
  }, { big: true });
  if (!take) ghost.remove();
  return !!take;
}

function unfold(t, { home, game, card, ghost, back, at }) {
  const btn = one(game, '.bar .btn-primary'), prog = one(game, '.view > .prog, .view > .track');
  // dans la photo, ce qui voyage reprend sa vraie place : c'est de là qu'on compte
  if (back) all(game, '.tb-title, .rank-total, .marks svg, .track').forEach(e => { e.style.transform = e.style.opacity = ''; });
  /* 1 · Tout mesurer. Ce qui voyage doit être le même des deux côtés, et se lire en entier. */
  const frame = live().getBoundingClientRect(), head = one(game, '.topbar').getBoundingClientRect().bottom;
  const c = rect(card), full = { x: frame.left, y: 0, w: frame.width, h: innerHeight }, d = btn ? rect(btn) : c;
  const whole = e => e.scrollWidth <= e.clientWidth + 1, seen = e => { const r = rect(e); return r.h > 0 && r.y > head - 8 && r.y + r.h < innerHeight; };
  const texts = [['.resume-t', '.tb-title'], ['.resume-v', '.rank-row.first .rank-total']].map(([a, b]) => [one(card, a), one(game, b)])
    .filter(([a, b]) => a && b && a.textContent.trim() === b.textContent.trim() && whole(a) && whole(b) && (b.matches('.tb-title') || seen(b)))
    .map(([a, b]) => ({ a, b, from: photo(a), to: photo(b) }));
  const slabCard = card.cloneNode(true), pairs = [];
  [['.marks svg', '.marks svg'], ['.track', '.track']].forEach(([a, b]) => {
    const A = all(card, a), C = all(slabCard, a), B = prog ? (prog.matches(b) ? [prog] : all(prog, b)) : [];
    if (A.length === B.length && B.every(seen)) A.forEach((e, i) => pairs.push({ chalk: C[i], ink: B[i], from: rect(e), to: rect(B[i]) }));
  });
  const goes = e => texts.some(x => x.b === e) || (e === prog && pairs.length > 0);
  /* 2 · L'ardoise de la carte, et ce qui voyage écrit deux fois au même endroit : à la craie sur l'ardoise, à l'encre
     dessous. La couleur change pile au bord. */
  const layer = pane('trip'), slab = document.createElement('div'), top = back ? ghost : live(), cls = back ? 'top' : 'fx-top', road = [];
  let now = null;
  const land = () => { road.forEach(a => a.cancel()); layer.remove(); ghost.remove(); top.classList.remove(cls); if (now && trip === now) trip = null; };
  t.clean(land);   // prévu avant de rien poser : si une animation est refusée, il ne reste rien
  slab.className = 'slab';
  const pin = (e, r) => { [e, ...all(e, '*')].forEach(mute); Object.assign(e.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); slab.appendChild(e); return e; };
  pin(slabCard, c);
  const label = btn ? pin(btn.cloneNode(true), d) : null;
  const flights = texts.flatMap(({ from, to }) => [flight(layer, { ...from, color: to.color }, to, { left: 0, top: 0 }), flight(slab, from, { ...to, color: from.color }, { left: 0, top: 0 })]);
  layer.appendChild(slab);
  document.body.appendChild(layer);
  top.classList.add(cls);
  /* 3 · Jouer. Tout ce qui se déplace dépend d'une seule valeur : 0, la carte ; 1, l'écran ouvert. */
  const sp = back ? S.repli : S.ample, p0 = at ? at.p : back ? 1 : 0, goal = back ? 0 : 1, P = v => lerp(p0, goal, v);
  const move = (el, f) => { const a = t.spring(el, sp, v => f(P(v)), 0, 'both'); road.push(a); return a; };
  const hide = el => road.push(t.play(el, [{ opacity: 0 }, { opacity: 0 }], { duration: sp.ms, fill: 'both' }));
  const fade = (el, to, duration, delay = 0) => t.play(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration, delay, fill: 'both' });
  const o = home.getBoundingClientRect(), slide = cut(slab, c, d, 22, 28);
  const lead = move(slab, btn ? slide : p => ({ ...slide(0), opacity: clamp(1 - 2 * p) }));
  // la fenêtre découpe l'en-tête et le contenu, pas la barre du bas : le vrai bouton reçoit le doigt dès la première image
  [one(game, '.topbar'), one(game, '.view')].map(e => [e, cut(e, c, full, 22, 28)]).forEach(([e, f]) => move(e, f));
  move(home, p => ({ transformOrigin: `${c.x + c.w / 2 - o.left}px ${c.y + c.h / 2 - o.top}px`, transform: `scale(${(1 - .05 * p).toFixed(4)})`, opacity: clamp(1 - 1.7 * p) }));
  flights.forEach(f => {
    move(f.el, p => f.frame(p));
    f.fade.forEach(([e, frames]) => t.play(e, back ? [...frames].reverse() : frames, { duration: 170, fill: 'both' }));
  });
  pairs.forEach(({ chalk, ink, from, to }) => { move(chalk, shift(from, from, to)); move(ink, shift(to, from, to)); });
  texts.forEach(x => hide(x.b));
  if (btn) hide(btn);
  // le reste de la carte s'efface en s'ouvrant, revient en se repliant
  const rest = all(slabCard, '.resume-k, .resume-s, .resume-go, .resume-t, .resume-v, .prog').filter(e => (e.matches('.prog') ? !pairs.length : !texts.some(x => e.matches(`.${x.a.classList[0]}`))));
  all(slabCard, '.resume-t, .resume-v').filter(e => !rest.includes(e)).forEach(e => { e.style.visibility = 'hidden'; });
  rest.forEach(e => { e.style.opacity = at ? at.rest : back ? 0 : 1; fade(e, back ? 1 : 0, back ? 190 : 120, back ? 120 : 0); });
  if (label) { label.style.opacity = at ? at.label : back ? 1 : 0; fade(label, back ? 0 : 1, back ? 110 : 200, back ? 0 : 240); }
  const blocks = all(game, '.view > *').filter(e => !goes(e)), small = all(game, '.topbar .icon-btn'), sub = one(game, '.tb-sub'), title = one(game, '.tb-title'), bar = one(game, '.bar');
  if (back) {
    [...blocks, ...small, sub, ...(goes(title) ? [] : [title])].filter(Boolean).forEach(e => fade(e, 0, 130));
    t.play(bar, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 220, easing: 'ease-in', fill: 'both' });
  } else {
    small.forEach(e => enter(t, e, 170, 'scale(.7)'));
    if (!goes(title)) enter(t, title, 150, 'translateY(6px)');
    if (sub) enter(t, sub, 230, 'translateY(6px)');
    blocks.forEach((e, i) => enter(t, e, 130 + 65 * Math.min(i, 5), 'translateY(20px)'));
    all(game, '.rr').forEach((e, i) => enter(t, e, 150 + 45 * Math.min(i, 7), 'translateY(14px)'));
    enter(t, bar, 130, btn ? 'none' : 'translateY(20px)');
  }
  /* 4 · Arrivé : les copies s'en vont, l'écran est déjà tout entier dessous. */
  now = () => ({ p: P(sp.at((lead.currentTime ?? sp.ms) / sp.ms)), rest: rest.length ? +getComputedStyle(rest[0]).opacity : 1, label: label ? +getComputedStyle(label).opacity : 1 });
  trip = now;
  t.at(sp.ms + 16, land);
  // la page défile sous la scène : on arrive tout de suite
  const v = page(), y = v.scrollTop, moved = () => { if (Math.abs(v.scrollTop - y) > 3) t.finish(); };
  v.addEventListener('scroll', moved, { passive: true });
  t.clean(() => v.removeEventListener('scroll', moved));
}

/* ═══ Le coup d'éponge ═══ On rejoue : l'écran de fin est essuyé, sa trace sèche, et la manche 1 s'écrit. */
export function sponge(ghost) {
  const take = scene(t => {
    const layer = pane('sponge');
    t.clean(() => { ghost.remove(); layer.remove(); });
    ghost.classList.add('all');
    document.body.appendChild(layer);
    cue(t, 0, 'eponge', { rate: .8 });
    const { ms } = wiping(layer.clientHeight), dry = wipe(t, layer);
    skippable(t, live(), ms);   // tant que le nouvel écran est caché
    t.at(ms, () => { ghost.remove(); dry.forEach(e => e.remove()); });
    t.play(one(live(), '.tb-title'), [{ clipPath: 'inset(-10% 100% -10% 0)' }, { clipPath: 'inset(-10% -4% -10% 0)' }], { duration: 420, delay: ms + 120, easing: 'cubic-bezier(.3,0,.3,1)' });
    all(live(), '.tb-sub, .topbar .icon-btn').forEach(e => enter(t, e, ms + 60, 'none'));
    all(live(), '.view > *').forEach((e, i) => enter(t, e, ms + 160 + 60 * Math.min(i, 5), e.matches('.list') || one(e, '.list') ? 'none' : 'translateY(10px)'));
    all(live(), '.view .list > li').forEach((e, i) => enter(t, e, ms + 240 + 60 * Math.min(i, 6), 'translateY(10px)'));
    enter(t, one(live(), '.bar'), ms + 200, 'none', 300);
  }, { big: true });
  if (!take) ghost.remove();
  return !!take;
}

/* ═══ Le duel final ═══ Juste après la dernière manche, une seule fois. L'écran de fin est déjà complet dessous : les
   places se dévoilent depuis le bas, il reste deux noms, leurs scores montent ensemble, et l'un s'arrête. */
/** Qui s'affronte, d'après `ranking()`. Null s'il n'y a pas de duel à raconter : égalité en tête, un seul joueur, ou
    vainqueur désigné par un départage. */
export function duelOf([win, lose], { lowest = false } = {}) {
  if (!win || !lose || lose.rank === 1 || (lowest ? win.total >= lose.total : win.total <= lose.total)) return null;
  return { win, lose };
}
/** Ce que montre un score pendant la montée : il part de zéro, dans son sens, et s'arrête à son total. */
export const duelScore = (total, s) => Math.sign(total) * Math.min(Math.abs(total), s) || 0;

/** La taille des deux noms, et sur combien de lignes au plus : la première où les deux tiennent. */
const FIT = [[34, 1], [30, 1], [26, 1], [24, 2], [20, 2], [17, 2], [15, 3]];
function fit(els) {
  for (const [size, lines] of FIT) {
    els.forEach(e => { e.style.fontSize = `${size}px`; });
    if (els.every(e => e.scrollWidth <= e.clientWidth + 1 && e.offsetHeight < size * 1.12 * (lines + .5))) return;
  }
}

/** `rows` : le classement final ; `names` : les noms ; `fmt` : comment l'écran écrit ses nombres (voir Board). */
export const duel = ({ win, lose }, rows, { names, ...fmt }) => scene(t => {
  const view = one(live(), '.view'), card = one(view, '.win'), list = one(view, '.card.rank'), q = s => one(card, s);
  const board = new Board(list, fmt), row = x => board.row.get(x.i), floor = one(live(), '.bar').getBoundingClientRect().top;
  t.clean(() => board.close());
  board.set(rows);
  view.classList.add('fx-duel');
  t.clean(() => view.classList.remove('fx-duel'));
  // on n'attend pas les places qui sont plus bas que l'écran
  const others = rows.slice(2).reverse().filter(x => row(x).el.getBoundingClientRect().top + 24 < floor);
  /* Le déroulé : A, les deux noms ; B, les scores montent ; C, on sait. */
  const gap = others.length ? Math.min(240, 620 / others.length) : 0, A = 140 + gap * others.length, B = A + 380, RUN = 1100, C = B + RUN + 160;
  skippable(t, view, C + 500);
  const mask = (e, ms) => t.play(e, [{ opacity: 0 }, { opacity: 0 }], { duration: ms, fill: 'both' });
  /* 1 · Les places, depuis le bas. */
  others.forEach((x, k) => enter(t, row(x).rr, 140 + gap * k, 'translateX(-18px)', 420));
  /* 2 · Deux noms, dans l'ordre de la table pour ne rien dire, et deux scores qui montent ensemble. */
  const duo = pane('rivals'), pair = [win, lose].sort((a, b) => a.i - b.i), top = q('.win-n').offsetTop, sub = q('.win-p');
  duo.innerHTML = '<div><b></b><i></i></div>'.repeat(2);
  const side = new Map(pair.map((x, k) => [x, duo.children[k]]));
  side.forEach((d, x) => { d.firstChild.textContent = names[x.i]; d.lastChild.textContent = fmt.num(0); });
  Object.assign(duo.style, { top: `${top}px`, height: `${sub.offsetTop + sub.offsetHeight - top}px` });
  card.appendChild(duo);
  t.clean(() => duo.remove());
  fit(all(duo, 'b'));
  pair.forEach((x, k) => t.spring(side.get(x), S.souple, p => ({ opacity: clamp(p * 1.4), transform: `translateX(${((k ? 34 : -34) * (1 - p)).toFixed(1)}px)` }), A + 80 * k));
  const sizes = pair.map(x => Math.abs(x.total)), far = Math.max(...sizes), near = Math.min(...sizes);
  let clicks = 0;   // les scores montent en cliquetant : de plus en plus aigu, de moins en moins vite
  t.tick(B, RUN, p => {
    const s = p < 1 ? Math.round(far * (1 - (1 - p) ** 2.1)) : far;
    side.forEach((d, x) => { d.lastChild.textContent = fmt.num(duelScore(x.total, s)); });
    if (s >= near) side.get(lose).classList.add('out');
    const c = Math.floor(16 * s / far);
    if (c > clicks) { clicks = c; if (p < 1) play('touche', { rate: .7 + .05 * c, volume: .4 + .03 * c }); }
  });
  /* 3 · L'un descend à sa place, l'autre prend toute l'ardoise. */
  const l = row(lose), w = row(win), trips = [[side.get(win).firstChild, q('.win-tx')], [side.get(win).lastChild, q('.win-pt')], [side.get(lose).firstChild, one(l.el, '.rank-n')], [side.get(lose).lastChild, l.total]];
  const masks = trips.map(([, b]) => mask(b, C));
  all(card, '.ic path, .ic circle').forEach(e => stroke(t, e, { ms: 640, delay: C + 150, ease: 'cubic-bezier(.55,0,.3,1)' }));
  t.play(q('.win-pu'), [{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: C + 320 });
  t.play(q('.win-g'), [{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -6% -20% 0)' }], { duration: 320, delay: C + 380, easing: 'cubic-bezier(.3,0,.3,1)' });
  stroke(t, q('.win-ul path'), { ms: 340, delay: C + 640, ease: 'cubic-bezier(.5,0,.15,1)' });
  enter(t, l.rr, C + 160, 'none', 300);
  enter(t, w.rr, C + 520, 'translateY(-10px)', 380);
  stroke(t, one(w.ring, 'circle'), { ms: 460, delay: C + 700 });
  all(view, ':scope > *').filter(e => e !== card && !e.contains(list)).forEach((e, i) => enter(t, e, C + 700 + 60 * Math.min(i, 5), 'translateY(14px)'));
  t.at(C, () => {
    play('victoire');
    const layer = pane('duel-fx'), line = e => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1;
    view.appendChild(layer);
    t.clean(() => layer.remove());
    const o = layer.getBoundingClientRect(), landed = [];
    trips.forEach(([a, b], k) => {
      const from = photo(a), to = photo(b);
      if (b === l.total) to.size *= board.zoom(l);
      // un nom sur deux lignes ne voyage pas : il s'efface, et reparaît à sa place
      if (a.offsetHeight > from.size * 1.7 || b.offsetHeight > to.size * 2 || !line(b)) {
        if (k < 2) t.play(a, [{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }], { duration: 200 });
        t.play(b, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 120 });
        masks[k].cancel();
        return;
      }
      const f = flight(layer, from, to, o);
      // le perdant change d'écriture en route : l'ancienne s'éteint sur place, la nouvelle s'allume en partant
      t.spring(f.el, S.ample, p => (k < 2 ? f.frame(p) : { ...f.frame(p), opacity: clamp(p * 3) * (.5 + .5 * clamp(p)) }), 0, 'both');
      f.fade.forEach(([e, frames]) => t.play(e, frames, { duration: k < 2 ? S.ample.ms : 1, fill: 'both' }));
      landed.push(mask(b, S.ample.ms));
      masks[k].cancel();
    });
    t.play(side.get(lose), [{ opacity: .4, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }], { duration: 130 });
    duo.style.visibility = 'hidden';
    t.at(S.ample.ms, () => { layer.remove(); landed.forEach(a => a.cancel()); });
  });
}, { big: true });
