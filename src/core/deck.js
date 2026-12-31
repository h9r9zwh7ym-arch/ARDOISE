/* Le paquet de cartes : on tire celle du dessus, la suivante monte dessous à mesure. Lâchée assez loin, ou d'un
   geste vif, elle part avec l'élan du doigt ; sinon elle revient. Au début d'une partie, le paquet se mélange.
   Un jeu qui a un paquet écrit seulement :
     <div class="deck" data-self data-key="c12" data-edges="2">   la clé change avec la carte ; `edges` : les cartes
                                                                  qu'on devine dessous (2, 1 ou 0)
       <div class="tc" data-act="…" data-swipe-l="action" data-swipe-r="action">…la carte…</div>
       <template data-edges="2">…la carte d'après…</template>
     </div>
   puis appelle `throwCard()` ou `bringBack()` juste avant d'afficher une autre carte, et `deal(deck)` juste après.
   Au repos, il n'y a que la carte et la feuille de style ; tout le reste est une copie, retirée à la fin. */
import { Body, scene, still, turn, clamp, lerp, MS } from './motion.js';
import { pane, mute, skippable } from './scenes.js';
import { act, noClick } from './ui.js';
import { play, cue } from './sound.js';

/* ═══ Ce que décide le doigt ═══ */
const REACH = .26, FLICK = 360;   // part de la largeur à tirer, ou vitesse en px/s
const FAR = .62;                  // tirée d'autant de sa largeur, la carte a laissé toute la place à la suivante
/** À gauche la carte suit le doigt ; à droite rien ne part : elle résiste. */
export const follow = dx => (dx > 0 ? dx / 4 : dx);
const unfollow = x => (x > 0 ? x * 4 : x);
/** Le doigt se lève : 'l' (elle part), 'r' (la précédente revient), ou '' (elle reste). Repartir en sens inverse annule. */
export function verdict(dx, v, w) {
  const d = Math.abs(dx), along = dx < 0 ? -v : v;
  return along > -FLICK && (d > w * REACH || along > FLICK) ? (dx < 0 ? 'l' : 'r') : '';
}
/** L'élan du doigt au moment où il se lève, en px/s ; nul s'il s'était arrêté. */
export function speed(pts, now) {
  const b = pts[pts.length - 1], a = b && pts.find(p => b.t - p.t <= 100);
  return b && b.t > a.t && now - b.t < 80 ? (b.x - a.x) / (b.t - a.t) * 1000 : 0;
}

/* ═══ Les cartes les unes sous les autres ═══ */
const Y = [0, 7, 13, 18], K = [1, .955, .91, .87], SEEN = [1, 1, .75, 0];
const between = (list, s) => { const q = clamp(s, 0, list.length - 1), i = Math.min(list.length - 2, Math.floor(q)); return lerp(list[i], list[i + 1], q - i); };
/** Place d'une carte sous `s` autres. Les rangs 1 et 2 sont les bords dessinés au repos (.deck, styles.css). */
export const depth = s => ({ y: between(Y, s), k: between(K, s) });
/** Ce qu'on lit de la carte qui monte : rien tant qu'on ne l'a pas vraiment tirée. */
export const legible = t => clamp(t * 1.5 - .25);
/** Opacité du i-ième bord quand la carte du dessus est remplacée (t de 0 à 1) ; `was`, `now` : les bords visibles avant et après. */
export const edge = (i, t, was, now) => lerp(i > was ? 0 : SEEN[i], i === 1 ? 1 : i - 1 > now ? 0 : SEEN[i - 1], was ? t : clamp(t * 2.5));

const cardOf = deck => deck.querySelector(':scope > .tc');
const lean = x => `translateX(${x.toFixed(1)}px) rotate(${(x / 27).toFixed(2)}deg)`;
const under = s => { const { y, k } = depth(s); return `translateY(${y.toFixed(2)}px) scale(${k.toFixed(4)})`; };
/** L'ombre d'une carte soulevée : elle grandit à mesure qu'elle s'éloigne de sa place. */
const raise = card => { const e = pane('raise'); card.append(e); return x => { e.style.opacity = clamp(Math.abs(x) / 24).toFixed(2); }; };
const copyOf = el => { const c = el.cloneNode(true); [c, ...c.querySelectorAll('*')].forEach(mute); return c; };

