/* Le mouvement d'Ardoise : des ressorts et quelques gestes (tracer, rouler, voyager…), sans bibliothèque.
   Toutes les vitesses de l'app sont ici ; les écrans et les jeux ne font qu'appeler ces gestes.
   Règle commune : l'écran est d'abord posé dans son état final, puis l'animation part de l'ancien état.
   On peut donc la couper à tout instant : tout est déjà à sa place. */

const screen = typeof window !== 'undefined' && typeof matchMedia === 'function';
const calm = screen ? matchMedia('(prefers-reduced-motion: reduce)') : null;
// ce qui bouge est placé avec `inset`, que Safari ne connaît que depuis iOS 14.5
const able = screen && typeof Element.prototype.animate === 'function' && CSS.supports('inset', '0');
/** Vrai si rien ne doit bouger : « Réduire les animations », ou navigateur trop ancien pour bien le faire. */
export const still = () => !able || calm.matches;

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
const now = () => performance.now();
/** Une étape qui échoue est signalée, et n'empêche pas les suivantes. */
const safely = fn => { try { fn(); } catch (e) { console.error('Animation abandonnée', e); } };

/* ═══ Les vitesses de l'app ═══ */
export const MS = { roll: 280, total: 600, mark: 210, cross: 250, out: 170, in: 280, swap: 300 };
export const EASE = {
  roll: 'cubic-bezier(.2,.9,.3,1.12)',    // un chiffre qu'on pousse du doigt : il dépasse à peine
  total: 'cubic-bezier(.2,.85,.25,1)',    // un total qui défile puis se pose
  mark: 'cubic-bezier(.45,0,.2,1)',       // un trait de craie
  cross: 'cubic-bezier(.5,0,.15,1)',      // le trait qui barre
  in: 'cubic-bezier(.2,.8,.2,1)'          // ce qui arrive à l'écran
};

/* ═══ Ressorts ═══ La courbe est calculée une fois, puis le navigateur la joue. */
export function spring(k, c) {
  const dt = 1 / 240, s = [0];
  let x = 0, v = 0;
  for (let i = 0; i < 480; i++) {
    v += (k * (1 - x) - c * v) * dt;
    x += v * dt;
    s.push(x);
    if (i > 24 && Math.abs(1 - x) < .002 && Math.abs(v) < .03) break;
  }
  const last = s.length - 1;
  s[last] = 1;
  return {
    ms: last * dt * 1000,
    at(p) { const f = clamp(p) * last, i = Math.floor(f); return i >= last ? 1 : lerp(s[i], s[i + 1], f - i); }
  };
}
export const S = {
  net: spring(520, 43),      // petites réponses : pastille, étiquette
  souple: spring(300, 27),   // un objet qui se pose
  ample: spring(190, 25.5),  // un écran, une carte entière
  repli: spring(297, 32),    // le même, qui se referme : un peu plus vite
  pose: spring(430, 17),     // la couronne qui retombe (elle rebondit une fois)
  lance: spring(150, 23),    // la carte qu'on lance et qui se retourne (0,6 s)
  rentre: spring(230, 28.5)  // la même, qui rentre dans la main
};

