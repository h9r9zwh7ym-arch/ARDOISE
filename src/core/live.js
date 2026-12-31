/* L'écran vivant : au lieu d'être remplacé, il est mis à jour sur place. Ce qui n'a pas changé n'est pas
   touché, et ce qui change bouge : un nombre roule, une pastille glisse, un bouton change de texte, une coche
   se trace. Les jeux n'animent rien eux-mêmes ; ils disent seulement ce qui peut bouger :
     data-roll           ce nombre roule quand il change ;
     data-fly="clé"      ce nombre voyage jusqu'à l'élément qui porte ensuite la même clé (la mise, du compteur au nom) ;
     data-swap="étape"   ce texte est remplacé en douceur quand l'étape change ;
     data-key="…"        retrouve un élément d'un affichage à l'autre, même s'il a changé de place ;
     data-wipe="300"     s'il s'en va, ce bloc est d'abord essuyé à sa place (ici, au bout de 300 ms) ;
     data-self           ce bloc s'anime lui-même (un paquet de cartes) : il arrive et s'en va sans effet.
   data-fx marque les copies de passage : jamais comparées au nouvel écran, toujours retirées à la fin.
   Les classes « fx-… » accompagnent ces copies ; elles survivent à une mise à jour. */
import { still, scene, rollAll, write, rolled, photo, flight, stroke, wipe, wiping, S, MS, EASE } from './motion.js';
import { cue } from './sound.js';

const isEl = n => n.nodeType === 1;
const real = p => [...p.childNodes].filter(n => !(isEl(n) && n.hasAttribute('data-fx')));
const keyOf = n => (isEl(n) ? (n.hasAttribute('data-main') ? 'main' : n.id || n.getAttribute('data-key') || '') : '');
/** Le grand bouton du bas reste le même d'un écran à l'autre, quel que soit son identifiant : seul son texte change. */
const main = box => { const b = [...box.children].find(e => e.matches('.btn-primary:not([data-fx])')); if (b) b.setAttribute('data-main', ''); };
const rolls = n => n.hasAttribute('data-roll');
/** Est-ce le même morceau d'écran ? Même balise, même clé, même première classe (un nombre qui roule peut changer de couleur). */
const same = (a, b) => a.nodeType === b.nodeType && (!isEl(a)
  || (a.nodeName === b.nodeName && keyOf(a) === keyOf(b) && ((rolls(a) && rolls(b)) || a.classList[0] === b.classList[0])));

/* ═══ Mise à jour ═══ */
function attributes(o, n) {
  for (const { name, value } of [...n.attributes]) if (name !== 'class' && o.getAttribute(name) !== value) o.setAttribute(name, value);
  for (const { name } of [...o.attributes]) if (name !== 'class' && !n.hasAttribute(name)) o.removeAttribute(name);
  const fx = [...o.classList].filter(c => c.startsWith('fx-')), was = [...o.classList].filter(c => !c.startsWith('fx-')).join(' '), now = [...n.classList].join(' ');
  if (was !== now) o.setAttribute('class', [now, ...fx].join(' ').trim());
  if (o.nodeName === 'INPUT') { const v = n.getAttribute('value') || ''; if (o.value !== v) o.value = v; }
}
function morph(o, n, job) {
  if (!isEl(o)) { if (o.data !== n.data) o.data = n.data; return; }
  const number = rolls(o) && rolls(n), step = o.dataset.swap !== undefined && n.dataset.swap !== undefined && o.dataset.swap !== n.dataset.swap;
  if (step && job.was) job.swaps.push({ el: o, ghost: ghost(o) });
  attributes(o, n);
  if (step) o.replaceChildren(...n.childNodes);
  else if (number) job.rolls.push({ el: o, to: n.textContent }); else children(o, n, job);
}
function children(parent, next, job) {
  const old = real(parent), fresh = [...next.childNodes], used = new Set(), keyed = new Map(), out = [];
  old.forEach(x => { const k = keyOf(x); if (k && !keyed.has(k)) keyed.set(k, x); });
  let at = 0;
  fresh.forEach((n, j) => {
    const k = keyOf(n);
    let o = null;
    if (k) {
      o = keyed.get(k) || null;
      if (o && (used.has(o) || !same(o, n))) o = null;
    } else {
      while (at < old.length && (used.has(old[at]) || keyOf(old[at]))) at++;
      const face = old[at];
      if (face && same(face, n)) o = face;
      // rien de semblable en face : soit n arrive, soit celui d'en face est parti et l'on cherche plus loin
      else if (face && !fresh.slice(j + 1).some(m => !keyOf(m) && same(face, m))) o = old.slice(at + 1).find(x => !used.has(x) && !keyOf(x) && same(x, n)) || null;
      if (o) at = old.indexOf(o) + 1;
    }
    if (o) { used.add(o); morph(o, n, job); } else if (isEl(n)) job.added.push(n);
    out.push(o || n);
  });
  old.forEach(x => {
    if (used.has(x)) return;
    if (job.was && job.was.places.has(x) && !x.matches('[data-self]')) job.gone.push({ el: x, host: parent });
    x.remove();
  });
  let ref = real(parent)[0] || null;
  const after = x => { do x = x.nextSibling; while (x && isEl(x) && x.hasAttribute('data-fx')); return x; };
  out.forEach(x => { if (x === ref) ref = after(ref); else parent.insertBefore(x, ref); });
}