let table = null;    // le paquet à l'écran : { deck, fit }
let pack = null;     // ce qui y bouge en ce moment
let hand = null;     // le doigt posé sur la carte
let coming = null;   // la suite du geste, à jouer sur le prochain affichage

/** Le paquet en mouvement : un calque dans le paquet, et la scène qui le fait bouger. */
class Pack {
  constructor(deck, cls) {
    if (pack) pack.end();
    pack = this;
    this.deck = deck;
    this.w = deck.clientWidth;
    this.layer = pane(cls);
    deck.classList.add('fx-deck');
    deck.append(this.layer);
  }
  /** `was`, `now` : { el, h, edges }, la carte du dessus et celle qui la remplace. */
  stack(was, now) {
    Object.assign(this, { was, now, grows: Math.abs(was.h - now.h) > .5, edges: [1, 2, 3].map(() => document.createElement('i')) });
    this.layer.prepend(...[...this.edges].reverse());
    now.el.classList.add('fx-up');
  }
  /** t = 0 : `was` est dessus ; t = 1 : `now` l'a remplacée. `n` : écart de celle-ci, si elle vient d'être lâchée. */
  draw(t, n = 0) {
    this.t = t;
    if (!this.now) return;   // la dernière carte : il n'y a rien dessous
    const { was, now } = this, h = lerp(was.h, now.h, clamp(t)), up = `${n ? `${lean(n)} ` : ''}${under(1 - t)}`;
    this.edges.forEach((e, i) => {
      e.style.transform = i ? under(i + 1 - t) : up;
      e.style.opacity = edge(i + 1, clamp(t), was.edges, now.edges).toFixed(3);
      if (this.grows) e.style.height = `${h.toFixed(1)}px`;
    });
    now.el.style.transform = up;
    now.el.style.opacity = legible(t).toFixed(3);
    if (!this.grows) return;
    // plus longue ou plus courte que l'ancienne : son bord du bas descend ou remonte en même temps
    now.el.style.transformOrigin = `50% ${h.toFixed(1)}px`;
    now.el.style.clipPath = now.h > h ? `inset(0 0 ${(now.h - h + 1).toFixed(1)}px 0 round 25px)` : '';
  }
  run(build) {
    const take = scene(t => { t.clean(() => { if (this.take === t) this.end(); }); this.take = t; build(t); });
    if (!take) this.end();
  }
  /** Un ressort l'amène jusqu'au bout, puis tout se range. */
  settle(goal, k, c, v) {
    this.run(t => {
      this.body.rest = () => t.finish();
      this.body.to(goal, k, c, v);
      t.over(1400);
    });
  }
  /** Le doigt la rattrape en route. Rend sa place. */
  grab() {
    const t = this.take;
    this.take = null;
    if (t) t.stop();
    return this.body.hold().x.x;
  }
  end() {
    if (this.over) return;
    this.over = true;
    if (pack === this) pack = null;
    if (this.body) this.body.hold();
    this.layer.remove();
    if (this.top) this.top.querySelectorAll('.raise').forEach(e => e.remove());
    this.deck.classList.remove('fx-deck');
    [this.top, this.now && this.now.el].forEach(e => {
      if (!e) return;
      e.classList.remove('fx-hand', 'fx-up');
      ['transform', 'transformOrigin', 'opacity', 'clipPath'].forEach(p => { e.style[p] = ''; });
    });
    if (this.take) this.take.stop();
  }
}

/** La carte du dessus est prise en main, à `x` de sa place : la suivante est posée dessous, prête à monter. */
function pick(deck, x = 0, n = 0) {
  const p = new Pack(deck, 'under'), top = p.top = cardOf(deck), next = deck.querySelector(':scope > template');
  if (next) {
    const el = copyOf(next.content.firstElementChild);
    p.layer.append(el);
    if (table.fit) table.fit(el);
    p.stack({ h: top.offsetHeight, edges: +deck.dataset.edges }, { el, h: el.offsetHeight, edges: +next.dataset.edges });
  }
  const shade = raise(top);
  top.classList.add('fx-hand');
  p.body = new Body({ x, n }, s => { top.style.transform = lean(s.x); shade(s.x); p.draw(clamp(-s.x / (p.w * FAR)), s.n); });
  return p;
}

