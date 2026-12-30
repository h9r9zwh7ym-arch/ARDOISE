/* Tournée — logique pure (testée) : ordre des cartes, tirage équitable des joueurs,
   gorgées selon l'intensité, règles (virus) qui s'arrêtent d'elles-mêmes.
   Jetons : {A} {B} {C} = joueurs tirés au sort, {P} = le ou la partenaire de {A} (jeux Couple, à deux),
   {s} = gorgées, {S} = le double, {W} = les mots secrets de « L'intrus » (un bouton par joueur). */
import { esc, icon } from '../../core/ui.js';

/** Gorgées par carte selon l'intensité choisie : [min, max]. */
export const LEVELS = { soft: [1, 2], normal: [1, 3], strong: [2, 4] };
/** Une règle dure entre 6 et 10 cartes ; deux règles au plus en même temps. */
export const VIRUS_MIN = 6, VIRUS_MAX = 10, MAX_ACTIVE = 2;

const SLOTS = ['A', 'B', 'C'];
/** Consignes ajoutées par l'app aux cartes qui ne donnent que l'essentiel (tout sauf Soirée). */
export const RULE = {
  never: 'Ceux qui l’ont déjà fait boivent {s}.',
  most: 'À trois, chacun pointe quelqu’un. Les plus désignés boivent {s}.',
  tod: 'Ni l’un ni l’autre : {S}.',
  prefer: 'À trois, chacun montre 1 ou 2 doigts. La minorité boit {s} et se justifie.',
  debat: 'Pour ou contre ? À trois, pouce en haut ou en bas. Le camp le moins nombreux a 30 secondes pour convaincre quelqu’un d’en face, sinon il boit {s}.',
  filtre: 'Réponds franchement, ou bois {S}.',
  dix: 'À trois, chacun montre sa note avec ses doigts. La plus basse et la plus haute s’expliquent : la moins convaincante boit {s}.',
  para: 'Réponds à voix haute par le prénom de quelqu’un ici. Il ou elle peut boire {s} pour connaître la question.',
  chrono: 'Pas trois réponses avant la fin du chrono : {s}.',
  ouinon: 'Sans te justifier. Qui veut l’histoire boit {s}, et tu dois alors tout raconter.',
  flag: 'À trois, pouce en bas (red flag) ou en haut (ça passe). La minorité boit {s} et se défend.',
  podium: 'Trois prénoms, sans te justifier. La première place boit {S}, les deux autres {s}. Pas de podium : tu bois {S}.',
  balance: '{B} peut boire {S} pour te faire taire. Rien à balancer : tu bois {s}.',
  intrus: 'Maintiens ton prénom pour lire ton mot. Puis chacun le décrit en un seul mot, en commençant par {A}, et on vote : l’intrus démasqué boit {S} ; sinon, tous les autres boivent {s}.',
  curseur: 'À trois, montrez de 0 (pas du tout d’accord) à 10 (totalement) avec vos doigts. Les deux plus éloignés s’affrontent ; les autres désignent le moins convaincant, qui boit {s}. Tous à 2 points près : tout le monde boit {s}.',
  twist: 'Pouce en haut (oui) ou en bas (non), et on en parle. Puis dévoilez la suite : ceux qui changent d’avis boivent {s} et s’expliquent. Personne ne bouge : tout le monde boit {s}.',
  phrase: 'Chacun finit la phrase à voix haute, sauf {A}, qui juge. La meilleure fin distribue {S}, la plus sage boit {s}.',
  // souvenirs d'une soirée passée : une question déjà posée à {A}, ou un vote
  mine: '{B}, tu étais là : qu’avait répondu {A} ? Trouvé : {A} boit {s}. Raté : tu bois {s}. Et la réponse a-t-elle changé depuis ?',
  ours: 'Revotez, pouce en haut ou en bas. Ceux qui ont changé d’avis boivent {s} et racontent pourquoi. Personne n’a bougé : tout le monde boit {s}.',
  couple: 'Puis {P} répond à la même question. Celui ou celle qui esquive boit {S}.',
  deux: 'À trois, pointez chacun l’un de vous deux. Même réponse : la personne désignée boit {s}. Pas d’accord : vous buvez {s} tous les deux, et chacun plaide sa cause.'
};
/** Chrono intégré à la carte (secondes), par type. */
export const TIMER = { debat: 30, chrono: 7 };
/**
 * Nombre de joueurs possible, par jeu : [min, max]. Paranoïa et L'intrus dès 3 (répondre par un prénom,
 * démasquer un intrus), le curseur et la phrase à finir aussi (il faut des juges), Podium dès 4 (trois autres joueurs à classer), les jeux Couple à deux seulement.
 */
