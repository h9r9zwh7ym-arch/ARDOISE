/* Le verre sous le doigt. Les boutons gonflent quand on appuie, ceux du haut s'étirent vers le doigt, puis tous reviennent
   avec un rebond ; la goutte de la barre des menus se soulève, s'étire et se tire d'un onglet à l'autre. L'aspect du verre est dans styles.css.
   Doigt posé : un ressort calculé image par image, qui garde son élan quand le doigt bouge. Doigt levé : le même ressort,
   calculé d'avance et confié au navigateur, pour rester fluide pendant que l'écran se met à jour. Rien ne tourne ensuite. */
import { still, clamp } from './motion.js';

const ROUND = '.topbar .icon-btn, .sh-hd .icon-btn', SEL = '.btn, .icon-btn, .step-b, .chip, .kp-k, .toast-act';
const REST = [1, 1, 0, 0], IN = [900, 50], OUT = [420, 26], FRAME = 1000 / 60, RISE = 110;   // [raideur, frein] ; ms

/** De combien un bouton gonfle : 8 px de large et 6 de haut au plus ; un rond suit aussi le doigt, avec une résistance.
    Renvoie [largeur, hauteur, x, y]. */
export function swell(w, h, dx = 0, dy = 0, round = false) {
  const sx = 1 + Math.min(.1, 8 / w), sy = 1 + Math.min(.1, 6 / h);
  if (!round) return [sx, sy, 0, 0];
  const pull = d => 12 * d / (Math.abs(d) + 60), x = pull(dx), y = pull(dy), X = Math.abs(x), Y = Math.abs(y);
  return [sx + .015 * (X - Y * .5), sy + .015 * (Y - X * .5), x, y];
}
/** Un pas de ressort : `p` et `v` avancent de `ms` vers `to`. */
function step(p, v, to, [k, c], ms) {
  const n = Math.max(1, Math.ceil(ms / 4)), h = ms / n / 1000;
  for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { v[i] += (k * (to[i] - p[i]) - c * v[i]) * h; p[i] += v[i] * h; }
}
/** Le retour, image par image, depuis la forme et l'élan du moment. Un toucher bref finit de gonfler (`rise` ms) avant. */
export function rebound(p, v, peak, rise = 0) {
  p = [...p]; v = [...v];
  const frames = [{ p: [...p], v: [...v] }];
  for (let ms = 0; ms < rise + 420; ms += FRAME) {
    if (ms < rise) step(p, v, peak, IN, FRAME); else step(p, v, REST, OUT, FRAME);
    frames.push({ p: [...p], v: [...v] });
  }
  frames.push({ p: [...REST], v: [0, 0, 0, 0] });
  return frames;
}
/** L'onglet sous le doigt, entre 0 et n − 1, avec ses décimales. */
export const tabAt = (x, left, width, n) => clamp((x - left) / width * n - .5, 0, n - 1);
const css = p => `translate(${p[2].toFixed(2)}px, ${p[3].toFixed(2)}px) scale(${p[0].toFixed(4)}, ${p[1].toFixed(4)})`;