/** Le geste, pour toutes les cartes [data-swipe-l]. */
export function installDeck(root) {
  /** Le paquet que tient ce doigt ; rien si l'écran a changé entre-temps. */
  const mine = h => {
    if (pack && !pack.deck.isConnected) pack.end();
    return pack && pack.top === h.card ? pack : null;
  };
  /** Met la carte sous le doigt. */
  const track = h => {
    cancelAnimationFrame(h.frame);
    h.frame = 0;
    const p = mine(h);
    if (p && h.on && hand === h) p.body.snap({ x: follow(h.d), n: 0 });
  };
  root.addEventListener('pointerdown', e => {
    const card = e.target.closest('[data-swipe-l]');
    if (!card || !e.isPrimary || e.button > 0 || e.target.closest('button, input, a, [data-hold]')) return;
    hand = { card, id: e.pointerId, x0: e.clientX, y0: e.clientY, from: 0, d: 0, on: false, pts: [] };
    if (mine(hand)) hand.from = unfollow(pack.grab());   // elle revenait à sa place
  });
  root.addEventListener('pointermove', e => {
    const h = hand;
    if (!h || e.pointerId !== h.id) return;
    if (!h.on) {
      const dx = Math.abs(e.clientX - h.x0), dy = Math.abs(e.clientY - h.y0);
      if (Math.max(dx, dy) < 6) return;
      if (dy > dx || !table || h.card.parentNode !== table.deck) { hand = null; if (mine(h)) pack.settle({ x: 0, n: 0 }, 260, 24); return; }   // c'est un défilement
      h.on = true;
      h.x0 += Math.sign(e.clientX - h.x0) * 6;   // sans rattraper d'un coup ces premiers pixels
      if (!mine(h)) pick(table.deck);
      try { h.card.setPointerCapture(h.id); } catch (err) { /* pas de capture : tant pis */ }
    }
    if (!mine(h)) { hand = null; return; }   // l'écran a changé sous le doigt
    h.pts.push({ t: e.timeStamp, x: e.clientX });
    if (h.pts.length > 12) h.pts.shift();
    h.d = h.from + e.clientX - h.x0;
    // l'écran du doigt peut parler plus vite que l'image ne se dessine : une seule mise en place par image
    h.frame = h.frame || requestAnimationFrame(() => track(h));
  });
  const up = e => {
    const h = hand, p = h && e.pointerId === h.id ? mine(h) : null;
    if (!h || e.pointerId !== h.id) return;
    if (h.frame) track(h);
    hand = null;
    if (h.on) noClick();
    if (!p) return;
    const v = h.on ? speed(h.pts, e.timeStamp) : 0, way = h.on && e.type !== 'pointercancel' ? verdict(h.d, v, p.w) : '', go = way && h.card.dataset[way === 'l' ? 'swipeL' : 'swipeR'];
    p.v = v;
    if (go) act(go, h.card, e);
    if (!p.over) p.settle({ x: 0, n: 0 }, 260, 21, { x: follow(v) });   // rien de ce côté, ou trop court : elle revient
  };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  // un glisser-déposer natif (texte, image) couperait le geste
  root.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('[data-swipe-l]')) e.preventDefault(); });
}

/** La carte du dessus s'en va, avec l'élan du doigt s'il y en a un. À appeler juste avant d'afficher la suivante. */
export function throwCard() {
  play('carte');
  const deck = table && table.deck, card = deck && deck.isConnected && cardOf(deck), p = pack;
  if (!card || still()) return;
  const w = deck.clientWidth, r = deck.getBoundingClientRect(), held = p && p.top === card, x = held ? p.body.x.x : 0, pulled = x < -1;
  const box = pane('toss'), copy = copyOf(card), rising = p && p.now && p.now.el === card ? clamp(p.t) : 1;
  copy.classList.remove('fx-hand', 'fx-up');
  copy.style.cssText = '';
  copy.querySelectorAll('.raise').forEach(e => e.remove());
  const shade = raise(copy);
  if (rising < 1) [...copy.children].forEach(c => { c.style.opacity = legible(rising); });   // elle finissait d'arriver
  Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  box.append(copy);
  coming = { way: -1, t: held ? clamp(-x / (w * FAR)) : 0, h: card.offsetHeight, edges: +deck.dataset.edges, by: performance.now() + 400 };
  const v = Math.min((held && p.v) || 0, pulled ? -700 : -1150), far = Math.max(w * 1.6, r.right + w * .2);
  if (p) p.end();
  // une fois l'écran suivant affiché : elle passe par-dessus, même si c'est la fin de la partie
  queueMicrotask(() => scene(t => {
    document.body.append(box);
    const b = new Body({ x, y: 0, s: 1 - rising }, q => { copy.style.transform = `translateY(${q.y.toFixed(1)}px) ${lean(q.x)} ${under(q.s)}`; shade(q.x); if (q.x < -r.right - 40) t.finish(); });
    t.clean(() => { b.hold(); box.remove(); });
    b.rest = () => t.finish();
    b.to({ x: -far, y: -18, s: 0 }, 34, 10.5, { x: v, y: pulled ? 0 : -60 });
    t.over(1200);
  }));
}
/** La carte précédente revient se poser dessus. À appeler juste avant de l'afficher. */
export function bringBack() {
  play('carte', { rate: .88 });
  const p = pack;
  if (!table || !table.deck.isConnected || still()) return;
  coming = { way: 1, x: p && p.top ? p.body.x.x : 0, by: performance.now() + 400 };
  if (p) p.end();
}