export const PLAYERS = { para: [3], intrus: [3], curseur: [3], phrase: [3], podium: [4], nous: [2, 2], deux: [2, 2], couette: [2, 2] };
export const fits = (pack, n) => { const [a = 0, b = Infinity] = PLAYERS[pack] || []; return n >= a && n <= b; };
// « Commencer » : null si au moins un des jeux choisis se joue à n joueurs, sinon ce qu'il faut changer
// (mêmes mots que l'app pour le nombre de joueurs : « 2 joueurs au maximum » pour les jeux Couple seuls).
export function startBlock(packs, n) {
  if (packs.some(id => fits(id, n))) return null;
  const r = packs.map(id => PLAYERS[id] || []);
  const lo = Math.min(...r.map(([a = 0]) => a)), hi = Math.max(...r.map(([, b = Infinity]) => b));
  return n > hi ? `${hi} joueurs au maximum` : n < lo ? `Ajoutez au moins ${lo} joueurs` : `Aucun jeu pour ${n} joueurs`;
}

const timer = s => `<button type="button" class="tc-timer" data-act="to.timer" data-s="${s}">`
  + `<span class="tc-tl" aria-live="polite">Lancer le chrono</span><span class="tc-tn">${s} s</span><i class="tc-tb" aria-hidden="true"></i></button>`;
const secret = x => `<button type="button" class="tc-sec" data-act="to.peek" data-hold>`
  + `<span class="tc-sec-h">${icon('eye', 22)}Maintenir pour lire</span><span class="tc-sec-q">${x}</span></button>`;
/** « Et si… ? » : la suite reste cachée jusqu'à ce qu'on la touche, puis elle reste affichée. */
const twist = y => `<button type="button" class="tc-sec tc-suite" data-act="to.twist">`
  + `<span class="tc-sec-h">${icon('eye', 22)}Dévoiler la suite</span><span class="tc-sec-q" aria-live="polite">${y}</span></button>`;
/** « Le 1er octobre », « Le 12 mars 2025 » (autre année). */
function onThe(ts) {
  const d = new Date(ts), y = d.getFullYear(), day = d.getDate();
  return `Le ${day === 1 ? '1er' : day} ${d.toLocaleDateString('fr', { month: 'long' })}${y === new Date().getFullYear() ? '' : ` ${y}`}`;
}
/** La même carte, ramenée d'une soirée passée. */
export function souvenir(card, at) {
  if (['filtre', 'ouinon'].includes(card.t)) return `<span class="tc-q">${onThe(at)}, {A} a eu cette question :</span>« ${card.x.replace('{A}, ', '').replace(/^./, c => c.toUpperCase())} »<span class="tc-r">${RULE.mine}</span>`;
  return `<span class="tc-q">${onThe(at)}, vous aviez voté :</span>${card.t === 'flag' ? `Red flag ? ${card.x}` : `« ${card.x} »`}<span class="tc-r">${RULE.ours}</span>`;
}
/**
 * L'intrus : un bouton par joueur (son prénom ; son mot tant que le doigt appuie). Tout le monde a le même
 * mot, sauf un joueur tiré au hasard, qui a le mot voisin… sans le savoir. Le mot commun est tiré lui aussi.
 */
export function words(card, names, rnd = Math.random) {
  const [major, minor] = rnd() < 0.5 ? [card.a, card.b] : [card.b, card.a];
  const k = Math.floor(rnd() * names.length);
  const cols = names.length === 4 ? 2 : Math.min(3, names.length);
  return `<span class="tc-mots" style="--cols:${cols}">${names.map((nm, i) => `<button type="button" class="tc-sec tc-mot" data-act="to.peek" data-hold>`
    + `<span class="tc-sec-h">${esc(nm)}</span><span class="tc-sec-q">${esc(i === k ? minor : major)}</span></button>`).join('')}</span>`;
}

