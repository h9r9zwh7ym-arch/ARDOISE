/* Le film de la partie : sur l'écran de fin, toute la partie se rejoue manche après manche. Les bâtons en sont la
   réglette : en y glissant le doigt, on remonte le temps. Au bout, ou dès qu'on passe à autre chose, le classement
   final est là, comme l'écran l'avait écrit. */
import { scene, still, rollAll, write, clamp, EASE } from './motion.js';
import { Board } from './board.js';
import { MAX, wideHtml, drawMark } from './tally.js';
import { ranking } from './scoring.js';
import { pane } from './scenes.js';
import { icon, page } from './ui.js';

/** Avec moins de manches, il n'y a rien à raconter ; au-delà de MAX, les bâtons ne se comptent plus. */
export const FROM = 3;
/** Le temps de chaque manche : six secondes en tout ; une partie courte va moins vite, une très longue reste lisible. */
export const beat = n => (n <= 10 ? 560 : Math.max(180, 6000 / n));
/** Le classement avant la première manche, puis après chacune ; le dernier est celui de l'écran de fin. */
export const frames = (mod, game) => Array.from({ length: game.rounds.length + 1 }, (_, k) =>
  ranking(mod, k < game.rounds.length ? { ...game, status: 'playing', cur: k } : game));
/** Le bâton le plus proche du doigt. */
export const nearest = (xs, x) => xs.reduce((best, v, k) => (Math.abs(v - x) < Math.abs(xs[best] - x) ? k : best), 0);

/** La réglette et son bouton, sous le classement. `word` : comment ce jeu appelle une manche. */
export const filmHtml = (n, word) => (n < FROM || n > MAX || still() ? '' : `<section class="film">${wideHtml(n, word)}
    <p class="hint">Glissez sur les bâtons pour remonter le temps.</p>
    <button class="btn btn-secondary" data-act="film">${icon('again', 20)} Revoir la partie</button></section>`);

