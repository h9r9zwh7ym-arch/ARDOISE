/* Revenir en glissant depuis le bord gauche, comme partout sur iPhone. Le geste fait ce que fait la flèche en haut à
   gauche : l'écran suit le doigt, celui d'avant se découvre dessous. Lâché assez loin ou assez vite, on y est ; sinon
   l'écran revient à sa place, et rien n'a changé. */
import { scene, settleBig, lerp, clamp, S } from './motion.js';
import { shot } from './scenes.js';
import { noClick } from './ui.js';

const EDGE = 28;   // largeur de la zone de départ, en pixels
/** Le geste ramène-t-il en arrière ? `dx` : chemin fait ; `v` : vitesse au lâcher, en px/ms ; `w` : largeur de l'écran. */
export const goesBack = (dx, v, w) => dx > 30 && (v > .35 || (dx > w * .4 && v > -.2));

const right = x => ({ transform: `translateX(${x.toFixed(1)}px)` });

/** `preview(bouton)` : une image de l'écran d'avant, posée à l'écran ; `leave(bouton)` : on y va, sans animation.
    Seules deux images glissent, celle de l'écran quitté sur celle de l'écran d'avant : le vrai ne bouge jamais. */
export function installEdge(root, { preview, leave }) {
  let g = null;
  // l'écran d'avant est un peu en retrait et voilé : il rejoint sa place à mesure que l'autre s'en va
  const parts = ({ top, under, w }) => [[top, p => right(p * (w + 30))], [under, p => right(-w * .25 * (1 - p))], [under.firstChild, p => ({ opacity: (.5 + .5 * p).toFixed(3) })]];

  root.addEventListener('touchstart', e => {
    if (g) { if (g.under) end(false); g = null; return; }   // un deuxième doigt : on renonce
    const t = e.touches[0], btn = root.querySelector('.app > .topbar > .icon-btn[data-act="go"]:first-child');
    // une carte à lancer garde son propre geste
    if (e.touches.length > 1 || t.clientX > EDGE || !btn || root.body.classList.contains('locked') || !e.target.closest('.app') || e.target.closest('[data-swipe-l]')) return;
    g = { x: t.clientX, y: t.clientY, btn, w: innerWidth, dx: 0, v: 0, at: e.timeStamp, under: null };
  }, { passive: true });

  root.addEventListener('touchmove', e => {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = Math.abs(t.clientY - g.y);
    if (!g.under) {
      if (Math.max(Math.abs(dx), dy) < 8) return;
      if (dx <= dy || !e.cancelable) { g = null; return; }   // on fait défiler la page
      settleBig();
      const under = preview(g.btn);
      if (!under) { g = null; return; }
      Object.assign(g, { under, top: shot() });
      under.classList.add('below');
      g.top.classList.add('top', 'pulled');
      noClick(true);
    }
    e.preventDefault();
    const x = clamp(dx, 0, g.w), ms = Math.max(1, e.timeStamp - g.at);
    g.v = lerp(g.v, (x - g.dx) / ms, .6); g.dx = x; g.at = e.timeStamp;
    parts(g).forEach(([el, at]) => Object.assign(el.style, at(x / (g.w + 30))));
  }, { passive: false });

  /** `ok` : l'écran d'avant est tout de suite là, dessous, et répond ; les images finissent de glisser. */
  function end(ok) {
    const { under, top, btn, dx, w } = g, p0 = dx / (w + 30), list = parts(g);
    g = null;
    noClick();
    if (ok) leave(btn);
    const done = () => { top.remove(); under.remove(); };
    if (!scene(t => {
      t.clean(done);
      list.forEach(([el, at]) => t.spring(el, ok ? S.repli : S.souple, p => at(clamp(lerp(p0, ok ? 1 : 0, p))), 0, 'both'));
    }, { big: true })) done();
  }
  root.addEventListener('touchend', e => {
    if (!g) return;
    if (!g.under) { g = null; return; }
    if (e.timeStamp - g.at > 90) g.v = 0;   // le doigt s'était arrêté
    end(goesBack(g.dx, g.v, g.w));
  });
  root.addEventListener('touchcancel', () => { if (g && g.under) end(false); g = null; });
}