/** Le paquet vient d'être affiché : il finit le geste en cours. `fit(carte)` : ajuste une carte à la place disponible ;
    `fresh` : la partie commence, on mélange, au bout de `wait` ms. */
export function deal(deck, { fit = null, fresh = false, wait = 0 } = {}) {
  const c = coming;
  coming = null;
  if (pack) pack.end();
  table = deck ? { deck, fit } : null;
  if (!deck || still()) return;
  if (fresh) shuffle(deck, wait);
  else if (c && performance.now() < c.by) {
    if (c.way > 0) { pick(deck, -deck.clientWidth * 1.15, c.x).settle({ x: 0, n: 0 }, 170, 22); return; }
    const p = new Pack(deck, 'under'), el = cardOf(deck);
    p.stack(c, { el, h: el.offsetHeight, edges: +deck.dataset.edges });
    p.body = new Body({ t: c.t }, s => p.draw(s.t));
    p.settle({ t: 1 }, 230, 26);
  }
}

/* ═══ Le début de partie ═══ Le paquet s'éloigne et se coupe en deux, les moitiés s'entremêlent, il revient,
   et la première carte se retourne. */
const TILT = [1.4, -1, .6, -1.6, 1, -.5, 0], MIX = 1120;
function shuffle(deck, wait) {
  const p = new Pack(deck, 'backs'), card = cardOf(deck), low = TILT.length - 1, shown = wait + MIX + 150;
  deck.prepend(p.layer);   // la première carte passera par-dessus
  p.hiding = true;
  p.run(t => {
    cue(t, wait + 230, 'melange');
    const backs = TILT.map((tilt, k) => {
      const b = document.createElement('i'), s = k % 2 ? -1 : 1, y = `calc(-25% + ${9 - 3 * k}px)`, from = (270 + 58 * k) / MIX;
      const rest = `translate(0%,${((low - k) * 2.2).toFixed(1)}px) rotate(0deg) scale(${(1 - (low - k) * .012).toFixed(3)})`;
      const side = `translate(${s * 26}%,${y}) rotate(${s * 4}deg) scale(.5)`, pile = `translate(0%,${y}) rotate(${tilt}deg) scale(.5)`;
      b.style.transform = rest;
      p.layer.append(b);
      t.play(b, [
        { transform: rest, easing: 'cubic-bezier(.3,0,.15,1)' },
        { transform: side, offset: .22, easing: 'linear' }, { transform: side, offset: from, easing: 'cubic-bezier(.4,0,.2,1)' },
        { transform: pile, offset: from + .16, easing: 'linear' }, { transform: pile, offset: .74, easing: 'cubic-bezier(.35,0,.15,1)' },
        { transform: rest }], { duration: MIX, delay: wait });
      return b;
    });
    turn(t, backs[low], card, { delay: shown - 190, lift: 10 });
    // elle s'ouvre, et le paquet retrouve dessous son allure de tous les jours ; ce qui le suit à l'écran l'attendait
    t.at(shown, () => { p.hiding = false; deck.classList.remove('fx-deck'); });
    t.play(p.layer, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: shown, fill: 'forwards' });
    for (let e = deck.nextElementSibling; e; e = e.nextElementSibling) t.play(e, [{ opacity: 0 }, { opacity: 1 }], { duration: MS.in, delay: shown + 120 });
    skippable(t, deck, shown);
  });
}
/** Le paquet se mélange encore : on passe à la première carte. Faux si elle est déjà là. */
export function reveal() {
  if (!pack || !pack.hiding) return false;
  pack.end();
  return true;
}