function installPress(root) {
  const going = new WeakMap();   // les rebonds en cours
  let g = null;
  const tidy = el => { el.classList.remove('fx-press', 'fx-lit'); el.style.transform = ''; ['--px', '--py'].forEach(k => el.style.removeProperty(k)); if (!el.getAttribute('style')) el.removeAttribute('style'); };

  function start() {
    const { el } = g, old = going.get(el);
    g.on = true; g.t0 = g.seen = performance.now();
    if (old) {   // touché pendant le rebond : on repart de là où il en est
      const f = old.frames[Math.min(old.frames.length - 1, Math.round((old.anim.currentTime || 0) / FRAME))];
      g.p = [...f.p]; g.v = [...f.v];
      going.delete(el); old.anim.onfinish = null; old.anim.cancel();
    }
    el.classList.add('fx-press', 'fx-lit');
    el.style.setProperty('--px', `${Math.round(g.x - g.left)}px`); el.style.setProperty('--py', `${Math.round(g.y - g.top)}px`);
    el.style.transform = css(g.p);
    const me = g, turn = t => {
      if (g !== me) return;
      step(me.p, me.v, me.to, IN, clamp(t - me.seen, 0, 34));
      me.seen = Math.max(me.seen, t);
      el.style.transform = css(me.p);
      // arrivé et immobile : plus rien à calculer tant que le doigt ne bouge pas
      me.raf = me.v.every(v => Math.abs(v) < .02) && me.p.every((p, i) => Math.abs(p - me.to[i]) < .002) ? 0 : requestAnimationFrame(turn);
    };
    g.turn = turn;
    g.raf = requestAnimationFrame(turn);
  }
  function release(tap) {
    if (!g) return;
    clearTimeout(g.wait);
    if (!g.on) { if (!tap) { g = null; return; } start(); }   // la page défilait : le bouton n'a pas bougé
    const { el, p, v, to, t0, raf } = g;
    g = null;
    cancelAnimationFrame(raf);
    el.classList.remove('fx-lit');
    const frames = rebound(p, v, to, tap ? Math.max(0, RISE - (performance.now() - t0)) : 0);
    try {
      const anim = el.animate(frames.map(f => ({ transform: css(f.p) })), { duration: (frames.length - 1) * FRAME });
      el.style.transform = '';
      going.set(el, { anim, frames });
      anim.onfinish = () => { going.delete(el); tidy(el); };
    } catch (e) { tidy(el); }   // l'effet est un plus
  }
  root.addEventListener('pointerdown', e => {
    release(false);
    const el = e.button > 0 || still() ? null : e.target.closest(SEL);
    if (!el || el.disabled || el.closest('[data-fx]')) return;
    const r = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, round = el.matches(ROUND);
    g = { el, w, h, round, x: e.clientX, y: e.clientY, left: r.left, top: r.top, to: swell(w, h), p: [...REST], v: [0, 0, 0, 0], on: false, raf: 0, wait: 0 };
    // dans ce qui défile, on attend de savoir si c'est un appui ou un défilement
    if (el.closest('.view, .sh-body') && !going.has(el)) g.wait = setTimeout(start, 70); else start();
  }, { passive: true });
  root.addEventListener('pointermove', e => {
    if (!g || !g.round || !g.on) return;
    g.to = swell(g.w, g.h, e.clientX - g.x, e.clientY - g.y, true);
    if (!g.raf) { g.seen = performance.now(); g.raf = requestAnimationFrame(g.turn); }
  }, { passive: true });
  root.addEventListener('pointerup', () => release(true), { passive: true });
  root.addEventListener('pointercancel', () => release(false), { passive: true });
}

/* La goutte de la barre des menus. Posée, c'est une pastille ; sous le doigt, elle se soulève en loupe de verre qui déborde
   de la barre, file vers l'onglet touché en s'étirant avec la vitesse, le dépasse un peu, puis se tasse et se repose.
   Tirée, elle suit le doigt ; au bout, c'est la barre entière qui résiste. Trois ressorts, arrêtés dès que tout est posé. */
/** La forme de la goutte : `lift`, de 0 (posée) à 1 (soulevée) ; `pull`, son étirement (négatif : elle se tasse). Renvoie [largeur, hauteur]. */
export const dropShape = (lift, pull) => [(1 + .06 * lift) * (1 + pull), (1 + .2 * lift) * (1 - .55 * pull)];
/** La place de la goutte dans une barre large de `W` : [gauche, droite, hauteur]. Elle bute contre les bouts de la barre : là, elle
    s'écrase et gonfle en hauteur, sans jamais sortir de l'écran. */
export function dropBox(x, lift, pull, W, n, wall = 0) {
  const w = (W - 8) / n, c = 4 + w * (x + .5), [sx, sy] = dropShape(lift, pull);
  const L = Math.max(-wall, c - w * sx / 2), R = Math.min(W + wall, c + w * sx / 2);
  return [L, R, sy * (1 + .35 * Math.max(0, 1 - (R - L) / (w * sx)))];
}
/** Le verre : ce qui passe dessous est grossi au centre et se courbe au bord, qui laisse voir un peu de ce qui est dehors.
    La loupe est faite de tranches verticales ; chacune montre [s0, s1] de la barre, étiré de `sx` et décalé de `tx`, haut de `sy`. */
