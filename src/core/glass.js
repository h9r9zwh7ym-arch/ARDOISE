/* Le verre sous le doigt. Les boutons gonflent quand on appuie, ceux du haut s'étirent vers le doigt, puis tous reviennent
   avec un rebond ; la goutte de la barre d'onglets se tire d'un onglet à l'autre. L'aspect du verre est dans styles.css.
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

/* La goutte : touchée, elle gonfle ; tirée, elle suit le doigt et se pose sous l'onglet où on la lâche. */
function installTabs(root, bar, choose) {
  const drop = bar.querySelector('.tab-ind'), tabs = [...bar.querySelectorAll('.tab')];
  let g = null;
  const end = () => { g = null; bar.classList.remove('held', 'drag'); drop.style.transform = ''; };
  bar.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    const a = tabs[0].getBoundingClientRect(), z = tabs[tabs.length - 1].getBoundingClientRect();
    g = { id: e.pointerId, x: e.clientX, left: a.left, width: z.right - a.left, at: 0, moved: false };
    if (!still()) bar.classList.add('held');
  });
  root.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id || (!g.moved && Math.abs(e.clientX - g.x) < 10)) return;
    g.moved = true; g.at = tabAt(e.clientX, g.left, g.width, tabs.length);
    bar.classList.add('drag');
    drop.style.transform = `translateX(${(g.at * 100).toFixed(1)}%)`;
  }, { passive: true });
  root.addEventListener('pointerup', e => {
    if (!g || e.pointerId !== g.id) return;
    const { moved, at } = g;
    end();
    if (moved) choose(tabs[Math.round(at)]);
  });
  root.addEventListener('pointercancel', () => { if (g) end(); });
}

export function installGlass(root, choose) {
  installPress(root);
  const bar = root.getElementById('tabs');
  if (bar) installTabs(root, bar, choose);
}
