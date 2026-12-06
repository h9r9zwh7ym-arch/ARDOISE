/* Tournée — logique pure (testée) : ordre des cartes, tirage équitable des joueurs,
   gorgées selon l'intensité, règles (virus) qui s'arrêtent d'elles-mêmes. */
import { esc } from '../../core/ui.js';

/** Gorgées par carte selon l'intensité choisie : [min, max]. */
export const LEVELS = { soft: [1, 2], normal: [1, 3], strong: [2, 4] };
/** Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps. */
export const VIRUS_MIN = 6, VIRUS_MAX = 10, MAX_ACTIVE = 2;

const SLOTS = ['A', 'B', 'C'];
/** Consignes ajoutées par l'app aux cartes qui ne donnent que l'essentiel (catégories en plus de Soirée). */
export const RULE = {
  never: 'Ceux qui l’ont déjà fait boivent {s}.',
  most: 'À trois, chacun pointe quelqu’un. Les plus désignés boivent {s}.',
  tod: 'Ni l’un ni l’autre : {S}.'
};
/** Texte complet d'une carte, avant de remplacer les jetons ({A}, {s}…). */
export function templ(card) {
  if (card.t === 'tod') {
    return `<span class="tc-q">{A}, action ou vérité ?</span><span class="tc-o"><i>Vérité</i>${card.v}</span>`
      + `<span class="tc-o"><i>Action</i>${card.a}</span><span class="tc-r">${card.r || RULE.tod}</span>`;
  }
  if (card.t === 'most') return `Qui de nous ${card.x} ?<span class="tc-r">${card.r || RULE.most}</span>`;
  if (card.t === 'never' && !/\{[sS]\}/.test(card.x)) return `${card.x}<span class="tc-r">${card.r || RULE.never}</span>`;
  return card.x;
}
/** Nombre de joueurs distincts cités par une carte ({A}, {B}, {C}). */
export const slotsOf = card => SLOTS.filter(k => (templ(card) + (card.end || '')).includes(`{${k}}`)).length;

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Ordre du paquet : les cartes jamais vues d'abord (pas de répétition d'une soirée à l'autre),
 * puis les autres ; on évite deux cartes du même type à la suite. Avec plusieurs catégories,
 * chacune a la même part du paquet, quelle que soit sa taille.
 */
export function makeOrder(cards, seen = [], rnd = Math.random) {
  const s = new Set(seen);
  // Chaque type est réparti régulièrement sur tout le paquet (la k-ième carte d'un type de n cartes
  // se place vers (k + hasard) / n) : les proportions restent les mêmes du début à la fin.
  // Puis deux cartes du même type à la suite sont séparées par un échange avec une carte plus loin.
  const spread = list => {
    const bags = {};
    shuffle(list, rnd).forEach(c => { (bags[c.t] = bags[c.t] || []).push(c); });
    const out = Object.values(bags).flatMap(b => b.map((c, k) => [(k + rnd()) / b.length, c]))
      .sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const fits = (c, j) => (!out[j - 1] || out[j - 1].t !== c.t) && (!out[j + 1] || out[j + 1].t !== c.t);
    for (let i = 1; i < out.length; i++) {
      if (out[i].t !== out[i - 1].t) continue;
      for (let j = i + 1; j < out.length; j++) {
        if (out[j].t === out[i - 1].t || (out[i + 1] && out[i + 1].t === out[j].t && j !== i + 1)) continue;
        const c = out[i]; out[i] = out[j]; out[j] = c;
        if (fits(out[j], j)) break;
        out[j] = out[i]; out[i] = c;   // l'échange recrée une paire : on annule et on cherche plus loin
      }
    }
    return out;
  };
  const packs = {};
  cards.forEach(c => { const p = c.p || 'soiree'; (packs[p] = packs[p] || []).push(c); });
  const queues = Object.keys(packs).sort().map(p => [...spread(packs[p].filter(c => !s.has(c.id))), ...spread(packs[p].filter(c => s.has(c.id)))]);
  if (queues.length < 2) return (queues[0] || []).map(c => c.id);
  // tirage « par sacs » : dans chaque série, chaque catégorie donne une carte, dans un ordre au hasard
  // (en évitant deux types identiques à la suite) ; les parts restent égales tout au long de la partie.
  // Pour éviter deux types identiques, on peut prendre l'une des 4 prochaines cartes d'une catégorie.
  const near = q => q.slice(0, 4);
  const out = [];
  let prev = null, bag = [];
  while (out.length < cards.length) {
    if (!bag.length) bag = shuffle(queues.filter(q => q.length), rnd);
    const q = bag.splice(Math.max(0, bag.findIndex(x => near(x).some(c => c.t !== prev))), 1)[0];
    const c = q.splice(Math.max(0, near(q).findIndex(x => x.t !== prev)), 1)[0];
    out.push(c.id); prev = c.t;
  }
  return out;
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
    const shown = { id: card.id, t: card.t, p: card.p || 'soiree', html: resolve(templ(card), names, picks, sips) };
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
