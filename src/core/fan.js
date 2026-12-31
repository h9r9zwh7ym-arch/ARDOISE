/* La main de cartes de l'accueil. Le logo est un paquet de cinq cartes : il monte, s'ouvre en éventail, et chaque carte
   montre son nombre de bâtons. C'est le bouton « Nouvelle partie » : la carte touchée, ou tirée vers le haut, se lance,
   se retourne, et le choix du jeu est à son dos ; au retour, elle rentre dans la main.
   Les cartes sont toujours placées ici, à leur place de repos ; quelques secondes après l'arrivée, plus rien ne bouge. */
import { scene, stroke, still, settleBig, Body, clamp, lerp, S, EASE } from './motion.js';
import { pane, mute } from './scenes.js';
import { MARK } from './tally.js';
import { noClick } from './ui.js';

export const N = 5, W = 176, H = 252;        // cinq cartes, et leur taille avant mise à l'échelle
const LIFT = 42, PIVOT = 620, LIFE = 9000;   // de combien une carte se soulève ; le centre de l'éventail ; la durée du souffle (ms)
const GAP = 16, HALF = 206;                  // entre la main et les onglets ; la demi-largeur de l'éventail ouvert
const RAD = Math.PI / 180, smooth = p => { p = clamp(p); return p * p * (3 - 2 * p); };

/* ═══ Où sont les cartes ═══ */
/** `w` : largeur de l'écran ; `free` : hauteur libre jusqu'aux onglets ; `below` : ce qu'il y a dessous, onglets compris.
    Les cartes gardent toujours leur forme. S'il y a la place, on voit la main entière, posée au-dessus des onglets ; sinon
    (petit téléphone) elle glisse hors de l'écran : son bas ne s'arrête jamais sous les onglets, où le verre le brouillerait.
    `face` : ce que la carte de devant a la place de montrer. */
export function layout(w, free, below = 86) {
  const whole = Math.min(1, (w / 2 - 8) / HALF, (free - GAP - 10) / (H + 26));   // l'éventail ouvert dépasse un peu de ses cartes
  if (whole >= .62) return { w, z: whole, whole: true, top: free - GAP - (H + 21) * whole, R: PIVOT * whole, step: 4.6, face: '' };
  const z = clamp(w / 430, .8, 1), top = Math.max(clamp(free - 162 * z, 16 * z, 46), free + below + 6 - H * z), seen = (free - top) / z;
  return { w, z, whole: false, top, R: PIVOT * z, step: 5.7, face: seen >= 196 ? '' : seen >= 162 ? 'mid' : 'low' };
}
const open = (g, i) => (i - (N - 1) / 2) * g.step, packed = i => (i - (N - 1)) * .55;
/** Le centre d'une carte (depuis le haut de la main), son angle et son échelle. `k` : 0, le paquet ; 1, l'éventail. */
export function pose(g, i, { k = 1, n = 0, up = 0, down = 0 } = {}) {
  const a = lerp(packed(i), open(g, i), k) + n, r = g.R + up;
  return { x: g.w / 2 + r * Math.sin(a * RAD), y: H * g.z / 2 + g.R - r * Math.cos(a * RAD) + down, a, s: g.z * (1 + up / LIFT * .035) };
}
/** La carte qu'on voit sous un point de la main ; au bord, la plus proche. */
export function cardAt(g, x, y) {
  const a = Math.atan2(x - g.w / 2, H * g.z / 2 + g.R - y) / RAD, half = W * g.z / 2 / g.R / RAD;
  return clamp(Math.floor((a + half) / g.step + (N - 1) / 2), 0, N - 1);
}
/** Ce que voulait le doigt en se levant : toucher la carte, la tirer hors de la main, ou rien. */
export const tossed = (dx, dy) => (Math.hypot(dx, dy) < 12 ? 'tap' : dy < -44 && -dy > Math.abs(dx) * 1.2 ? 'pull' : null);

const mark = (n, cls) => `<svg class="${cls}" viewBox="12 17 39 30">${MARK.slice(0, n).map((d, k) => `<path class="logo-${k === 4 ? 'x' : 't'}" d="${d}"/>`).join('')}</svg>`;
/** La place que prend la main dans l'écran, puis la main, posée par-dessus : ses cartes en dépassent sans rien agrandir. */
export const fanHtml = () => `<div class="fan-s"></div><div class="fan"><button class="fan-b" data-act="newGame" aria-label="Nouvelle partie">${Array.from({ length: N }, (_, i) => `<span class="fc" aria-hidden="true"><span class="fc-f">${
  i < N - 1 ? mark(i + 1, 'fc-c') : `${mark(N, 'fc-m')}<span class="fc-n">Nouvelle<br>partie</span>`}</span></span>`).join('')}</button></div>`;