/**
 * Donne à `root` le contenu `html` sans recréer ce qui est déjà là, puis anime ce qui a changé.
 * L'écran est complet dès le retour de la fonction ; les animations ne font que l'accompagner.
 */
export function update(root, html, { play = true } = {}) {
  const t = document.createElement('template'), job = { rolls: [], added: [], gone: [], swaps: [], was: null };
  t.innerHTML = html;
  if (root.id === 'bar') { main(root); main(t.content); }
  if (play && !still()) job.was = look(root, t.content);
  const was = job.was;
  try { children(root, t.content, job); } catch (e) { console.error(e); root.innerHTML = html; return; }
  if (!was) { job.rolls.forEach(r => { r.el.textContent = r.to; }); return; }
  try { show(root, was, job); } catch (e) { console.error('Animation abandonnée', e); job.rolls.forEach(r => write(r.el, r.to)); }
}

/* ═══ Ce qui bouge ═══ */
/** Le texte d'un bouton, sans ses nombres qui roulent (eux bougent tout seuls). */
function wording(btn) {
  const c = btn.cloneNode(true);
  c.querySelectorAll('[data-fx], [data-roll]').forEach(x => x.remove());
  return c.innerHTML;
}
const MAIN = '.bar .btn-primary, .sh-foot .btn-primary';
/** Les blocs qui peuvent changer de place quand un voisin grandit ou s'en va. */
const BLOCKS = ':scope > *, .section > *, .section-h > *, .list > li, .list > .opt-row, .list > li > .row-extra, .prow-main > .step, .prow-main > .score-in';
const places = root => {
  const top = root.id === 'sheet' ? root.querySelector('.sh-body') : root, y0 = top === root ? 0 : top.getBoundingClientRect().top;
  const m = new Map([...top.querySelectorAll(BLOCKS)].filter(e => !e.hasAttribute('data-fx')).map(e => { const r = e.getBoundingClientRect(); return [e, { x: r.left, y: r.top - y0, w: r.width, h: r.height }]; }));
  m.y0 = y0;
  return m;
};
const trips = r => [...r.querySelectorAll('[data-fly]')], flying = new WeakMap(), moving = new WeakMap();

/** Avant la mise à jour : où est chaque chose. */
function look(root, next) {
  const sign = r => trips(r).map(e => e.dataset.fly + e.nodeName).join();
  return {
    segs: [...root.querySelectorAll('.seg')].map(s => [s, s.querySelector('.seg-i.on')]),
    main: [...root.querySelectorAll(MAIN)].map(b => [b, wording(b), real(b).map(n => n.cloneNode(true)), swapping.has(b) ? null : getComputedStyle(b).color]),
    ko: [...root.querySelectorAll('.tally:not(.ok)')],
    // un nombre encore en vol repart de là où il en est
    fly: sign(root) === sign(next) ? null : new Map(trips(root).map(e => [e.dataset.fly, { ...photo(flying.get(e) || e), el: e }])),
    places: places(root), h: root.offsetHeight
  };
}
/** Après : l'écran est à jour, on montre le chemin. */
function show(root, was, job) {
  const fly = was.fly ? depart(root, was.fly, job) : [];
  rollAll(job.rolls);
  was.segs.forEach(([seg, a]) => { const b = seg.querySelector('.seg-i.on'); if (seg.isConnected && a && b && a !== b) slide(seg, a, b); });
  was.main.forEach(([btn, text, nodes, ink]) => { if (btn.isConnected && wording(btn) !== text) swap(btn, nodes, ink); });
  was.ko.forEach(t => { if (t.isConnected && t.classList.contains('ok')) tick(t); });
  const hold = wiped(job, was.places), lag = settleInto(root, was, job, fly, hold);
  appear(job.added, lag, hold);
}