/* ═══ Une prise ═══ Tout ce qu'une scène joue, qu'on peut finir ou couper d'un coup. */
export class Take {
  constructor() { this.anims = []; this.cues = []; this.ends = []; this.cleans = []; this.live = true; this.held = false; this.end = 0; this.timer = 0; }
  /** La prise dure au moins jusque-là. */
  over(ms) { this.end = Math.max(this.end, now() + ms); }
  play(el, frames, opts) {
    const a = el.animate(frames, { fill: 'backwards', ...opts });
    this.anims.push(a);
    this.over((opts.delay || 0) + opts.duration);
    return a;
  }
  /** frame(p) donne le style quand p va de 0 à 1 (un ressort dépasse un peu 1 avant de se poser). */
  spring(el, sp, frame, delay = 0, fill = 'backwards') {
    const n = Math.ceil(sp.ms / 1000 * 60), f = [];
    for (let i = 0; i <= n; i++) f.push(frame(sp.at(i / n)));
    return this.play(el, f, { duration: sp.ms, delay, fill });
  }
  at(ms, fn) {
    const c = { ms, fn, done: false };
    c.id = setTimeout(() => this.cue(c), ms);
    this.cues.push(c);
    this.over(ms);
  }
  cue(c) {
    if (!this.live || c.done) return;
    c.done = true;
    clearTimeout(c.id);
    try { c.fn(); } catch (e) { console.error('Animation abandonnée', e); this.stop(); }
  }
  /** Une valeur qui avance image par image ; fn(1) est toujours appelé. */
  tick(delay, ms, fn) {
    let id = 0, t0 = 0, done = false;
    const f = t => {
      if (done || !this.live) return;
      t0 = t0 || t;
      const p = Math.min(1, (t - t0) / ms);
      done = p >= 1;
      fn(p);
      if (!done) id = requestAnimationFrame(f);
    };
    this.at(delay, () => { id = requestAnimationFrame(f); });
    this.over(delay + ms + 60);
    this.ends.push(() => { if (done) return; done = true; cancelAnimationFrame(id); fn(1); });
    this.cleans.push(() => { done = true; cancelAnimationFrame(id); });
  }
  /** Le ménage : fait une fois, que la prise aille au bout ou soit coupée. */
  clean(fn) { this.cleans.push(fn); }
  /** La prise attend, sans minuterie, jusqu'à release(ms) : elle dure alors encore `ms`. */
  hold() { this.held = true; clearTimeout(this.timer); }
  release(ms) { this.held = false; this.over(ms); this.arm(); }
  /** La prise se range d'elle-même quand tout est joué. */
  arm() {
    if (!this.live || this.held) return;
    const left = this.end - now();
    if (left <= 0) this.finish(); else this.timer = setTimeout(() => this.arm(), left + 20);
  }
  /** Passe tout de suite à la fin : les étapes restantes, dans l'ordre. */
  finish() {
    if (!this.live) return;
    for (let c; this.live && (c = this.cues.filter(x => !x.done).sort((a, b) => a.ms - b.ms)[0]);) this.cue(c);
    if (!this.live) return;   // une étape a échoué : tout est déjà rangé
    this.ends.forEach(safely);
    this.stop();
  }
  /** Coupe : plus rien ne se joue, l'écran est déjà dans son état final. */
  stop() {
    if (!this.live) return;
    this.live = false;
    clearTimeout(this.timer);
    this.cues.forEach(c => clearTimeout(c.id));
    this.anims.forEach(a => a.cancel());
    this.cleans.forEach(safely);
  }
}

/* ═══ Les scènes en cours ═══ */
const scenes = new Set(), rolling = new Map();
/** Joue une scène. Elle ne casse jamais l'écran : en cas d'erreur, l'écran est déjà complet.
    `big` : une grande scène (classement, duel…). Une seule à la fois, et l'écran ne change jamais sous elle. */
export function scene(build, { big = false } = {}) {
  if (still()) return null;
  if (big) settleBig();
  const t = new Take();
  t.big = big;
  scenes.add(t);
  t.clean(() => scenes.delete(t));
  try { build(t); } catch (e) { console.error('Animation abandonnée', e); t.stop(); return null; }
  t.arm();
  return t;
}
/** Termine la grande scène en cours, avant que l'écran soit mis à jour. */
export const settleBig = () => [...scenes].forEach(t => { if (t.big) t.finish(); });
/** Termine tout ce qui bouge (écran quitté, app en arrière-plan). */
export function settle() {
  for (let k = 0; k < 4 && scenes.size; k++) [...scenes].forEach(t => t.finish());   // une dernière étape peut en lancer une autre
  [...rolling.values()].forEach(r => r.end());
}

/* ═══ Corps à ressort ═══ Pour ce qui change d'avis en route : une ligne du classement, une carte lancée.
   Une seule boucle, qui s'arrête dès que tout est posé. */