/* ═══ La main affichée ═══ */
const fans = new WeakMap(), find = app => app.querySelector('.fan > .fan-b'), live = () => document.querySelector('.app');
function draw(f) {
  if (!f.g) return;
  f.cards.forEach(c => {
    const p = pose(f.g, c.i, { k: c.turn.x.k, n: c.turn.x.n, up: c.rise.x.u, down: f.drop.x.d * f.fall });
    c.el.style.transform = `translate(${(p.x - W / 2).toFixed(2)}px, ${(p.y - H / 2).toFixed(2)}px) rotate(${p.a.toFixed(3)}deg) scale(${p.s.toFixed(4)})`;
  });
}
function fanOf(btn) {
  if (fans.has(btn)) return fans.get(btn);
  const f = { btn, g: null, fall: 0, held: -1, breath: null }, again = () => draw(f);
  f.cards = [];
  f.drop = new Body({ d: 0 }, again);
  f.cards = [...btn.children].map((el, i) => ({ el, i, turn: new Body({ k: 1, n: 0 }, again), rise: new Body({ u: 0 }, again) }));
  fans.set(btn, f);
  return f;
}
/** Met la main à la taille de la place qui lui reste, sans interrompre ce qui bouge. */
export function seatFan(app) {
  const btn = app.classList.contains('probe') ? null : find(app);
  if (!btn) return;
  const box = btn.parentNode, { offsetTop: y, offsetHeight: free } = box.previousElementSibling, f = fanOf(btn), below = parseFloat(app.style.getPropertyValue('--bot')) || 0, g = layout(box.offsetWidth, free, below), one = app.classList.contains('one');
  f.g = g;
  f.fall = app.clientHeight - y - g.top + 40;
  // une seule page : la main couvre tout l'écran ; sinon elle reste à sa place dans ce qui défile
  Object.assign(box.style, one ? { top: '', height: '' } : { top: `${y}px`, height: `${free + below}px` });
  Object.assign(btn.style, { top: `${(one ? y : 0) + g.top}px`, height: `${free - g.top}px` });
  ['mid', 'low'].forEach(c => btn.classList.toggle(c, g.face === c));
  draw(f);
}
/** Les voisines de la carte tenue s'écartent. */
function spread(f, k = 1, stiff = f.held < 0 ? 120 : 300, brake = f.held < 0 ? 14 : 24) {
  f.cards.forEach(c => {
    c.turn.to({ k, n: f.held < 0 || c.i === f.held ? 0 : Math.sign(c.i - f.held) * 2.6 / Math.abs(c.i - f.held) }, stiff, brake);
    if (c.i !== f.held) c.rise.to({ u: 0 }, 420, 26);
  });
}
/** La main respire quelques secondes, puis se pose pour de bon. */
function breathe(f) {
  if (f.breath || !f.btn.isConnected) return;
  const at = (s, i) => { const v = Math.min(1, s / 1.2, (LIFE / 1000 - s) / 1.6) * Math.sin(s * 1.35 - i * .62); return { transform: `translateY(${(-2.6 * v).toFixed(2)}px) rotate(${(.5 * v).toFixed(3)}deg)` }; };
  f.breath = scene(t => {
    t.clean(() => { f.breath = null; });
    f.cards.forEach(c => t.play(c.el.firstChild, Array.from({ length: 61 }, (_, j) => at(j / 60 * LIFE / 1000, c.i)), { duration: LIFE }));
  });
}
/** La main arrive. `full` : au lancement de l'app, ses bâtons se tracent aussi. */
export function dealFan({ full = false, delay = 0 } = {}) {
  const btn = find(live());
  if (!btn || still()) return;
  const f = fanOf(btn), k0 = full ? 0 : .35;
  f.drop.snap({ d: full ? 1 : .7 });
  f.cards.forEach(c => { c.turn.snap({ k: k0, n: 0 }); c.rise.snap({ u: 0 }); });
  scene(t => {
    t.at(delay, () => f.drop.to({ d: 0 }, full ? 150 : 210, full ? 20 : 25));
    t.at(delay + (full ? 170 : 0), () => spread(f));
    if (full) {
      const bar = delay + 660;
      f.cards.forEach(c => [...c.el.querySelectorAll('path')].forEach((p, j) => stroke(t, p, j === 4 ? { ms: 260, delay: bar, ease: EASE.cross } : { ms: 170, delay: delay + 300 + c.i * 55 + j * 45 })));
      // le trait qui barre : toute la main encaisse le coup
      t.at(bar + 150, () => f.cards.forEach(c => { c.turn.to({}, 120, 14, { n: 9 + c.i * 2.2 }); }));
    }
    t.at(delay + (full ? 1100 : 700), () => breathe(f));
  });
}