/** Un bloc à essuyer, là où on le voit : le temps que l'éponge passe, le reste ne bouge pas. */
function wiped(job, old) {
  const el = job.gone.map(g => sponged(g.el)).find(Boolean), o = el && old.get(el), top = o && o.y + old.y0;
  return o && top + o.h > 0 && top < innerHeight ? +el.dataset.wipe + wiping(o.h).ms : 0;
}
const sponged = el => (el.matches('[data-wipe]') ? el : el.querySelector('[data-wipe]'));

/** Les nombres qui changent de place, dans l'ordre des lignes. */
function depart(root, before, job) {
  const next = el => { const r = job.rolls.find(x => x.el === el); return r ? r.to : el.nodeName === 'INPUT' ? el.value : el.textContent.trim(); };
  const list = trips(root).map(el => ({ el, key: el.dataset.fly, from: before.get(el.dataset.fly) })).filter(x => x.from && x.from.el !== x.el && x.from.text && x.from.text === next(x.el));
  const gap = Math.min(50, 300 / Math.max(1, list.length - 1));
  list.forEach((x, i) => {
    x.delay = i * gap;
    // à l'arrivée, c'est la copie qui apporte le nombre
    const come = job.rolls.findIndex(r => r.el === x.el);
    if (come >= 0) { write(x.el, job.rolls[come].to); job.rolls.splice(come, 1); }
    // au départ, le compteur vidé reçoit sa nouvelle valeur par en dessous
    const o = x.from.el;
    if (!o.isConnected || !rolls(o)) return;
    const left = job.rolls.findIndex(r => r.el === o), to = left >= 0 ? job.rolls.splice(left, 1)[0].to : rolled(o);
    job.rolls.push({ el: o, from: ' ', to, up: true, ms: 300, delay: 170 + x.delay });
  });
  return list;
}

/** Copie muette d'un texte qui va être remplacé, posée à la même place. */
function ghost(el) {
  const g = el.cloneNode(true), r = el.getBoundingClientRect();
  g.querySelectorAll('[data-fx]').forEach(x => x.remove());
  g.removeAttribute('id');
  g.dataset.fx = '';
  g.setAttribute('aria-hidden', 'true');
  Object.assign(g.style, { position: 'absolute', margin: 0, width: `${r.width}px`, pointerEvents: 'none', opacity: getComputedStyle(el).opacity });
  return g;
}
/** Le calque où passent les copies d'un bloc : elles le suivent s'il bouge. */
function air(host) {
  let a = host.querySelector(':scope > .air');
  if (!a) {
    a = document.createElement('div');
    a.className = 'air';
    a.dataset.fx = '';
    a.setAttribute('aria-hidden', 'true');
    host.classList.add('fx-air');
    host.appendChild(a);
  }
  return a;
}
const clearAir = a => { const host = a.parentNode; if (a.childElementCount || !host) return; a.remove(); if (!host.querySelector(':scope > .gone')) host.classList.remove('fx-air'); };

/**
 * Tout ce qui change de place ensemble : nombres en vol, textes remplacés, lignes qui se décalent, cartes qui grandissent.
 * Rend, pour un bloc qui vient d'arriver, de combien le bloc du dessus a bougé : il l'accompagne.
 */