/** Texte complet d'une carte, avant de remplacer les jetons ({A}, {s}…). */
export function templ(card) {
  const rule = def => `<span class="tc-r">${card.r || def}</span>`;
  switch (card.t) {
    case 'tod': return `<span class="tc-q">{A}, action ou vérité ?</span><span class="tc-o"><i>Vérité</i>${card.v}</span>`
      + `<span class="tc-o"><i>Action</i>${card.a}</span>${rule(RULE.tod)}`;
    case 'most': return `Qui de nous ${card.x} ?${rule(RULE.most)}`;
    case 'prefer': return `<span class="tc-q">${card.q || 'Tu préfères…'}</span><span class="tc-o"><i>1</i>${card.a}</span>`
      + `<span class="tc-o"><i>2</i>${card.b}</span>${rule(RULE.prefer)}`;
    case 'debat': return `« ${card.x} »${rule(RULE.debat)}${timer(TIMER.debat)}`;
    case 'curseur': return `« ${card.x} »${rule(RULE.curseur)}`;
    case 'twist': return `${card.x}${twist(card.y)}${rule(RULE.twist)}`;
    case 'phrase': return `${card.x}${rule(RULE.phrase)}`;
    case 'filtre': return `${card.x}${rule(RULE.filtre)}`;
    case 'dix': return `<span class="tc-q">C’est un 10, mais…</span>${card.x}${rule(RULE.dix)}`;
    case 'para': return `<span class="tc-q">{A}, prends le téléphone et lis la question en secret.</span>${secret(card.x)}${rule(RULE.para)}`;
    case 'chrono': return `${card.x}${rule(RULE.chrono)}${timer(TIMER.chrono)}`;
    case 'ouinon': return `<span class="tc-q">{A}, oui ou non ?</span>${card.x}${rule(RULE.ouinon)}`;
    case 'flag': return `<span class="tc-q">Red flag ou pas ?</span>${card.x}${rule(RULE.flag)}`;
    case 'podium': return `<span class="tc-q">{A}, ton podium :</span>${card.x}${rule(RULE.podium)}`;
    case 'balance': return `<span class="tc-q">{A}, balance sur {B} :</span>${card.x}${rule(RULE.balance)}`;
    case 'intrus': return `<span class="tc-q">Un seul joueur a un mot différent… sans le savoir.</span>{W}${rule(RULE.intrus)}`;
    case 'couple': case 'couette': return `${card.x}${rule(RULE.couple)}`;
    case 'deux': return `Qui de nous deux ${card.x} ?${rule(RULE.deux)}`;
    case 'never': return /\{[sS]\}/.test(card.x) ? card.x : `${card.x}${rule(RULE.never)}`;
    default: return card.x;
  }
}
/** Carte jouable à n joueurs ? */
export const playable = (card, n) => slotsOf(card) <= n && fits(card.p || 'soiree', n) && fits(card.t, n);
/** Nombre de joueurs distincts cités par une carte ({A}, {B}, {C}). */
export const slotsOf = card => SLOTS.filter(k => (templ(card) + (card.end || '')).includes(`{${k}}`)).length;

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Ordre du paquet : les cartes jamais vues d'abord (pas de répétition d'une soirée à l'autre),
 * puis les autres, dans l'ordre de leur rang (memory.js) ; `seen` : liste d'identifiants, ou Map id → rang ; on évite deux cartes du même type à la suite. Avec plusieurs catégories,
 * chacune a la même part du paquet, quelle que soit sa taille.
 */
