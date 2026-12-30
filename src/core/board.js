/* Le classement en mouvement : les points tombent, les totaux roulent, puis celui qui remonte se soulève et
   double les autres ; la couronne se lève, attend, et se pose sur le nouveau leader.
   Les lignes restent à leur place dans la page : seul leur contenu (.rr) se déplace, et ce qui est provisoire
   (rang, couronne, anneau, ombre) est une copie muette, retirée à la fin. */
import { Body, scene, rollAll, write, stroke, clamp, S, MS, EASE } from './motion.js';
import { icon } from './ui.js';
import { cue } from './sound.js';

/**
 * Ce qui change entre deux classements (résultats de `ranking`), dans l'ordre du second.
 * `crown` : les jeux à boire n'en ont pas ; `first` : avant la première manche, personne ne la portait.
 * Elle ne voyage que d'un seul leader à un autre ; à égalité, elle s'ajoute ou s'efface sur place.
 */
export function moves(before, after, { crown = true, first = false } = {}) {
  const was = new Map(before.map((r, k) => [r.i, { ...r, k }])), leads = (r, on) => crown && on && r.rank === 1;
  const rows = after.map((b, to) => {
    const a = was.get(b.i);
    return { i: b.i, from: a.k, to, rank: [a.rank, b.rank], lead: [leads(a, !first), leads(b, true)], total: [a.total, b.total], delta: b.delta };
  });
  const [a, ...more] = rows.filter(r => r.lead[0]), [b, ...others] = rows.filter(r => r.lead[1]);
  return { rows, crown: a && b && !more.length && !others.length && a !== b ? { from: a.i, to: b.i } : null, moved: rows.some(r => r.from !== r.to) };
}

const RING = '<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20.25"/></svg>';
/** Un total de second rang : 26 px, contre 32 px pour le premier. */
const SMALL = 26 / 32;
const copy = (cls, html = '') => {
  const e = document.createElement('span');
  e.className = cls;
  e.innerHTML = html;
  e.dataset.fx = '';
  e.setAttribute('aria-hidden', 'true');
  return e;
};

