/* L'écran vivant : au lieu d'être remplacé, il est mis à jour sur place. Ce qui n'a pas changé n'est pas
   touché, et ce qui change bouge : un nombre roule, une pastille glisse, un bouton change de texte, une coche
   se trace. Les jeux n'animent rien eux-mêmes ; ils disent seulement ce qui peut bouger :
     data-roll        ce nombre roule quand il change ;
     data-key="…"     retrouve un élément d'un affichage à l'autre, même s'il a changé de place.
   data-fx marque les copies de passage : jamais comparées au nouvel écran, toujours retirées à la fin.
   Les classes « fx-… » accompagnent ces copies ; elles survivent à une mise à jour. */
import { still, scene, rollAll, stroke, S, EASE } from './motion.js';

const isEl = n => n.nodeType === 1;
const real = p => [...p.childNodes].filter(n => !(isEl(n) && n.hasAttribute('data-fx')));
const keyOf = n => (isEl(n) ? n.id || n.getAttribute('data-key') || '' : '');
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
  const number = rolls(o) && rolls(n);
  attributes(o, n);
  if (number) job.rolls.push({ el: o, to: n.textContent }); else children(o, n, job);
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
  old.forEach(x => { if (!used.has(x)) x.remove(); });
  let ref = real(parent)[0] || null;
  const after = x => { do x = x.nextSibling; while (x && isEl(x) && x.hasAttribute('data-fx')); return x; };
  out.forEach(x => { if (x === ref) ref = after(ref); else parent.insertBefore(x, ref); });
}

/**
 * Donne à `root` le contenu `html` sans recréer ce qui est déjà là, puis anime ce qui a changé.
 * L'écran est complet dès le retour de la fonction ; les animations ne font que l'accompagner.
 */
export function update(root, html, { play = true } = {}) {
  const t = document.createElement('template'), job = { rolls: [], added: [] };
  t.innerHTML = html;
  play = play && !still();
  const was = play ? look(root) : null;
  try { children(root, t.content, job); } catch (e) { console.error(e); root.innerHTML = html; return; }
  if (!play) { job.rolls.forEach(r => { r.el.textContent = r.to; }); return; }
  try { rollAll(job.rolls); show(was, job); } catch (e) { console.error('Animation abandonnée', e); }
}

/* ═══ Ce qui bouge ═══ */
/** Le texte d'un bouton, sans ses nombres qui roulent (eux bougent tout seuls). */
function wording(btn) {
  const c = btn.cloneNode(true);
  c.querySelectorAll('[data-fx], [data-roll]').forEach(x => x.remove());
  return c.innerHTML;
}
const MAIN = '.bar .btn-primary, .sh-foot .btn-primary';
function look(root) {
  return {
    segs: [...root.querySelectorAll('.seg')].map(s => [s, s.querySelector('.seg-i.on')]),
    main: [...root.querySelectorAll(MAIN)].map(b => [b, wording(b), real(b).map(n => n.cloneNode(true))]),
    ko: [...root.querySelectorAll('.tally:not(.ok)')]
  };
}
function show(was, job) {
  was.segs.forEach(([seg, a]) => { const b = seg.querySelector('.seg-i.on'); if (seg.isConnected && a && b && a !== b) slide(seg, a, b); });
  was.main.forEach(([btn, text, nodes]) => { if (btn.isConnected && wording(btn) !== text) swap(btn, nodes); });
  was.ko.forEach(t => { if (t.isConnected && t.classList.contains('ok')) tick(t); });
  appear(job.added);
}

/** Ce qui arrive à l'écran monte doucement à sa place. */
function appear(nodes) {
  const list = nodes.filter(n => n.isConnected && !n.closest('[data-fx], svg') && !getComputedStyle(n).display.startsWith('inline')).slice(0, 24);
  if (list.length) scene(t => list.forEach(n => t.play(n, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: 60, easing: EASE.in })));
}

/** La pastille d'un choix glisse de l'ancienne case à la nouvelle (cases de tailles différentes, ou à la ligne). */
const sliding = new WeakMap();
function slide(seg, a, b) {
  const from = (seg.querySelector('.seg-p') ? sliding.get(seg).now() : null) || a.getBoundingClientRect(), to = b.getBoundingClientRect(), o = seg.getBoundingClientRect();
  if (sliding.has(seg)) sliding.get(seg).take.stop();
  const inset = r => [r.top - o.top, o.right - r.right, o.bottom - r.bottom, r.left - o.left], A = inset(from), B = inset(to);
  const shape = p => A.map((v, i) => Math.max(0, v + (B[i] - v) * p));
  const pill = document.createElement('i');
  pill.className = 'seg-p';
  pill.dataset.fx = '';
  const take = scene(t => {
    seg.classList.add('fx-pill');
    seg.appendChild(pill);
    t.clean(() => { pill.remove(); seg.classList.remove('fx-pill'); sliding.delete(seg); });
    t.spring(pill, S.souple, p => ({ clipPath: `inset(${shape(p).map(v => `${v.toFixed(2)}px`).join(' ')} round 12px)` }));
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
function swap(btn, nodes) {
  if (swapping.has(btn)) swapping.get(btn).stop();
  const color = getComputedStyle(btn).color, copy = list => {
    const e = document.createElement('span');
    e.className = 'lb'; e.dataset.fx = ''; e.setAttribute('aria-hidden', 'true'); e.style.color = color;
    list.forEach(n => e.appendChild(n));
    e.querySelectorAll('[data-fx]').forEach(x => x.remove());
    return e;
  };
  const old = copy(nodes), neu = copy(real(btn).map(n => n.cloneNode(true)));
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