/* ═══ Le doigt ═══ */
let picked = null, away = N - 1;   // la dernière carte touchée ; celle qui est partie
export function installFan(root) {
  let d = null;
  const at = e => { const r = d.f.btn.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const touch = (e, up) => {
    const { f } = d, pulled = up > 24, i = pulled ? f.held : cardAt(f.g, ...at(e));
    if (i !== f.held) { f.held = i; spread(f); }
    if (!still()) f.cards[i].rise.to({ u: LIFT + clamp(up - 24, 0, 240) * .85 }, pulled ? 900 : 420, pulled ? 50 : 26);
  };
  const end = () => { const { f } = d; d = null; f.held = -1; spread(f); breathe(f); };
  root.addEventListener('pointerdown', e => {
    if (d) end();
    const btn = e.button > 0 || !e.isPrimary ? null : e.target.closest('.fan-b');
    if (!btn || !fans.has(btn)) return;
    d = { f: fans.get(btn), id: e.pointerId, x: e.clientX, y: e.clientY };
    touch(e, 0);
  }, { passive: true });
  root.addEventListener('pointermove', e => { if (d && e.pointerId === d.id) touch(e, d.y - e.clientY); }, { passive: true });
  root.addEventListener('pointerup', e => {
    if (!d || e.pointerId !== d.id) return;
    const { f, x, y } = d, how = tossed(e.clientX - x, e.clientY - y);
    picked = how ? { i: f.held, t: performance.now() } : null;
    // tirée, la carte n'est pas suivie d'un « clic » au doigt ; à la souris, si : un seul des deux compte
    if (how === 'pull') f.btn.click();
    if (how !== 'tap') noClick();
    end();
  });
  root.addEventListener('pointercancel', () => { if (d) end(); });
}

/* ═══ Le vol ═══ La carte saute de la main et se retourne en grandissant ; son dos est l'écran suivant, déjà là et complet.
   Deux images planes se relaient sur la tranche, quand on ne voit ni l'une ni l'autre. */
/** La carte à lancer, là où elle est : à lire avant de changer d'écran. */
export function gripFan() {
  settleBig();
  const btn = still() ? null : find(live()), i = picked && performance.now() - picked.t < 500 ? picked.i : N - 1;
  picked = null;
  if (!btn || !fans.has(btn)) return null;
  const f = fans.get(btn), el = f.cards[i].el, r = el.getBoundingClientRect(), p = pose(f.g, i, { k: f.cards[i].turn.x.k, n: f.cards[i].turn.x.n, up: f.cards[i].rise.x.u });
  away = i;
  return { i, el, face: f.g.face, x: r.left + r.width / 2, y: r.top + r.height / 2, a: p.a, s: p.s };
}
/** `back` : l'écran au dos de la carte ; `under` : ce qui se découvre dessous ; `home` : la main où elle rentre, sinon elle en part. */
function fly(t, from, { back, under, home }) {
  const o = live().getBoundingClientRect(), w = o.width, h = o.height, cx = o.left + w / 2, cy = o.top + h / 2, sp = home ? S.rentre : S.lance;
  const layer = pane('trip'), veil = pane('veil'), front = from.el.cloneNode(true), org = home ? home.getBoundingClientRect() : { left: 0, top: 0 };
  t.clean(() => { layer.remove(); veil.remove(); front.remove(); if (home) home.parentNode.classList.remove('fx-open'); });
  [front, ...front.querySelectorAll('*')].forEach(mute);
  front.style.transform = front.style.visibility = '';
  front.dataset.fx = '';
  // au retour, elle voyage à son rang dans la main : derrière ses voisines de droite et sous la barre d'onglets
  if (home) {
    home.parentNode.classList.add('fx-open');
    from.el.after(front);
  } else {
    if (from.face) layer.classList.add(from.face);
    layer.appendChild(front);
    document.body.appendChild(layer);
  }
  back.appendChild(veil);
  const way = f => q => f(home ? 1 - q : q), at = p => {
    const turn = clamp(180 * p, 0, 180), hop = Math.sin(Math.PI * clamp(p)), wide = lerp(W * from.s, w, p);
    return { turn, wide, x: lerp(from.x, cx, p), y: lerp(from.y, cy, p) - hop * (home ? 34 : 64), z: from.a * (1 - p) + (home ? 0 : 5 * hop), late: clamp((p - .5) * 2) };
  };
  const px = v => `${v.toFixed(1)}px`, tilt = (deg, z, s) => `rotateY(${deg.toFixed(2)}deg) rotate(${z.toFixed(2)}deg) scale(${s.toFixed(4)})`;
  t.spring(front, sp, way(p => { const c = at(p); return { opacity: c.turn < 90 ? 1 : 0, transform: `translate(${px(c.x - org.left - W / 2)}, ${px(c.y - org.top - H / 2)}) perspective(900px) ${tilt(Math.min(c.turn, 90), c.z, c.wide / W)}` }; }), 0, 'both');
  t.spring(back, sp, way(p => {
    const c = at(p), cut = Math.max(0, (h - w * lerp(H / W, h / w, c.late)) / 2);
    return { opacity: c.turn < 90 ? 0 : 1, transform: `translate(${px(c.x - cx)}, ${px(c.y - cy)}) perspective(1700px) ${tilt(Math.max(c.turn, 90) - 180, c.z, c.wide / w)}`, clipPath: `inset(${px(cut)} 0px ${px(cut)} 0px round ${px(lerp(22 / W * w, 0, c.late))})` };
  }), 0, 'both');
  t.spring(veil, sp, way(p => ({ opacity: 1 - smooth((p - .7) / .29) })), 0, 'both');
  under.forEach(e => t.spring(e, sp, way(p => ({ opacity: 1 - smooth(p / .75), ...(home ? {} : { transform: `scale(${(1 - .06 * clamp(p)).toFixed(4)})` }) })), 0, 'both'));
}
/** L'accueil (sa photo, `ghost`) laisse la place au choix du jeu, écrit au dos de la carte. */
export function throwCard(ghost, from) {
  const app = live(), home = ghost.firstChild;
  if (!scene(t => {
    t.clean(() => { ghost.remove(); app.classList.remove('fx-top'); app.style.pointerEvents = ''; });
    app.classList.add('fx-top');
    // un deuxième toucher, trop rapide, ne choisit pas un jeu qu'on ne voit pas encore
    app.style.pointerEvents = 'none';
    t.at(300, () => { app.style.pointerEvents = ''; });
    fly(t, from, { back: app, under: [home] });
    home.querySelectorAll('.fc').forEach((el, i) => {
      if (i === from.i) { el.style.visibility = 'hidden'; return; }
      t.play(el, [{ transform: el.style.transform }, { transform: `translateY(${innerHeight}px) ${el.style.transform}` }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' });
    });
    app.querySelectorAll('.list > li, .divider').forEach((el, i) => t.play(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 235 + Math.min(i, 9) * 24, easing: EASE.in }));
  }, { big: true })) ghost.remove();
}
/** Retour à l'accueil : l'écran (sa photo) redevient la carte, qui rentre dans la main. */
export function catchCard(ghost) {
  const btn = find(live()), f = btn && fans.get(btn);
  if (!f || !scene(t => {
    const c = f.cards[away], p = pose(f.g, away), r = btn.getBoundingClientRect();
    t.clean(() => { ghost.remove(); c.el.style.visibility = ''; });
    ghost.classList.add('top');
    dealFan();
    [c.turn, c.rise].forEach(b => b.snap(b === c.turn ? { k: 1, n: 0 } : { u: 0 }));
    fly(t, { i: away, el: c.el, face: f.g.face, x: r.left + p.x, y: r.top + p.y, a: p.a, s: p.s }, {
      back: ghost.firstChild, home: btn, under: live().querySelectorAll(`.topbar, .tabs, .view > :not(.fan), .fc:not(:nth-child(${away + 1}))`)
    });
    c.el.style.visibility = 'hidden';
  }, { big: true })) ghost.remove();
}