export class Board {
  /** `card` : la carte « .rank », déjà dans son état final ; `num`, `delta`, `tone` : comment l'écran écrit ses nombres. */
  constructor(card, { num, delta, tone, crown = true }) {
    this.card = card;
    this.fmt = { num, delta, tone };
    this.crown = crown;
    const slots = [...card.querySelectorAll('.rank-row')];
    card.classList.add('fx-board');
    this.tops = slots.map(e => e.offsetTop + e.clientTop);
    this.row = new Map(slots.map((el, k) => {
      const q = s => el.querySelector(s), d = q('.rank-d'), total = q('.rank-total');
      const r = { el, k, rr: q('.rr'), d, total, end: [total.textContent, d && d.textContent, d && d.className], rk: copy('rk'), ck: copy('ck', icon('crown', 20)), ring: copy('ring', RING), lift: copy('lift', '<i></i>') };
      r.rr.prepend(r.lift);
      q('.rank-pos').append(r.rk, r.ck);
      q('.av').append(r.ring);
      r.body = new Body({ y: 0, up: 0, dip: 0, big: 0 }, x => {
        r.rr.style.transform = `translate3d(0,${x.y.toFixed(2)}px,0) scale(${this.scale(x).toFixed(4)})`;
        r.rr.style.opacity = (1 - .4 * clamp(x.dip)).toFixed(3);
        r.lift.firstChild.style.opacity = clamp(x.up).toFixed(3);
        r.total.style.transform = `scale(${(SMALL + (1 - SMALL) * x.big).toFixed(4)})`;
      });
      r.body.rest = () => { if (!r.body.goal.up) r.rr.classList.remove('on'); };
      return [+el.dataset.pi, r];
    }));
    this.fly = copy('ck fly-crown', icon('crown', 20));
    Object.assign(this.fly.style, { top: `${this.tops[0]}px`, height: `${slots[0].offsetHeight}px` });
    card.appendChild(this.fly);
  }
  scale(x) { return 1 + .03 * x.up - .02 * x.dip; }
  zoom(r) { const x = r.body.x; return this.scale(x) * (SMALL + (1 - SMALL) * x.big); }
  /** Qui double passe devant, sur un fond plein : on ne lit jamais deux noms l'un à travers l'autre. */
  over(r, m) { r.rr.style.zIndex = m > 0 ? 10 + m : m ? 1 : 5; r.rr.classList.toggle('on', m > 0); }
  lead(r, on) { r.rk.style.opacity = on ? 0 : 1; r.ck.style.opacity = r.ring.style.opacity = on ? 1 : 0; }
  delta(r, v) { if (r.d) { r.d.textContent = v === null ? '' : this.fmt.delta(v); r.d.className = `rank-d ${v === null ? '' : this.fmt.tone(v)}`; } }
  /** Montre ce classement, sans bouger. `first` : avant la première manche. */
  set(rows, { first = false } = {}) {
    this.rows = rows;
    this.first = first;
    rows.forEach((x, k) => {
      const r = this.row.get(x.i);
      r.body.snap({ y: this.tops[k] - this.tops[r.k], up: 0, dip: 0, big: x.rank === 1 ? 1 : 0 });
      r.rr.style.zIndex = 1;
      r.rr.classList.remove('on');
      r.el.style.animationDelay = `${Math.min(k, 5) * 40}ms`;   // à l'arrivée de l'écran, les lignes montent dans l'ordre où on les voit
      write(r.total, this.fmt.num(x.total));
      write(r.rk, String(x.rank));
      this.delta(r, first ? null : x.delta);
      this.lead(r, this.crown && !first && x.rank === 1);
    });
    this.fly.style.opacity = 0;
  }
  /** Le grand mouvement, après une manche : les points, les totaux, le dépassement, la couronne. */
  next(t, rows, delay = 0) {
    const m = moves(this.rows, rows, { crown: this.crown, first: this.first }), T = delay + 760, rolls = [];
    const by = new Map(m.rows.map(r => [r.i, r]));
    this.rows.forEach(({ i }, k) => {
      const x = by.get(i), r = this.row.get(i), wait = delay + Math.min(45, 320 / this.rows.length) * k;
      this.delta(r, x.delta);
      if (r.d) t.play(r.d, [{ opacity: 0, transform: 'translateY(10px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: wait, easing: 'cubic-bezier(.2,1.3,.4,1)' });
      rolls.push({ el: r.total, to: this.fmt.num(x.total[1]), up: x.total[1] >= x.total[0], short: false, step: 40, ms: MS.total, ease: EASE.total, delay: wait + 210, zoom: this.zoom(r) });
      if (x.rank[0] !== x.rank[1]) rolls.push({ el: r.rk, to: String(x.rank[1]), up: x.rank[1] < x.rank[0], ms: 300, delay: T + 210 });
    });
    rollAll(rolls);
    this.rows = rows;
    this.first = false;
    if (m.moved) {
      t.at(T - 170, () => m.rows.forEach(x => {
        const r = this.row.get(x.i), up = x.from - x.to;
        this.over(r, up);
        r.body.to({ up: up > 0 ? 1 : 0, dip: up < 0 ? 1 : 0 }, 700, 52);
      }));
      t.at(T, () => m.rows.forEach(x => this.place(x, 150, 21)));
      t.at(T + 360, () => this.row.forEach(r => r.body.to({ up: 0, dip: 0 })));
    } else if (m.rows.some(x => (x.rank[0] === 1) !== (x.rank[1] === 1))) t.at(T, () => m.rows.forEach(x => this.place(x, 150, 21)));
    if (m.rows.some(x => x.lead[1] && !x.lead[0])) cue(t, T + (m.crown ? 540 : 320), 'couronne');
    if (m.crown) this.crownTrip(t, T, this.row.get(m.crown.from), this.row.get(m.crown.to));
    else m.rows.forEach(x => {                              // égalité en tête : une couronne de plus, ou de moins
      if (x.lead[0] === x.lead[1]) return;
      const r = this.row.get(x.i);
      t.at(T + 300, () => {
        this.lead(r, x.lead[1]);
        if (!x.lead[1]) { t.play(r.ring, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }); return; }
        stroke(t, r.ring.querySelector('circle'), { ms: 460 });
        t.spring(r.ck, S.pose, p => ({ transform: `translateY(${(-12 * (1 - p)).toFixed(2)}px)`, opacity: clamp(p * 2) }));
      });
    });
    t.over(T + 1100);
  }
  place(x, k, c, v) { const r = this.row.get(x.i); r.body.to({ y: this.tops[x.to] - this.tops[r.k], big: x.rank[1] === 1 ? 1 : 0 }, k, c, v); }
  /** La couronne quitte l'ancien leader, attend au-dessus de la première place, et se pose sur le nouveau. */
  crownTrip(t, T, from, to) {
    const pose = q => ({ transform: `translateY(${(-15 * q).toFixed(2)}px) rotate(${(-10 * q).toFixed(2)}deg) scale(${(1 + .18 * q).toFixed(3)})` });
    t.at(T - 170, () => {
      this.lead(from, false);
      t.play(from.ring, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      t.play(from.rk, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160 });
      this.fly.style.opacity = 1;
      t.spring(this.fly, S.souple, pose, 0, 'both');
    });
    t.at(T + 430, () => {
      t.spring(this.fly, S.pose, p => pose(1 - p), 0, 'both');
      to.rk.style.opacity = 0;
      t.play(to.rk, [{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
    });
    t.at(T + 560, () => { to.ring.style.opacity = 1; stroke(t, to.ring.querySelector('circle'), { ms: 460 }); });
    t.at(T + 440 + S.pose.ms, () => { to.ck.style.opacity = 1; this.fly.style.opacity = 0; });
  }
  /** La couronne de qui est en tête saute sur place, et son anneau se retrace : c'est fini. */
  hop(t) {
    if (this.crown) cue(t, 390, 'couronne');
    this.rows.forEach(x => {
      if (!this.crown || x.rank !== 1) return;
      const r = this.row.get(x.i);
      stroke(t, r.ring.querySelector('circle'), { ms: 520 });
      t.play(r.ck, [{ transform: 'none', easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: 'translateY(-14px) rotate(-10deg) scale(1.12)', offset: .32, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: 'none', offset: .62, easing: 'ease-out' }, { transform: 'translateY(-3px)', offset: .78, easing: 'ease-in' }, { transform: 'none' }], { duration: 640 });
    });
  }
  /** Le même mouvement en court : on passe d'un classement à un autre, même en plein mouvement. `start` : avant la première manche. */
  jump(rows, { start = false } = {}) {
    const m = moves(this.rows, rows, { crown: this.crown, first: this.first });
    this.rows = rows;
    this.first = start;
    rollAll(m.rows.map(x => { const r = this.row.get(x.i); return { el: r.total, to: this.fmt.num(x.total[1]), up: x.total[1] >= x.total[0], ms: 260, zoom: this.zoom(r) }; }));
    m.rows.forEach(x => {
      const r = this.row.get(x.i), up = x.from - x.to;
      this.delta(r, start ? null : x.delta);
      write(r.rk, String(x.rank[1]));
      this.lead(r, x.lead[1] && !start);
      this.over(r, up);
      r.body.to({ up: 0, dip: 0 });
      this.place(x, 170, 22, up > 0 ? { up: 24 } : null);
    });
  }
  /** Retire les copies et remet chaque ligne comme l'écran l'avait écrite, même si l'on s'arrête en route. */
  close() {
    this.row.forEach(r => {
      r.body.hold();
      write(r.total, r.end[0]);
      if (r.d) [, r.d.textContent, r.d.className] = r.end;
      [r.rk, r.ck, r.ring, r.lift].forEach(e => e.remove());
      r.rr.classList.remove('on');
      ['transform', 'opacity', 'zIndex'].forEach(p => { r.rr.style[p] = ''; });
      r.total.style.transform = r.el.style.animationDelay = '';
    });
    this.fly.remove();
    this.card.classList.remove('fx-board');
  }
}

/** Après une manche validée : de l'ancien classement au nouveau. */
export const playBoard = (card, before, after, { first = false, delay = 160, ...fmt }) => scene(t => {
  const b = new Board(card, fmt);
  t.clean(() => b.close());
  b.set(before, { first });
  b.next(t, after, delay);
}, { big: true });
/** Après une manche modifiée : la même chose, en court, le temps que la feuille se baisse. */
export const jumpBoard = (card, before, after, { delay = 220, ...fmt }) => scene(t => {
  const b = new Board(card, fmt);
  t.clean(() => b.close());
  b.set(before);
  t.at(delay, () => b.jump(after));
  t.over(delay + 900);
}, { big: true });