export function lensStrips(L, R, lift, n = 6) {
  const c = (L + R) / 2, H = (R - L) / 2, E = Math.min(26, H - 1), zoom = 1 + .14 * lift, q = r => Math.max(0, (Math.abs(r) - H + E) / E);
  const src = r => r / zoom + Math.sign(r) * 15 * lift * q(r) ** 2, cuts = [];
  for (let j = 0; j <= n; j++) cuts.push(-H + E * j / n);
  for (let j = n; j >= 0; j--) cuts.push(H - E * j / n);
  return cuts.slice(1).map((r1, j) => {
    const r0 = cuts[j], a = src(r0), b = src(r1), sx = (r1 - r0) / (b - a);
    return { s0: c + a, s1: c + b, sx, tx: c + r0 - sx * (c + a), sy: 1 + .14 * lift * (1 - q((r0 + r1) / 2) ** 2) };
  });
}
/** Ce que la barre cède quand on tire au-delà du dernier onglet : 5 px au plus. */
export const give = d => 5 * d / (Math.abs(d) + 90);
/** Un ressort simple { p, v } qui avance de `ms` vers `to`. */
export function spring1(s, to, k, c, ms) {
  const n = Math.max(1, Math.ceil(ms / 4)), h = ms / n / 1000;
  for (let j = 0; j < n; j++) { s.v += (k * (to - s.p) - c * s.v) * h; s.p += s.v * h; }
}
let tabTo = null;
/** L'onglet choisi a changé. `jump` : la barre n'était pas à l'écran, la goutte est déjà en place. */
export const chooseTab = (i, jump) => { if (tabTo) tabTo(i, jump); };

