/* Le verre sous le doigt. Les boutons gonflent quand on appuie, les ronds s'étirent vers le doigt, puis tous reviennent
   avec un rebond ; la goutte de la barre d'onglets se tire d'un onglet à l'autre. L'aspect du verre est dans styles.css.
   Rien ne tourne : le doigt posé, c'est une transition ; levé, une seule animation, qui survit à un écran redessiné. */
import { still, spring, clamp } from './motion.js';

const ROUND = '.topbar .icon-btn, .sh-hd .icon-btn, .step-b', SEL = '.btn, .icon-btn, .step-b, .chip, .kp-k, .toast-act';
const back = spring(420, 18), rebounds = new WeakMap();

/** De combien un bouton gonfle : 8 px de large et 6 de haut au plus ; un rond suit aussi le doigt, avec une résistance. */
export function swell(w, h, dx = 0, dy = 0, round = false) {
  const sx = 1 + Math.min(.14, 8 / w), sy = 1 + Math.min(.14, 6 / h);
  if (!round) return { sx, sy, x: 0, y: 0 };
  const pull = d => 12 * d / (Math.abs(d) + 60), x = pull(dx), y = pull(dy), X = Math.abs(x), Y = Math.abs(y);
  return { sx: sx + .015 * (X - Y * .5), sy: sy + .015 * (Y - X * .5), x, y };
}
/** L'onglet sous le doigt, entre 0 et n − 1, avec ses décimales. */
export const tabAt = (x, left, width, n) => clamp((x - left) / width * n - .5, 0, n - 1);
const css = (s, k = 1) => `translate(${(s.x * k).toFixed(2)}px, ${(s.y * k).toFixed(2)}px) scale(${(1 + (s.sx - 1) * k).toFixed(4)}, ${(1 + (s.sy - 1) * k).toFixed(4)})`;

function installPress(root) {
  let p = null;
  const hold = (dx, dy) => { p.s = swell(p.w, p.h, dx, dy, p.round); p.el.style.setProperty('--press', css(p.s)); };
  const release = () => {
    if (!p) return;
    const { el, s } = p, from = getComputedStyle(el).transform;
    p = null;
    el.classList.remove('fx-press');
    ['--press', '--px', '--py'].forEach(k => el.style.removeProperty(k));
    if (!el.getAttribute('style')) el.removeAttribute('style');
    // un toucher bref gonfle quand même : il finit de monter avant de revenir
    const frames = [{ transform: from, offset: 0 }];
    for (let i = 0; i <= 28; i++) frames.push({ transform: css(s, 1 - back.at(i / 28)), offset: .1 + .9 * i / 28 });
    try { rebounds.set(el, el.animate(frames, { duration: back.ms / .9 })); } catch (e) { /* l'effet est un plus */ }
  };
  root.addEventListener('pointerdown', e => {
    release();
    const el = e.button > 0 || still() ? null : e.target.closest(SEL);
    if (!el || el.disabled || el.closest('[data-fx]')) return;
    const old = rebounds.get(el); if (old) old.cancel();
    const r = el.getBoundingClientRect();
    p = { el, w: r.width, h: r.height, x: e.clientX, y: e.clientY, round: el.matches(ROUND) };
    el.style.setProperty('--px', `${Math.round(e.clientX - r.left)}px`); el.style.setProperty('--py', `${Math.round(e.clientY - r.top)}px`);
    hold(0, 0);
    el.classList.add('fx-press');
  }, { passive: true });
  root.addEventListener('pointermove', e => { if (p && p.round) hold(e.clientX - p.x, e.clientY - p.y); }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(t => root.addEventListener(t, release, { passive: true }));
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