export function makeOrder(cards, seen = [], rnd = Math.random) {
  const s = seen instanceof Map ? seen : new Map(seen.map(id => [id, 0]));
  // Chaque type est réparti régulièrement sur tout le paquet (la k-ième carte d'un type de n cartes
  // vise la place (k + hasard) / n) : les proportions restent les mêmes du début à la fin.
  // On suit cet ordre en prenant, si besoin, la première carte d'un autre type que la précédente ;
  // un type qui pèse plus de la moitié de ce qui reste passe d'abord, sinon des paires deviendraient
  // inévitables. On obtient ainsi le moins possible de cartes du même type à la suite.
  const spread = list => {
    const bags = {};
    shuffle(list, rnd).forEach(c => { (bags[c.t] = bags[c.t] || []).push(c); });
    const want = Object.values(bags).flatMap(b => b.map((c, k) => [(k + rnd()) / b.length, c]))
      .sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const left = {};
    want.forEach(c => { left[c.t] = (left[c.t] || 0) + 1; });
    const out = [];
    let prev = null;
    while (want.length) {
      const half = Math.ceil((want.length - 1) / 2);
      const urgent = Object.keys(left).find(t => t !== prev && left[t] > half);
      const k = Math.max(0, want.findIndex(c => (urgent ? c.t === urgent : c.t !== prev)));
      const c = want.splice(k, 1)[0];
      left[c.t]--; out.push(c); prev = c.t;
    }
    return out;
  };
  const packs = {};
  cards.forEach(c => { const p = c.p || 'soiree'; (packs[p] = packs[p] || []).push(c); });
  const queues = Object.keys(packs).sort().map(p => {
    const known = {};
    packs[p].forEach(c => { if (s.has(c.id)) (known[s.get(c.id)] = known[s.get(c.id)] || []).push(c); });
    return [...spread(packs[p].filter(c => !s.has(c.id))), ...Object.keys(known).sort((a, b) => a - b).flatMap(k => spread(known[k]))];
  });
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

const plural = n => `${n}\u00a0gorgée${n > 1 ? 's' : ''}`;   // insécable : « 1 gorgée » jamais coupé
/**
 * Texte final : prénoms en gras, gorgées tirées selon l'intensité ({S} = le double).
 * {P} : l'autre joueur quand on joue à deux (le ou la partenaire de {A}), sinon « ta moitié ».
 */
export function resolve(text, names, picks, sips) {
  const other = names.length === 2 ? names.findIndex((_, i) => !picks.includes(i)) : -1;
  return text
    .replace(/\{([ABC])\}/g, (_, k) => `<b>${esc(names[picks[SLOTS.indexOf(k)]] ?? '?')}</b>`)
    .replace(/\{P\}/g, other >= 0 ? `<b>${esc(names[other])}</b>` : 'ta moitié')
    .replace(/\{s\}/g, plural(sips)).replace(/\{S\}/g, plural(2 * sips))
    // typographie française : espace fine insécable avant « ? ! : ; » et dans les guillemets (pas de « ? » seul en début de ligne)
    .replace(/ ([?!:;»])/g, '\u202f$1').replace(/« /g, '«\u202f');
}
export function rollSips(level, rnd = Math.random) {
  const [a, b] = LEVELS[level] || LEVELS.normal;
  return a + Math.floor(rnd() * (b - a + 1));
}

/** `recalls` : souvenirs à glisser dans la partie, { id, at, a, b, after } (après combien de cartes). */
export function makeState(order, n, recalls = []) {
  return { recalls, order, pos: 0, shown: [], cur: -1, named: Array(n).fill(0), active: [], startedAt: Date.now() };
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
  const n = names.length, r = st.recalls && st.recalls[0];
  if (r && playedCount(st) >= r.after) {
    st.recalls.shift();
    const card = byId(r.id);
    if (card && allow(card)) {
      st.shown.push({ id: card.id, t: 'souvenir', p: card.p || 'soiree', html: resolve(souvenir(card, r.at), names, [r.a, r.b], rollSips(level, rnd)) });
      st.cur = st.shown.length - 1;
      return st.shown[st.cur];
    }
  }
  for (let guard = 0; guard < 2 * (st.order.length + 1); guard++) {
    if (st.pos >= st.order.length) { if (!refill) return null; st.order = refill(); st.pos = 0; }
    const card = byId(st.order[st.pos++]);
    if (!card || !playable(card, n) || !allow(card)) continue;
    if (card.t === 'virus' && st.active.length >= MAX_ACTIVE) continue;
    const picks = pickPlayers(slotsOf(card), st.named, rnd);
    picks.forEach(i => { st.named[i]++; });
    const sips = rollSips(level, rnd);
    let html = resolve(templ(card), names, picks, sips);
    if (card.t === 'intrus') html = html.replace('{W}', words(card, names, rnd));
    const shown = { id: card.id, t: card.t, p: card.p || 'soiree', html };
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
/** La carte d'après, tirée d'avance sur une copie : { card, st }, où `st` est la partie une fois qu'on y est ; null s'il n'y en a plus. */
export function peek(st, opts) {
  const copy = JSON.parse(JSON.stringify(st)), card = next(copy, opts);
  return card && { card, st: copy };
}
export function back(st) { st.cur = Math.max(0, st.cur - 1); return st.shown[st.cur]; }