function settleInto(root, was, job, fly, hold) {
  const old = was.places, bar = root.classList.contains('bar');
  let now = places(root), h = root.offsetHeight;
  const changed = [...now].some(([e, r]) => { const o = old.get(e); return o && (Math.abs(o.y - r.y) > .5 || Math.abs(o.h - r.h) > 1); });
  const grown = bar && was.h > 0 && h > 0 && Math.abs(was.h - h) > 1;
  if (!fly.length && !job.swaps.length && !job.gone.length && !changed && !grown) return null;
  if (moving.has(root)) { moving.get(root).stop(); now = places(root); h = root.offsetHeight; }   // on change d'avis en route : on repart de là où l'on est
  fly.forEach(x => { x.to = photo(x.el); });
  const up = e => { let p = e.parentElement; while (p && p !== root && !now.has(p)) p = p.parentElement; return p && p !== root ? p : null; };
  const delta = e => (e && old.has(e) && now.has(e) ? old.get(e).y - now.get(e).y : 0);
  // la ligne qui porte un nombre : il s'y déplace, et la suit
  const row = e => { let p = up(e); while (p && !old.has(p)) p = up(p); return p; };
  const seen = (o, n) => root.id === 'sheet' || Math.min(o.y, n.y) < innerHeight;
  const take = scene(t => {
    t.clean(() => moving.delete(root));
    now.forEach((n, e) => {
      const o = old.get(e);
      if (!o || !seen(o, n)) return;
      // chacun glisse de ce que son parent ne fait pas déjà ; dans la barre du bas, c'est le bas qui ne bouge pas
      const d = bar ? o.y + o.h - n.y - n.h : delta(e) - delta(up(e));
      if (bar && n.h - o.h > 1) t.spring(e, S.souple, p => ({ clipPath: `inset(${Math.max(0, (n.h - o.h) * (1 - p)).toFixed(2)}px 0 0 0 round ${getComputedStyle(e).borderTopLeftRadius})` }), hold);
      if (Math.abs(d) > .5) t.spring(e, S.souple, p => ({ transform: `translateY(${(d * (1 - p)).toFixed(2)}px)` }), hold);
      if (Math.abs(o.h - n.h) > 1 && e.matches('.card:not(.dashed)')) resize(t, e, o.h, n.h, hold);
    });
    if (grown) resize(t, root, was.h, h, hold);
    job.gone.slice(0, 24).forEach(({ el, host }) => leave(t, el, host, old, fly, hold));
    const late = (el, i) => { const li = el.closest('li'), x = li && fly.find(f => li.contains(f.el)); return x ? x.delay : Math.min(50 * i, 300); };
    job.swaps.forEach(({ el, ghost: g }, i) => {
      const delay = late(el, i);
      g.style.left = `${el.offsetLeft}px`;
      g.style.top = `${el.offsetTop}px`;
      g.querySelectorAll('[data-fly]').forEach(x => { if (fly.some(f => f.key === x.dataset.fly)) x.style.visibility = 'hidden'; });
      el.parentNode.appendChild(g);
      t.clean(() => g.remove());
      t.play(g, [{ opacity: g.style.opacity, transform: 'none' }, { opacity: 0, transform: 'translateY(-9px)' }], { duration: MS.out, delay: delay * .6, fill: 'both' }).onfinish = () => g.remove();
      t.play(el, [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: MS.in, delay: 130 + delay, easing: EASE.in });
    });
    fly.forEach(x => {
      const host = row(x.el), layer = air(host || root), box = (host || root).getBoundingClientRect();
      // la ligne est déjà à sa nouvelle place : le départ se compte par rapport à elle
      const shift = host ? now.get(host).y + now.y0 - old.get(host).y - old.y0 : 0;
      const f = flight(layer, { ...x.from, cy: x.from.cy + shift }, x.to, { left: box.left, top: host ? now.get(host).y + now.y0 : box.top - root.scrollTop });
      let hide = null;
      const land = () => { f.el.remove(); clearAir(layer); if (hide) hide.cancel(); if (flying.get(x.el) === f.el) flying.delete(x.el); };
      t.cleans.unshift(land);
      flying.set(x.el, f.el);
      hide = t.play(x.el, [{ color: 'transparent' }, { color: 'transparent' }], { duration: S.souple.ms, delay: x.delay });
      t.spring(f.el, S.souple, p => f.frame(p, x.from.size > 20 ? 20 : 14), x.delay).onfinish = land;
      f.fade.forEach(([e, frames]) => t.play(e, frames, { duration: 200, delay: x.delay }));
    });
  });
  if (take) moving.set(root, take);
  return n => {
    let p = n.previousElementSibling;
    while (p && !(old.has(p) && now.has(p))) p = p.previousElementSibling;
    if (!p || !now.has(n)) return 0;
    const o = old.get(p), e = now.get(p);
    return o.y + o.h - e.y - e.h - delta(up(n));
  };
}

