/* Tournée — logique pure (testée) : ordre des cartes, tirage équitable des joueurs,
   gorgées selon l'intensité, règles (virus) qui s'arrêtent d'elles-mêmes. */
import { esc } from '../../core/ui.js';

/** Gorgées par carte selon l'intensité choisie : [min, max]. */
export const LEVELS = { soft: [1, 2], normal: [1, 3], strong: [2, 4] };
/** Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps. */
export const VIRUS_MIN = 6, VIRUS_MAX = 10, MAX_ACTIVE = 2;

const SLOTS = ['A', 'B', 'C'];
/** Nombre de joueurs distincts cités par une carte ({A}, {B}, {C}). */
export const slotsOf = card => SLOTS.filter(k => (card.x + (card.end || '')).includes(`{${k}}`)).length;

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Ordre du paquet : les cartes jamais vues d'abord (pas de répétition d'une soirée à l'autre),
 * puis les autres ; on évite deux cartes du même type à la suite.
 */
export function makeOrder(cards, seen = [], rnd = Math.random) {
  const s = new Set(seen);
  // tirage pondéré par le nombre de cartes restantes de chaque type, jamais deux fois le même type à la suite
  const spread = list => {
    const bags = {};
    shuffle(list, rnd).forEach(c => { (bags[c.t] = bags[c.t] || []).push(c); });
    const out = [];
    let prev = null;
    while (out.length < list.length) {
      const types = Object.keys(bags).filter(t => bags[t].length && t !== prev);
      const pool = types.length ? types : [prev];
      const w = k => bags[k].length ** 3;   // les gros paquets passent plus souvent : pas d'embouteillage à la fin
      let r = rnd() * pool.reduce((a, k) => a + w(k), 0), t = pool[0];
      for (const k of pool) { r -= w(k); if (r < 0) { t = k; break; } }
      out.push(bags[t].pop()); prev = t;
    }
    return out;
  };
  const fresh = spread(cards.filter(c => !s.has(c.id))), old = spread(cards.filter(c => s.has(c.id)));
  return [...fresh, ...old].map(c => c.id);
}

/** k joueurs différents, en priorité ceux qui ont été le moins cités (hasard entre ex æquo). */
export function pickPlayers(k, named, rnd = Math.random) {
  const idx = shuffle(named.map((_, i) => i), rnd);
  return idx.sort((a, b) => named[a] - named[b]).slice(0, k);
}

const plural = n => `${n} gorgée${n > 1 ? 's' : ''}`;
/** Texte final : prénoms en gras, gorgées tirées selon l'intensité ({S} = le double). */
export function resolve(text, names, picks, sips) {
  return text
    .replace(/\{([ABC])\}/g, (_, k) => `<b>${esc(names[picks[SLOTS.indexOf(k)]] ?? '?')}</b>`)
    .replace(/\{s\}/g, plural(sips)).replace(/\{S\}/g, plural(2 * sips));
}
export function rollSips(level, rnd = Math.random) {
  const [a, b] = LEVELS[level] || LEVELS.normal;
  return a + Math.floor(rnd() * (b - a + 1));
}

export function makeState(order, n) {
  return { order, pos: 0, shown: [], cur: -1, named: Array(n).fill(0), active: [], startedAt: Date.now() };
}

/** Cartes jouées (les fins de règle ne comptent pas). */
export const playedCount = st => st.shown.filter(c => c.t !== 'end').length;

/**
 * Carte suivante. Revient d'abord sur les cartes déjà vues si on était revenu en arrière,
 * puis termine une règle arrivée à échéance, sinon tire la prochaine carte jouable.
 * byId(id) → carte ; allow(card) → type autorisé par les options. Renvoie la carte affichée.
 */
export function next(st, { byId, names, level = 'normal', allow = () => true, rnd = Math.random, refill }) {
  if (st.cur < st.shown.length - 1) { st.cur++; return st.shown[st.cur]; }
  const due = st.active.findIndex(v => v.until <= st.shown.length);
  if (due >= 0) {
    const v = st.active.splice(due, 1)[0];
    st.shown.push({ id: v.id, t: 'end', html: v.end });
    st.cur = st.shown.length - 1;
    return st.shown[st.cur];
  }
  const n = names.length;
  for (let guard = 0; guard < 2 * (st.order.length + 1); guard++) {
    if (st.pos >= st.order.length) { if (!refill) return null; st.order = refill(); st.pos = 0; }
    const card = byId(st.order[st.pos++]);
    if (!card || slotsOf(card) > n || !allow(card)) continue;
    if (card.t === 'virus' && st.active.length >= MAX_ACTIVE) continue;
    const picks = pickPlayers(slotsOf(card), st.named, rnd);
    picks.forEach(i => { st.named[i]++; });
    const sips = rollSips(level, rnd);
    const shown = { id: card.id, t: card.t, html: resolve(card.x, names, picks, sips) };
    if (card.t === 'virus') {
      const len = VIRUS_MIN + Math.floor(rnd() * (VIRUS_MAX - VIRUS_MIN + 1));
      st.active.push({ id: card.id, until: st.shown.length + 1 + len, html: shown.html, end: resolve(card.end, names, picks, sips) });
    }
    st.shown.push(shown);
    st.cur = st.shown.length - 1;
    return shown;
  }
  return null;
}
export function back(st) { st.cur = Math.max(0, st.cur - 1); return st.shown[st.cur]; }