const awake = new Set();
let frame = 0, last = 0;
function loop(t) {
  const dt = last ? Math.min(.034, (t - last) / 1000) : 1 / 60;
  last = t;
  awake.forEach(b => { if (b.step(dt)) { awake.delete(b); if (b.rest) b.rest(); } });
  frame = awake.size ? requestAnimationFrame(loop) : 0;
}
export class Body {
  constructor(at, draw) {
    this.x = { ...at }; this.goal = { ...at }; this.v = {}; this.draw = draw; this.k = 200; this.c = 24; this.rest = null;
    for (const p in at) this.v[p] = 0;
    draw(this.x);
  }
  to(goal, k, c, v) {
    Object.assign(this.goal, goal);
    if (k) { this.k = k; this.c = c; }
    if (v) Object.assign(this.v, v);
    if (still()) { this.snap(); if (this.rest) this.rest(); return this; }
    awake.add(this);
    if (!frame) { last = 0; frame = requestAnimationFrame(loop); }
    return this;
  }
  snap(goal) {
    if (goal) Object.assign(this.goal, goal);
    for (const p in this.goal) { this.x[p] = this.goal[p]; this.v[p] = 0; }
    awake.delete(this);
    this.draw(this.x);
    return this;
  }
  hold() { awake.delete(this); for (const p in this.v) this.v[p] = 0; return this; }
  step(dt) {
    let rest = true;
    for (const p in this.goal) {
      const eps = p === 'x' || p === 'y' ? .08 : .002, h = dt / 4;
      for (let i = 0; i < 4; i++) {
        this.v[p] += (this.k * (this.goal[p] - this.x[p]) - this.c * this.v[p]) * h;
        this.x[p] += this.v[p] * h;
      }
      if (Math.abs(this.goal[p] - this.x[p]) < eps && Math.abs(this.v[p]) < eps * 12) { this.x[p] = this.goal[p]; this.v[p] = 0; } else rest = false;
    }
    this.draw(this.x);
    return rest;
  }
}

/* ═══ Rouler ═══ Les chiffres défilent dans le sens du changement. Le vrai texte est écrit tout de suite ;
   par-dessus, une copie muette fait défiler les chiffres, puis s'efface. */
const LH = 1.2, digit = c => c >= '0' && c <= '9';
const parts = s => { const i = s.indexOf(','); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i)]; };