/** Un bloc qui n'a plus lieu d'être s'efface à sa place, au lieu de disparaître d'un coup. */
function leave(t, el, host, old, fly, hold) {
  const o = old.get(el), b = host.getBoundingClientRect();   // la ligne qui le portait est encore, à l'écran, à son ancienne place
  if (!host.isConnected || !o.h || b.top > innerHeight) return;
  el.querySelectorAll('[data-fly]').forEach(x => { if (fly.some(f => f.key === x.dataset.fly)) x.style.visibility = 'hidden'; });   // parti de son côté
  el.dataset.fx = '';
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;   // ce n'est plus qu'une image : ni clic, ni clavier, ni identifiant en double
  [el, ...el.querySelectorAll('[id], [data-act], [data-input]')].forEach(x => ['id', 'data-act', 'data-input'].forEach(k => x.removeAttribute(k)));
  el.classList.add('gone');
  Object.assign(el.style, { left: `${o.x - b.left - host.clientLeft}px`, top: `${o.y + old.y0 - b.top - host.clientTop + host.scrollTop}px`, width: `${o.w}px`, height: `${o.h}px` });
  host.classList.add('fx-air');
  host.appendChild(el);
  const radius = getComputedStyle(el).borderTopLeftRadius, side = el.matches('li') ? '-8px' : '0px';
  const off = () => { el.remove(); if (!host.querySelector(':scope > .air, :scope > .gone')) host.classList.remove('fx-air'); };
  t.clean(off);
  const w = hold && sponged(el), fade = { duration: 130, delay: hold, fill: hold ? 'forwards' : 'both' };
  if (hold) el.style.top = `${parseFloat(el.style.top) - (el.getBoundingClientRect().top - o.y - old.y0)}px`;   // l'écran arrive encore : sa vraie place
  // essuyé, il se referme au rythme de ce qui prend sa place
  const end = w === el ? t.spring(el, S.souple, p => ({ clipPath: `inset(0 ${side} ${(o.h * Math.min(1, p)).toFixed(2)}px round ${radius})` }), hold, 'forwards') : t.play(el, [{ opacity: 1 }, { opacity: 0 }], fade);
  end.onfinish = off;
  if (!w) return;
  const layer = document.createElement('i');
  layer.className = 'wiper';
  w.appendChild(layer);
  cue(t, +w.dataset.wipe, 'eponge');
  wipe(t, layer, +w.dataset.wipe);
}

/** Une feuille ouverte change de hauteur en glissant ; ses boutons du bas, s'ils restent, ne bougent pas. */
let stretching = null;
export function stretch(sheet, change) {
  const top = () => sheet.getBoundingClientRect().top, was = top(), h0 = sheet.offsetHeight, falling = Math.abs(new DOMMatrix(getComputedStyle(sheet).transform).m42) > 1;
  if (stretching) stretching.stop();
  change();
  sheet.getAnimations().forEach(a => a.finish());   // elle s'ouvrait encore : on repart de là où on la voit
  const d = was - top(), h1 = sheet.offsetHeight;
  if (Math.abs(falling ? d : h1 - h0) < 1) return;
  stretching = scene(t => {
    t.clean(() => { stretching = null; });
    t.spring(sheet, S.souple, p => (falling ? { transform: `translateY(${(d * (1 - p)).toFixed(2)}px)` } : { height: `${(h0 + (h1 - h0) * p).toFixed(2)}px` }));
  });
}

/** Une carte (ou la barre du bas) qui grandit ou rétrécit : son fond suit, au lieu de sauter. */
function resize(t, box, h0, h1, delay = 0) {
  const skin = document.createElement('i');
  skin.className = 'skin';
  skin.dataset.fx = '';
  skin.style.height = `${h1}px`;
  box.classList.add('fx-skin');
  box.appendChild(skin);
  t.clean(() => { skin.remove(); box.classList.remove('fx-skin'); });
  t.spring(skin, S.souple, p => ({ height: `${(h0 + (h1 - h0) * p).toFixed(2)}px` }), delay);
}