/** `source()` : ce que montre l'écran de fin, { frames, names, word } et comment il écrit ses nombres (voir Board) ; ou null. */
export function installFilm(root, source) {
  let on = null;   // le film ouvert : la manche montrée, et de quoi en montrer une autre

  function open() {
    if (on) return on;
    const strip = root.querySelector('[data-film]'), card = root.querySelector('.card.rank'), src = strip && card && source();
    if (src) scene(t => {
      const { frames: f, names, word, ...fmt } = src, n = f.length - 1, marks = [...strip.querySelectorAll('.mark')];
      const head = card.parentElement.querySelector('.section-h'), title = pane('film-k label'), tw = card.style.getPropertyValue('--tw');
      const board = new Board(card, fmt), me = { t, f, n, k: n, board, strip, marks, head, title, timer: 0, fade: [] };
      const says = k => { strip.setAttribute('aria-valuenow', k); strip.setAttribute('aria-valuetext', `${word} ${k}${fmt.crown ? `, ${f[k].filter(r => r.rank === 1).map(r => names[r.i]).join(' et ')} en tête` : ''}`); };
      t.clean(() => {
        clearTimeout(me.timer);
        on = null;
        board.close();
        card.style.setProperty('--tw', tw);
        if (title.lastElementChild) write(title.lastElementChild, '');   // s'il défilait, il s'arrête
        title.remove();
        head.classList.remove('fx-film');
        marks.forEach(m => { m.style.opacity = ''; });
        strip.setAttribute('aria-valuenow', n);
        strip.setAttribute('aria-valuetext', `${word} ${n}`);
      });
      // un total du milieu de partie peut être plus long que ceux de la fin
      card.style.setProperty('--tw', Math.max(+tw, ...f.flat().map(r => fmt.num(r.total).length)));
      board.set(f[n]);
      title.innerHTML = `${word} <span>${n}</span>`;
      head.append(title);
      head.classList.add('fx-film');
      t.play(title, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE.in });
      t.hold();
      me.says = says;
      on = me;
    }, { big: true });
    return on;
  }
  /** Montre la partie après la manche `k` (0 : avant la première). `draw` : son bâton se trace. */
  function show(k, draw) {
    const c = on;
    if (k === c.k) return;
    rollAll([{ el: c.title.lastElementChild, to: String(k || 1), up: k > c.k, short: true, ms: 240, step: 0 }]);
    c.marks.forEach((m, j) => { m.style.opacity = j < k ? '' : 0; });
    if (draw) drawMark(c.t, c.strip, k - 1, 0, .5);
    c.board.jump(c.f[k], { start: !k });
    c.says(k || 1);
    c.k = k;
  }
  /** Reprend la main sur le film : plus rien n'avance tout seul. */
  const grab = () => { clearTimeout(on.timer); on.fade.splice(0).forEach(a => a.cancel()); on.t.hold(); };
  const later = (ms, fn) => { const { t } = on; on.timer = setTimeout(() => { try { fn(); } catch (e) { console.error('Film arrêté', e); t.stop(); } }, ms); };
  /** Revenu à la dernière manche : c'est de nouveau le classement. */
  function rest(ms) {
    if (!on || on.k < on.n) return;
    const own = on.head.firstElementChild, shown = opacity => ({ opacity, visibility: 'visible' });
    on.fade.push(on.t.play(on.title, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: ms - 300, fill: 'both' }),
      on.t.play(own, [shown(0), shown(1)], { duration: 180, delay: ms - 180, fill: 'both' }));
    on.t.release(ms);
  }
  function play() {
    const c = open();
    if (!c) return;
    grab();
    const top = c.head.getBoundingClientRect().top - document.querySelector('.app .topbar').offsetHeight - 8;
    if (top < 0) page().scrollBy({ top, behavior: 'smooth' });
    show(0);   // on rembobine
    const step = () => {
      show(c.k + 1, true);
      later(beat(c.n), c.k < c.n ? step : () => { c.board.hop(c.t); rest(760); });
    };
    later(480, step);
  }

  /* Le doigt sur la réglette. Un geste qui part vers le haut ou le bas fait défiler la page, sans toucher au film. */
  let hand = null;
  function aim(x) {
    if (!hand.on) {
      hand.was = on ? on.k : null;
      if (!open()) return;
      grab();
      hand.on = true;
      hand.xs = on.marks.map((m, k) => { const r = m.getBoundingClientRect(); return k % 5 === 4 ? r.right : (r.left + r.right) / 2; });   // l'ocre est au bout de son paquet
    }
    if (on) show(nearest(hand.xs, x) + 1);
  }
  const mine = e => hand && e.pointerId === hand.id;
  root.addEventListener('pointerdown', e => {
    const strip = e.target.closest('[data-film]');
    if (!strip || e.button > 0 || (hand && hand.strip.isConnected)) return;
    if (hand) clearTimeout(hand.wait);
    const me = { id: e.pointerId, strip, x: e.clientX, y: e.clientY, on: false, was: null };
    me.wait = setTimeout(() => { if (hand === me) aim(me.x); }, 110);   // un doigt posé, sans bouger
    hand = me;
    try { strip.setPointerCapture(e.pointerId); } catch (err) { /* sans capture, le geste reste possible */ }
  });
  root.addEventListener('pointermove', e => {
    if (!mine(e)) return;
    const dx = Math.abs(e.clientX - hand.x);
    if (hand.on || (dx > 4 && dx > Math.abs(e.clientY - hand.y))) aim(e.clientX);
  });
  const lift = drop => e => {
    if (!mine(e)) return;
    clearTimeout(hand.wait);
    drop(e);
    hand = null;
  };
  root.addEventListener('pointerup', lift(e => { aim(e.clientX); rest(700); }));
  // finalement, la page défile : on remet ce qui était montré
  root.addEventListener('pointercancel', lift(() => { if (hand.on && on) { show(hand.was ?? on.n); rest(500); } }));
  // toucher autre chose (le menu, une manche à modifier) : il file à la fin
  document.addEventListener('click', e => {
    if (!on || !e.target.closest('[data-act]') || e.target.closest('.film')) return;
    grab();
    show(on.n);
    rest(500);
  });
  root.addEventListener('keydown', e => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -MAX, End: MAX }[e.key];
    if (!by || !e.target.closest('[data-film]') || !open()) return;
    e.preventDefault();
    grab();
    show(clamp(on.k + by, 1, on.n));
    rest(700);
  });
  return { play };
}