/** La valeur d'un nombre écrit à la française, ou null. */
export function valueOf(text) {
  const v = parseFloat(String(text).replace('−', '-').replace('±', '').replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

/** Ce que fait chaque chiffre pour passer de `from` à `to`, les unités restant sous les unités. */
export function rollCells(from, to, { up = true, short = false } = {}) {
  const [ai, ad] = parts(from), [bi, bd] = parts(to), n = Math.max(ai.length, bi.length), m = Math.max(ad.length, bd.length);
  const A = ai.padStart(n) + ad.padEnd(m), B = bi.padStart(n) + bd.padEnd(m);
  return [...B].map((b, i) => {
    const a = A[i], seq = [a];
    if (a !== b && !short && digit(a) && digit(b)) for (let d = +a; d !== +b;) { d = (d + (up ? 1 : 9)) % 10; seq.push(String(d)); }
    else if (a !== b) seq.push(b);
    return { a, b, seq };
  });
}

const textNode = el => {
  const t = el.firstChild;
  return t && t.nodeType === 3 ? t : el.insertBefore(document.createTextNode(''), t);
};
/** Le nombre écrit dans un élément, même pendant qu'il défile. */
export const rolled = el => (el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.data : '');
/** Écrit un nombre d'un coup ; s'il défilait, il s'arrête. */
export const write = (el, text) => { const r = rolling.get(el); if (r) r.end(); textNode(el).data = text; };

/** Place de chaque caractère ; `units` : bord droit du chiffre des unités ; `zoom` : l'échelle à laquelle l'élément est montré. */
function boxes(el, zoom) {
  const t = textNode(el), g = document.createRange(), list = [];
  for (let i = 0; i < t.data.length; i++) { g.setStart(t, i); g.setEnd(t, i + 1); const r = g.getBoundingClientRect(); list.push({ x: r.left / zoom, y: r.top / zoom, w: r.width / zoom, h: r.height / zoom }); }
  const u = list[parts(t.data)[0].length - 1];
  return { list, units: u ? u.x + u.w : 0 };
}
const moved = el => new DOMMatrixReadOnly(getComputedStyle(el).transform);

/**
 * Fait défiler des nombres : [{ el, to, from, up, ms, delay, step, short, ease, zoom }].
 * `up` : sens du défilement (par défaut, celui du changement) ; `short` : un seul cran par chiffre ;
 * `zoom` : échelle de l'élément, s'il est agrandi ou réduit.
 * Rappelé en plein défilement, un nombre repart de là où il en est.
 * Tout est lu, puis écrit, puis lu : la page n'est mesurée que deux fois, quel que soit le nombre de lignes.
 */
export function rollAll(list) {
  const todo = [];
  for (const j of list) {
    const el = j.el, to = String(j.to), run = rolling.get(el), old = j.from === undefined ? rolled(el) : String(j.from);
    if (still() || !old || old === to || !el.isConnected) { if (run && old !== to) run.end(); textNode(el).data = to; continue; }
    if (j.from !== undefined) textNode(el).data = old;
    todo.push({ ms: MS.roll, delay: 0, step: 0, short: true, ease: EASE.roll, zoom: 1, ...j, to, old, run, up: j.up ?? (valueOf(to) ?? 0) >= (valueOf(old) ?? 0) });
  }
  for (const t of todo) {                                 // où en est-on ? place des unités, chiffres encore en route
    t.size = parseFloat(getComputedStyle(t.el).fontSize);
    t.was = new Map();
    t.shift = t.old.trim() ? boxes(t.el, t.zoom).units : null;
    if (!t.run) continue;
    if (t.shift !== null) t.shift += moved(t.run.fx).m41;
    t.run.cells.forEach((c, k) => t.was.set(k, { ...c, pos: -moved(c.col).m42 / (LH * t.size) }));
  }
  for (const t of todo) { if (t.run) t.run.end(); textNode(t.el).data = t.to; }
  for (const t of todo) { t.place = boxes(t.el, t.zoom); const r = t.el.getClientRects()[0]; t.o = r && { x: r.left / t.zoom + t.el.clientLeft, y: r.top / t.zoom + t.el.clientTop }; }
  return todo.map(t => (t.o && t.place.list.length ? unroll(t) : null));
}
export const roll = (el, to, opts = {}) => rollAll([{ el, to, ...opts }])[0] || null;

function unroll({ el, to, old, up, ms, delay, step, short, ease, size, was, shift, place, o }) {
  const cells = rollCells(old, to, { up, short }), ints = Math.max(parts(old)[0].length, parts(to)[0].length);
  const first = place.list[0], end = place.list[place.list.length - 1], wide = Math.max(...place.list.map(b => b.w), size * .5);
  const lead = cells.findIndex(c => c.b !== ' '), tail = cells.length - 1 - [...cells].reverse().findIndex(c => c.b !== ' ');
  const fx = document.createElement('span'), made = new Map(), anims = [];
  fx.className = 'roll';
  fx.dataset.fx = '';
  fx.setAttribute('aria-hidden', 'true');
  fx.style.left = `${(first.x - o.x).toFixed(2)}px`;
  fx.style.top = `${(first.y - o.y - (LH * size - first.h) / 2).toFixed(2)}px`;
  let seen = 0;
  cells.forEach((c, i) => {
    // un chiffre en moins garde sa place le temps de partir : à gauche des autres, ou à droite pour une décimale
    const b = c.b === ' ' ? null : place.list[seen++], x = b ? b.x : i < lead ? first.x - (lead - i) * wide : end.x + end.w + (i - tail - 1) * wide;
    // la bande de chiffres de la colonne : on l'allonge en bas (on monte) ou en haut (on descend)
    let { strip, at, pos } = was.get(i - ints) || { strip: [c.a], at: 0, pos: 0 };
    const more = c.seq.slice(1), m = more.length;
    if (m && up) { strip = strip.slice(0, at + 1).concat(more); at += m; }
    else if (m) { strip = more.reverse().concat(strip.slice(at)); pos += m - at; at = 0; }
    pos = clamp(pos, 0, strip.length - 1);
    const rd = document.createElement('span'), col = document.createElement('i'), moves = Math.abs(pos - at) > .01;
    rd.className = moves ? 'rd on' : 'rd';
    rd.style.left = `${(x - first.x).toFixed(2)}px`;
    rd.style.width = `${(b ? b.w : wide).toFixed(2)}px`;
    col.dataset.d = strip.join('\n');
    col.style.transform = `translateY(${(-at * LH).toFixed(3)}em)`;
    rd.appendChild(col);
    fx.appendChild(rd);
    made.set(i - ints, { strip, at, col });
    if (moves) anims.push([col, [{ transform: `translateY(${(-pos * LH).toFixed(3)}em)` }, { transform: `translateY(${(-at * LH).toFixed(3)}em)` }], { duration: ms, delay: delay + (cells.length - 1 - i) * step, easing: ease, fill: 'backwards' }]);
  });
  const dx = shift === null ? 0 : shift - place.units;
  if (Math.abs(dx) > .5) anims.push([fx, [{ transform: `translateX(${dx.toFixed(2)}px)` }, { transform: 'none' }], { duration: ms, delay, easing: EASE.in, fill: 'backwards' }]);
  const live = [], me = {
    fx, cells: made,
    end() {
      clearTimeout(me.timer);
      live.forEach(a => a.cancel());
      fx.remove();
      if (rolling.get(el) === me) { rolling.delete(el); el.classList.remove('fx-roll'); }
    }
  };
  rolling.set(el, me);
  el.classList.add('fx-roll');
  el.appendChild(fx);
  try { anims.forEach(([e, f, opts]) => live.push(e.animate(f, opts))); } catch (e) { console.error('Animation abandonnée', e); me.end(); return null; }
  me.timer = setTimeout(me.end, delay + ms + (cells.length - 1) * step + 20);
  return me;
}

/* ═══ Tracer ═══ Un trait de craie, dans le sens de la main. */
export function stroke(take, path, { ms = MS.mark, delay = 0, ease = EASE.mark } = {}) {
  const real = path.getTotalLength(), u = (+path.getAttribute('pathLength') || real) / real;   // `u` : l'unité de longueur du dessin
  const L = (Math.ceil(real) + 1) * u, strokeDasharray = `${L} ${L + 20 * u}`;
  return take.play(path, [
    { strokeDasharray, strokeDashoffset: L + 6 * u, opacity: 0 },
    { strokeDasharray, strokeDashoffset: L, opacity: 1, offset: .01 },
    { strokeDasharray, strokeDashoffset: 0, opacity: 1 }
  ], { duration: ms, delay, easing: ease });
}

/* ═══ Retourner ═══ Une carte pivote jusqu'à la tranche, puis son autre face finit le tour. */
/** `back`, `face` : les deux côtés, posés au même endroit ; `ms` : le premier quart de tour, puis le second ; `lift` : de combien elle se soulève. */
export function turn(take, back, face, { delay = 0, ms = [190, 420], lift = 0 } = {}) {
  const at = (deg, up) => ({ transformOrigin: '50% 50%', transform: `perspective(1400px) translateY(${-up}px) rotateY(${deg}deg)` });
  return [
    take.play(back, [at(0, 0), at(90, lift)], { duration: ms[0], delay, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }),
    take.play(face, [at(-90, lift), at(0, 0)], { duration: ms[1], delay: delay + ms[0], easing: 'cubic-bezier(.15,.75,.25,1)' })
  ];
}

/* ═══ Effacer ═══ Un coup d'éponge : elle rend au fond sa couleur, et sa trace humide sèche derrière elle. */
/** Combien de passages pour une telle hauteur, et au bout de combien de temps tout est effacé. */
export const wiping = h => { const n = clamp(Math.round(h / 130), 1, 4); return { n, ms: 115 * (n - 1) + 320 }; };
/** Essuie tout un calque (couleurs : `.wipe`, dans styles.css). Rend les traits qui cachent l'ancien contenu,
    à retirer quand il n'est plus dessous : il ne reste alors que la trace, qui finit de sécher. */
export function wipe(take, layer, delay = 0) {
  const w = layer.clientWidth, h = layer.clientHeight, { n } = wiping(h), size = 1.48 * h / n, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const pass = k => {
    const y = h * (.52 + 1.08 * k) / n, a = -size * .62, b = w - a, [x0, x1] = k % 2 ? [b, a] : [a, b];
    const line = (at, width) => `<path d="M${x0} ${y + (at + .046) * size} Q${w / 2} ${y + (at - .137) * size} ${x1} ${y + (at + .119) * size}" stroke-width="${width * size}"/>`;
    // dans la trace, quelques filets restent secs : les trous de l'éponge
    return `${line(0, 1)}<g>${line(0, .94)}${[[-.31, .023], [-.12, .012], [.08, .032], [.27, .014]].map(([at, width]) => line(at, width)).join('')}</g>`;
  };
  svg.setAttribute('class', 'wipe');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = Array.from({ length: n }, (_, k) => pass(k)).join('');
  layer.appendChild(svg);
  const dry = [...svg.querySelectorAll(':scope > path')];
  [...svg.querySelectorAll(':scope > g')].forEach((g, k) => {
    const at = delay + 115 * k;
    [dry[k], ...g.children].forEach(p => stroke(take, p, { ms: 310, delay: at, ease: 'cubic-bezier(.35,0,.3,1)' }));
    take.play(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 430, delay: at + 280, easing: 'ease-in', fill: 'both' });
  });
  return dry;
}

/* ═══ Voyager ═══ Une copie du texte va de son ancienne place à la nouvelle. */
/** Place du texte d'un élément à l'écran, sans son cadre ni les copies de passage. */
export function textRect(el) {
  const g = document.createRange(), fx = el.querySelector(':scope > [data-fx]');
  g.selectNodeContents(el);
  if (fx) g.setEndBefore(fx);
  const b = g.getBoundingClientRect();
  return { x: b.left, y: b.top, w: b.width, h: b.height };
}
const FONT = ['fontFamily', 'fontSize', 'fontWeight', 'fontVariationSettings', 'letterSpacing', 'fontVariantNumeric'];
let pen = null;
/** Photo d'un texte (ou d'un champ) : ce qu'il dit, où il est, de quoi il a l'air. À prendre avant que l'écran change. */
export function photo(el) {
  if (el.classList.contains('fly')) {   // une copie déjà en vol, là où elle en est
    const f = photo(el.firstChild), k = moved(el).a || 1;
    return { ...f, el, size: f.size * k };
  }
  const s = getComputedStyle(el), p = { el, text: (el.nodeName === 'INPUT' ? el.value : el.textContent).trim(), color: s.color, size: parseFloat(s.fontSize), font: {} };
  FONT.forEach(k => { p.font[k] = s[k]; });
  if (el.nodeName === 'INPUT') {
    const r = el.getBoundingClientRect();
    pen = pen || document.createElement('canvas').getContext('2d');
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    p.w = pen.measureText(p.text).width;
    p.x = s.textAlign === 'center' ? r.left + (r.width - p.w) / 2 : s.textAlign === 'right' ? r.right - parseFloat(s.paddingRight) - p.w : r.left + parseFloat(s.paddingLeft);
    p.cy = r.top + r.height / 2;
  } else {
    const r = textRect(el);
    p.x = r.x; p.w = r.w; p.cy = r.y + r.h / 2;
  }
  return p;
}
/**
 * Une copie part de la photo `a` et se pose sur la photo `b`. `layer` : l'élément qui la porte, `o` : sa place à l'écran.
 * Elle est écrite deux fois, dans l'ancienne et dans la nouvelle graisse, l'une s'effaçant sur l'autre (centrées :
 * un « 1 » n'a pas la même largeur partout) ; et toujours à la plus grande des deux tailles, pour rester nette.
 * `fade` : comment passer de l'une à l'autre, [[élément, images]…]. Si les deux n'ont pas la même largeur (un titre
 * dessiné autrement), chacune s'étire pour rester sur l'autre pendant l'échange.
 */
export function flight(layer, a, b, o = layer.getBoundingClientRect()) {
  const el = document.createElement('span'), big = Math.max(a.size, b.size) || 1, ka = a.size / big, kb = b.size / big, dx = a.x + a.w / 2 - b.x - b.w / 2, dy = a.cy - b.cy;
  const face = p => {
    const f = document.createElement('span'), ls = parseFloat(p.font.letterSpacing);
    f.textContent = b.text;
    Object.assign(f.style, p.font, { fontSize: `${big}px`, color: p.color, letterSpacing: ls ? `${ls * big / p.size}px` : '' });
    return f;
  };
  const bold = +a.font.fontWeight >= +b.font.fontWeight, wide = (a.w / a.size) / (b.w / b.size), top = face(bold ? a : b), under = face(bold ? b : a);
  const cover = [[top, [{ opacity: bold ? 1 : 0 }, { opacity: bold ? 0 : 1 }]]], [A, B] = bold ? [top, under] : [under, top], at = (k, opacity) => ({ opacity, transform: `translateX(-50%) scaleX(${k.toFixed(4)})` });
  const mid = 2 / (1 + wide);   // à mi-chemin, les deux sont là, à la même largeur : le texte ne pâlit pas
  el.className = 'fly';
  el.dataset.fx = '';
  el.setAttribute('aria-hidden', 'true');
  el.style.left = `${(b.x + b.w / 2 - o.left).toFixed(2)}px`;
  el.style.top = `${(b.cy - big / 2 - o.top).toFixed(2)}px`;
  el.style.fontSize = `${big}px`;
  top.style.opacity = bold ? 0 : 1;
  el.append(under, top);
  layer.appendChild(el);
  return {
    el, fade: Math.abs(wide - 1) < .012 ? cover : [[A, [at(1, 1), at(1 / wide / mid, 1), at(1 / wide, 0)]], [B, [at(wide, 0), at(1 / mid, 1), at(1, 1)]]],
    frame: (p, arc = 0) => ({ transform: `translate(${(dx * (1 - p)).toFixed(2)}px,${(dy * (1 - p) - arc * Math.sin(Math.PI * clamp(p))).toFixed(2)}px) scale(${(ka + (kb - ka) * p).toFixed(4)})` })
  };
}