function installTabs(root, bar, choose) {
  const drop = bar.querySelector('.tab-ind'), tabs = [...bar.querySelectorAll('.tab')];
  const x = { p: 0, v: 0 }, lift = { p: 0, v: 0 }, pull = { p: 0, v: 0 }, side = { p: 0, v: 0 };
  let g = null, now = 0, to = 0, up = 0, lean = 0, raf = 0, seen = 0, drops = 0, lens = null, W = 0, T = 0;

  /** La loupe n'existe que le temps du geste : des copies muettes des onglets, une par tranche. */
  function glaze() {
    W = bar.offsetWidth; T = bar.offsetHeight;
    lens = document.createElement('span');
    lens.className = 'tab-lens'; lens.setAttribute('aria-hidden', 'true');
    const one = document.createElement('span');
    one.className = 'tab-copy';
    tabs.forEach(t => { const c = document.createElement('span'); c.className = 'tab-x'; c.append(t.firstElementChild.cloneNode(true)); one.append(c); });
    lensStrips(0, 100, 1).forEach(() => lens.append(one.cloneNode(true)));
    bar.append(lens);
    mark();
  }
  const mark = () => { if (lens) [...lens.children].forEach(s => [...s.children].forEach((c, i) => c.classList.toggle('on', tabs[i].classList.contains('on')))); };

  function draw() {
    if (!lens) glaze();
    const l = clamp(lift.p, 0, 1.15), [L, R, h] = dropBox(x.p, lift.p, pull.p, W, tabs.length), tw = (W - 8) / tabs.length, w = (R - L) / tw, px = v => `${v.toFixed(2)}px`;
    const edge = (T - (T - 8) * h) / 2, inner = tw / 2, rad = (T - 8) / 2;
    drop.style.transform = `translateX(${px((L + R) / 2 - 4 - inner)})`;
    lens.style.clipPath = `inset(${px(edge)} ${px(W - R)} ${px(edge)} ${px(L)} round ${px(rad * w)} / ${px(rad * h)})`;
    lensStrips(L, R, l).forEach((s, i) => {
      const e = lens.children[i].style;
      e.clipPath = `inset(-20px ${px(W - s.s1 - .3)} -20px ${px(s.s0 - .3)})`;   // un rien de recouvrement : pas de fente entre deux tranches
      e.transform = `matrix(${s.sx.toFixed(4)}, 0, 0, ${s.sy.toFixed(4)}, ${s.tx.toFixed(2)}, ${(T / 2 * (1 - s.sy)).toFixed(2)})`;
    });
    // les vrais onglets ne se voient qu'autour de la loupe ; le bouton, lui, reste entier sous le doigt
    tabs.forEach((t, i) => {
      const a = 4 + tw * i, left = (L + R) / 2 > a + inner;
      t.firstElementChild.style.clipPath = left ? `inset(0 ${px(clamp(a + tw - L, 0, tw))} 0 0)` : `inset(0 0 0 ${px(clamp(R - a, 0, tw))})`;
    });
    drop.style.setProperty('--drop-w', w.toFixed(4)); drop.style.setProperty('--drop-h', h.toFixed(4)); drop.style.setProperty('--drop-l', clamp(lift.p, 0, 1).toFixed(3));
    bar.style.transform = `translateX(${side.p.toFixed(2)}px) scale(${(1 + .018 * lift.p).toFixed(4)})`;
  }
  function rest() {
    raf = 0;
    [[x, to], [lift, 0], [pull, 0], [side, 0]].forEach(([s, p]) => { s.p = p; s.v = 0; });
    ['transform', '--drop-w', '--drop-h', '--drop-l'].forEach(k => drop.style.removeProperty(k));
    bar.style.removeProperty('transform');
    tabs.forEach(t => t.firstElementChild.removeAttribute('style'));
    if (lens) { lens.remove(); lens = null; }
  }
  function turn(t) {
    const ms = clamp(t - seen, 0, 34), drag = g && g.moved;
    seen = Math.max(seen, t);
    spring1(x, to, drag ? 900 : 300, drag ? 50 : 23, ms);
    spring1(lift, up, 400, 21, ms);
    spring1(pull, clamp(Math.abs(x.v) * .045, 0, .3), 520, 20, ms);
    spring1(side, lean, 420, 22, ms);
    const calm = (s, p, e) => Math.abs(s.p - p) < e && Math.abs(s.v) < e * 12;
    if (!g && !up && calm(x, to, .001) && calm(lift, 0, .004) && calm(pull, 0, .002) && calm(side, 0, .05)) { rest(); return; }
    draw();
    // doigt posé et tout immobile : plus rien à calculer tant qu'il ne bouge pas
    raf = calm(x, to, .001) && calm(lift, up, .004) && calm(pull, 0, .002) && calm(side, lean, .05) ? 0 : requestAnimationFrame(turn);
  }
  const wake = () => { if (!raf) { seen = performance.now(); raf = requestAnimationFrame(turn); } };
  /** La goutte se repose ; un toucher bref la soulève quand même. */
  function lower() {
    clearTimeout(drops);
    drops = setTimeout(() => { up = 0; to = now; wake(); }, Math.max(60, 190 - (performance.now() - g.t0)));
    lean = 0; g = null;
    wake();
  }
  tabTo = (i, jump) => {
    now = i; mark();
    if (jump || still()) { cancelAnimationFrame(raf); clearTimeout(drops); up = lean = 0; to = i; g = null; rest(); return; }
    if (g || (to === i && !raf)) return;
    to = i; wake();
  };

  bar.addEventListener('pointerdown', e => {
    if (e.button > 0 || g) return;
    const a = tabs[0].getBoundingClientRect(), z = tabs[tabs.length - 1].getBoundingClientRect();
    clearTimeout(drops);
    g = { id: e.pointerId, x: e.clientX, left: a.left, width: z.right - a.left, at: 0, moved: false, t0: performance.now() };
    if (still()) return;
    up = 1; to = Math.round(tabAt(e.clientX, g.left, g.width, tabs.length));
    wake();
  });
  root.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id || (!g.moved && Math.abs(e.clientX - g.x) < 10)) return;
    g.moved = true; g.at = tabAt(e.clientX, g.left, g.width, tabs.length);
    if (still()) return;
    const half = g.width / tabs.length / 2, over = e.clientX - clamp(e.clientX, g.left + half, g.left + g.width - half);
    to = g.at; lean = give(over);
    wake();
  }, { passive: true });
  root.addEventListener('pointerup', e => {
    if (!g || e.pointerId !== g.id) return;
    const { moved, at } = g;
    if (moved) to = Math.round(at);
    if (still()) g = null; else lower();
    if (moved) choose(tabs[Math.round(at)]);
  });
  root.addEventListener('pointercancel', e => { if (!g || e.pointerId !== g.id) return; if (still()) g = null; else { to = now; lower(); } });
}

export function installGlass(root, choose) {
  installPress(root);
  const bar = root.getElementById('tabs');
  if (bar) installTabs(root, bar, choose);
}