/** Ce qui arrive à l'écran monte doucement à sa place (ou suit le bloc du dessus, s'il bouge). */
function appear(nodes, lag, hold) {
  const list = nodes.filter(n => n.isConnected && !n.closest('[data-fx], [data-self], svg') && !getComputedStyle(n).display.startsWith('inline')).slice(0, 24);
  if (list.length) scene(t => list.forEach(n => {
    const d = lag ? lag(n) : 0;
    t.play(n, [{ opacity: 0 }, { opacity: 1 }], { duration: MS.in, delay: hold + 60, easing: EASE.in });
    if (Math.abs(d) > .5) t.spring(n, S.souple, p => ({ transform: `translateY(${(d * (1 - p)).toFixed(2)}px)` }), hold);
    else t.play(n, [{ transform: 'translateY(8px)' }, { transform: 'none' }], { duration: MS.in, delay: hold + 60, easing: EASE.in });
  }));
}

/** La pastille d'un choix glisse de l'ancienne case à la nouvelle (cases de tailles différentes, ou à la ligne). */
const sliding = new WeakMap();
function slide(seg, a, b) {
  const from = (seg.querySelector('.seg-p') ? sliding.get(seg).now() : null) || a.getBoundingClientRect(), to = b.getBoundingClientRect(), o = seg.getBoundingClientRect();
  if (sliding.has(seg)) sliding.get(seg).take.stop();
  const inset = r => [r.top - o.top, o.right - r.right, o.bottom - r.bottom, r.left - o.left], A = inset(from), B = inset(to);
  const shape = p => A.map((v, i) => Math.max(0, v + (B[i] - v) * p));
  const pill = document.createElement('i'), radius = getComputedStyle(b).borderTopLeftRadius;
  pill.className = 'seg-p';
  pill.dataset.fx = '';
  const clip = p => `inset(${shape(p).map(v => `${v.toFixed(2)}px`).join(' ')} round ${radius})`;
  // sa forme d'arrivée, à elle : sans quoi, entre la fin du glissement et son retrait, elle couvrirait tout le choix (un flash)
  pill.style.clipPath = clip(1);
  const take = scene(t => {
    seg.classList.add('fx-pill');
    seg.appendChild(pill);
    t.clean(() => { pill.remove(); seg.classList.remove('fx-pill'); sliding.delete(seg); });
    t.spring(pill, S.souple, p => ({ clipPath: clip(p) }));
  });
  if (!take) return;
  // où en est la pastille, si l'on change d'avis en route
  const now = () => {
    const m = /inset\(([^)]*?)(?: round|\))/.exec(getComputedStyle(pill).clipPath), v = m && m[1].trim().split(/\s+/).map(parseFloat);
    if (!v || v.some(Number.isNaN)) return null;
    const [top, right = top, bottom = top, left = right] = v, r = seg.getBoundingClientRect();
    return { top: r.top + top, right: r.right - right, bottom: r.bottom - bottom, left: r.left + left };
  };
  sliding.set(seg, { take, now });
}

/** Le texte d'un bouton change sur place : l'ancien monte, le nouveau arrive dessous. */
const swapping = new WeakMap();
function swap(btn, nodes, ink) {
  if (swapping.has(btn)) swapping.get(btn).stop();
  const color = getComputedStyle(btn).color, copy = (list, c) => {
    const e = document.createElement('span');
    e.className = 'lb'; e.dataset.fx = ''; e.setAttribute('aria-hidden', 'true'); e.style.color = c;
    list.forEach(n => e.appendChild(n));
    e.querySelectorAll('[data-fx]').forEach(x => x.remove());
    return e;
  };
  const old = copy(nodes, ink || color), neu = copy(real(btn).map(n => n.cloneNode(true)), color);
  const take = scene(t => {
    btn.classList.add('fx-swap');
    btn.append(old, neu);
    t.clean(() => { old.remove(); neu.remove(); btn.classList.remove('fx-swap'); swapping.delete(btn); });
    t.play(old, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }], { duration: 200, easing: 'cubic-bezier(.4,0,.8,.5)', fill: 'both' });
    t.play(neu, [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: 110, easing: EASE.in, fill: 'both' });
  });
  if (take) swapping.set(btn, take);
}

/** Le compte tombe juste : la coche se trace. */
const tick = el => { const p = el.querySelector('.ic path'); if (p) scene(t => stroke(t, p, { ms: 280 })); };

/** État d'une saisie (« 5 plis remportés », « Il manque 2 plis »…), mis à jour sans redessiner l'écran. */
export function setTally(el, { ok, html }) {
  if (!el) return;
  const ko = !el.classList.contains('ok');
  el.className = `tally ${ok ? 'ok' : 'ko'}`;
  update(el, html);
  if (ko && ok) tick(el);
}
