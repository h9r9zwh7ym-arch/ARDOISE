/* D'un écran à l'autre. L'écran quitté est photographié avant d'être remplacé ; le nouveau est déjà là,
   complet, et répond au doigt : la scène ne fait que montrer le chemin, et se coupe à tout instant. */
import { scene, photo, flight, clamp, lerp, S, EASE } from './motion.js';
import { noClick } from './ui.js';

const live = () => document.querySelector('.app');
const one = (root, s) => (root ? root.querySelector(s) : null), all = (root, s) => [...root.querySelectorAll(s)];
const rect = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
/** Une couche de passage : muette, elle laisse passer le doigt. */
function pane(cls) {
  const e = document.createElement('div');
  e.className = cls;
  e.dataset.fx = '';
  e.setAttribute('aria-hidden', 'true');
  e.inert = true;
  return e;
}
const mute = e => ['id', 'data-act', 'data-input', 'data-enter'].forEach(k => e.removeAttribute(k));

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
  box.scrollTop = scrollY;
  from.forEach((e, i) => { if (e.scrollLeft) to[i].scrollLeft = e.scrollLeft; });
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
/** Un toucher sur `el` passe tout de suite à la fin, sans rien déclencher dessous. */
function skippable(t, el) {
  const skip = () => { noClick(); t.finish(); };
  el.addEventListener('pointerdown', skip);
  t.clean(() => el.removeEventListener('pointerdown', skip));
}

/* ═══ L'ouverture ═══ Les bâtons se tracent avant que l'app soit chargée (index.html, styles.css). Ici, l'ardoise se
   replie dans le logo de l'accueil, déjà prêt dessous. Faux si elle ne se joue pas. */
const DRAWN = 700;   // les bâtons sont barrés, le nom est lu
export function opening(splash) {
  const logo = one(live(), '.topbar .logo'), title = one(live(), '.tb-title'), name = one(splash, '.splash-n');
  return !!(logo && title) && !!scene(t => {
    const first = name.getAnimations ? name.getAnimations()[0] : null, since = first && first.startTime !== null ? document.timeline.currentTime - first.startTime : 0;
    t.clean(() => splash.remove());
    skippable(t, splash);
    t.at(DRAWN - clamp(since, 0, DRAWN), () => fold(t, splash, { logo, title, name }));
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
  all(live(), '.view > *').forEach((e, i) => enter(t, e, 230 + 40 * Math.min(i, 8), 'translateY(30px)', 360));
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
  const page = live().getBoundingClientRect(), head = one(game, '.topbar').getBoundingClientRect().bottom;
  const c = rect(card), full = { x: page.left, y: 0, w: page.width, h: innerHeight }, d = btn ? rect(btn) : c;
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
  const layer = pane('trip'), slab = document.createElement('div');
  slab.className = 'slab';
  const pin = (e, r) => { [e, ...all(e, '*')].forEach(mute); Object.assign(e.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` }); slab.appendChild(e); return e; };
  pin(slabCard, c);
  const label = btn ? pin(btn.cloneNode(true), d) : null;
  const flights = texts.flatMap(({ from, to }) => [flight(layer, { ...from, color: to.color }, to, { left: 0, top: 0 }), flight(slab, from, { ...to, color: from.color }, { left: 0, top: 0 })]);
  layer.appendChild(slab);
  document.body.appendChild(layer);
  const top = back ? ghost : live(), cls = back ? 'top' : 'fx-top';
  top.classList.add(cls);
  /* 3 · Jouer. Tout ce qui se déplace dépend d'une seule valeur : 0, la carte ; 1, l'écran ouvert. */
  const sp = back ? S.repli : S.ample, p0 = at ? at.p : back ? 1 : 0, goal = back ? 0 : 1, P = v => lerp(p0, goal, v), road = [];
  const move = (el, f) => { const a = t.spring(el, sp, v => f(P(v)), 0, 'both'); road.push(a); return a; };
  const hide = el => road.push(t.play(el, [{ opacity: 0 }, { opacity: 0 }], { duration: sp.ms, fill: 'both' }));
  const fade = (el, to, duration, delay = 0) => t.play(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: to }], { duration, delay, fill: 'both' });
  const o = home.getBoundingClientRect(), slide = cut(slab, c, d, 22, 18);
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
  const land = () => { road.forEach(a => a.cancel()); layer.remove(); ghost.remove(); top.classList.remove(cls); if (trip === now) trip = null; };
  const now = () => ({ p: P(sp.at((lead.currentTime ?? sp.ms) / sp.ms)), rest: rest.length ? +getComputedStyle(rest[0]).opacity : 1, label: label ? +getComputedStyle(label).opacity : 1 });
  trip = now;
  t.clean(land);
  t.at(sp.ms + 16, land);
  // la page défile sous la scène : on arrive tout de suite
  const y = scrollY, moved = () => { if (Math.abs(scrollY - y) > 3) t.finish(); };
  addEventListener('scroll', moved, { passive: true });
  t.clean(() => removeEventListener('scroll', moved));
}
