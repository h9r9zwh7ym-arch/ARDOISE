/* Module de jeu « Skyjo » pour Ardoise.
   À la fin de chaque manche, on touche qui a fermé, puis on saisit la grille de chacun sur le pavé :
   son total, ou ses cartes une par une ; l'app applique la règle du doublement et arrête
   la partie dès qu'un joueur atteint 100 points. */
import * as SJ from './scoring.js';
import { RULES_HTML } from './rules-fr.js';
import { esc, avatar, icon, numField, plural, update, setTally, tic } from '../../core/ui.js';
import { fit, nameRow, reveal, onKeyboard } from '../shared/entry.js';

// Pas de variante : la notice officielle n'en propose aucune.
const OPTIONS = [];

const fmtScore = v => (typeof v === 'number' ? String(v) : '');

const minus = v => String(v).replace('-', '−');

/* ═══════════ Saisie de la manche en cours ═══════════ */
// Case active et saisie en cours (non enregistrées : seul le score l'est, à chaque touche)
let entry = null, byCard = false;
function entryFor(game) {
  const key = `${game.id}:${game.cur}`, { scores } = game.rounds[game.cur];
  if (!entry || entry.key !== key || entry.i >= scores.length) {
    const i = Math.max(0, scores.indexOf(null));
    entry = { key, i, text: fmtScore(scores[i]), fresh: true, cards: scores.map(() => []) };
  }
  return entry;
}
const isFull = R => R.scores.every(v => typeof v === 'number');

const closerRow = (R, p, names) => `<div class="roles one" style="${fit(names)}">${nameRow({ key: 'closer', label: 'Qui a fermé la manche\u202f?', names, on: R.closer, act: 'sj.closer', data: `data-p="${p}"` })}</div>`;

function subOf(R, i, total, cards = 0) {
  const v = R.scores[i];
  if (typeof v !== 'number') return `Total ${minus(total)}`;
  if (R.closer === i && isFull(R) && SJ.isDoubled(R)) return `<b class="neg">Doublé : ${v} → ${v * 2}</b> · Total ${minus(total + v * 2)}`;
  return `Total ${minus(total)} → <b>${minus(total + v)}</b>${cards ? ` · ${plural(cards, 'carte', 'cartes')}` : ''}`;
}

const key = (k, label, cls = '', aria = '') => `<button class="kp-k ${cls}" data-act="sj.key" data-k="${k}" ${aria ? `aria-label="${aria}"` : ''}>${label}${tic()}</button>`;
const erase = aria => key('back', icon('backspace', 24), 'op', aria);
const mode = (label, cls) => `<button class="kp-k op word ${cls}" data-act="sj.mode">${label}${tic()}</button>`;
const NUMBERS = `${key(1, 1)}${key(2, 2)}${key(3, 3)}${erase('Effacer')}${key(4, 4)}${key(5, 5)}${key(6, 6)}${key('neg', '±', 'op', 'Changer le signe')}
  ${key(7, 7)}${key(8, 8)}${key(9, 9)}${mode('Cartes', 'tall')}${key(0, 0, 'zero')}`;
const GRID = `${SJ.CARDS.map(v => `<button class="kp-k" data-act="sj.card" data-v="${v}" aria-label="Carte ${v}">${minus(v)}${tic()}</button>`).join('')}${erase('Retirer la dernière carte')}${mode('Au total', 'wide')}`;

/** Le bouton du bas : ce qui manque, ou la suite. */
function goOf(R, e, names) {
  if (isFull(R)) return R.closer === null || R.closer === undefined ? { label: 'Qui a fermé la manche\u202f?' } : { ok: true, label: 'Valider la manche' };
  return typeof R.scores[e.i] === 'number' ? { ok: true, next: true, label: 'Joueur suivant' } : { label: `Score de ${esc(names[e.i])}\u202f?` };
}

function roundScreen(api, game) {
  const R = game.rounds[game.cur], names = api.names(game), t = api.totals(game), e = entryFor(game), go = goOf(R, e, names);
  const rows = names.map((n, i) => {
    const on = i === e.i, text = on ? e.text : fmtScore(R.scores[i]);
    return `<li><button class="kp-row ${on ? 'on' : ''}" data-act="sj.sel" data-i="${i}" aria-pressed="${on}">
      <span class="row-txt"><span class="row-t">${esc(n)}</span><span class="row-s">${subOf(R, i, t[i], e.cards[i].length)}</span></span>
      <span class="kp-cell"><b class="${!text ? 'ph' : on && e.fresh ? 'sel' : ''}">${text ? minus(text) : on ? '' : '—'}</b></span></button></li>`;
  }).join('');
  return {
    title: `Manche ${game.cur + 1}`,
    sub: 'Fin de partie à 100 points',
    right: `<button class="icon-btn" data-act="rules" data-game="skyjo" aria-label="Règles">${icon('book')}</button>`,
    body: `${closerRow(R, 'sj', names)}<ul class="card list kp-list tight">${rows}</ul>`,
    bar: `<div class="kp ${byCard ? 'cards' : ''}" id="sj-kp" data-key="${byCard ? 'cards' : 'numbers'}" role="group" aria-label="${byCard ? 'Cartes de la grille' : 'Pavé numérique'}">${byCard ? GRID : NUMBERS}</div>
      <button class="btn btn-primary ${go.ok ? '' : 'todo'}" id="sj-go" data-act="sj.go">${go.label}${tic()}</button>`,
    after: () => reveal(document.querySelector('.kp-row.on'), false)
  };
}

/* ═══════════ Modification d'une manche validée (clavier du téléphone) ═══════════ */
function edSub(R, i, total) {
  const v = R.scores[i];
  return R.closer === i && isFull(R) && SJ.isDoubled(R) ? `<b class="neg">Doublé : ${v} → ${v * 2}</b>` : `Total ${minus(total)}`;
}
function statusOf(round) {
  const c = SJ.checkRound(round);
  if (!c.ok) return { ok: false, html: `${icon('alert', 18)}<span>${c.msg}</span>` };
  return { ok: true, html: `${icon('check', 18)}<span>${SJ.isDoubled(round) ? 'Scores complets · doublement appliqué' : 'Scores complets'}</span>` };
}
function editorBody(api, game, draft) {
  const names = api.names(game), R = draft.round;
  return {
    body: `${closerRow(R, 'ed', names)}<ul class="card list">${names.map((n, i) => `<li class="prow"><div class="prow-main">${avatar(n)}
        <div class="prow-txt"><span class="prow-n">${esc(n)}</span><span class="prow-s" id="sj-eds${i}">${edSub(R, i, draft.after[i])}</span></div>
        ${numField({ id: `sj-ed${i}`, value: fmtScore(R.scores[i]), input: 'sj.edv', enter: 'sj.ednext', data: { i }, label: `Score de ${n}`, signed: true, signAct: 'sj.edsign' })}
      </div></li>`).join('')}</ul>`,
    status: statusOf(R)
  };
}

/* ═══════════ Le module ═══════════ */
export default {
  id: 'skyjo',
  icon: 'grid',
  name: 'Skyjo',
  tagline: 'Le plus petit score gagne · 2 à 8 joueurs',
  players: { min: 2, max: 8 },
  winner: 'lowest',
  formats: [],
  options: OPTIONS,
  rulesHtml: RULES_HTML,

  defaultOptions() { return {}; },
  visibleOptions() { return OPTIONS; },
  optionsSummary() { return 'Règles officielles'; },

  setup(game) { game.rounds = [SJ.makeRound(game.playerIds.length)]; game.cur = 0; return game; },
  /** Manche suivante (le nombre de manches n'est pas fixé à l'avance). */
  prepareRound(game) {
    while (game.rounds.length <= game.cur) game.rounds.push(SJ.makeRound(game.playerIds.length));
  },
  isOver(game) {
    const n = Math.min(game.cur, game.rounds.length);
    if (!n) return false;
    const t = game.playerIds.map(() => 0);
    for (let r = 0; r < n; r++) SJ.roundPoints(game.rounds[r]).forEach((p, i) => { t[i] += p; });
    return t.some(v => v >= SJ.TARGET);
  },
  roundPoints(game, r) { return SJ.roundPoints(game.rounds[r]); },
  validateRound(game, R) { return SJ.checkRound(R); },
  roundHead(game, r) { return { label: `M${r + 1}`, sub: '', long: '' }; },
  progress(game, totals) {
    const max = totals && totals.length ? Math.max(0, ...totals) : 0;
    return { total: SJ.TARGET, ratio: Math.min(1, max / SJ.TARGET), label: `Manche ${game.cur + 1} · ${max} / ${SJ.TARGET} points` };
  },
  nextLabel(game) { return `Manche ${game.cur + 1}`; },
  endStats(game, names) {
    let best = { v: Infinity }, doubled = 0;
    game.rounds.forEach(R => {
      const p = SJ.roundPoints(R);
      p.forEach((v, i) => { if (v < best.v) best = { v, who: names[i] }; });
      if (SJ.isDoubled(R)) doubled++;
    });
    return [
      { v: game.rounds.length, l: game.rounds.length > 1 ? 'manches' : 'manche' },
      { v: best.v === Infinity ? '—' : best.v, l: `meilleure manche · ${esc(best.who || '')}` },
      { v: doubled, l: doubled > 1 ? 'scores doublés' : 'score doublé' }
    ];
  },

  roundScreen,
  editorBody,

  actions(api) {
    const g = () => api.game();
    const R = () => g().rounds[g().cur];
    const changed = () => { api.save(); api.render(); };
    const select = i => { entry.i = i; entry.text = fmtScore(R().scores[i]); entry.fresh = true; };
    const act = {
      sel: i => { entryFor(g()); if (i !== entry.i) { select(i); api.render(); } },
      step: d => { const n = R().scores.length; entryFor(g()); act.sel((entry.i + d + n) % n); },
      key: k => {
        const e = entryFor(g()), hand = e.cards[e.i];
        if (k === 'back' && byCard && hand.length) { hand.pop(); act.sum(); return; }
        e.cards[e.i] = [];   // tapé au total : ce ne sont plus ces cartes-là
        e.text = SJ.typeKey(e.text, k, e.fresh); e.fresh = false;
        R().scores[e.i] = SJ.parseScore(e.text);
        changed();
      },
      sum: () => {
        const e = entry, hand = e.cards[e.i];
        R().scores[e.i] = hand.length ? hand.reduce((a, b) => a + b, 0) : null;
        e.text = fmtScore(R().scores[e.i]); e.fresh = false;
        changed();
      },
      go: () => {
        const r = R(), e = entryFor(g()), go = goOf(r, e, api.names(g())), n = r.scores.length;
        if (!go.ok) api.shake('sj-go');
        else if (!go.next) { entry = null; api.finishRound(g()); }
        else act.sel(Array.from({ length: n }, (_, k) => (e.i + 1 + k) % n).find(i => typeof r.scores[i] !== 'number'));
      }
    };
    onKeyboard('sj-kp', key => {
      const k = /^\d$/.test(key) ? key : { Backspace: 'back', Delete: 'back', '-': 'neg' }[key];
      if (k) act.key(k);
      else if (key === 'Enter') act.go();
      else if (key === 'ArrowDown' || key === 'ArrowUp') act.step(key === 'ArrowDown' ? 1 : -1);
      else return false;
      return true;
    });
    // édition d'une manche validée : mise à jour ciblée, pour garder le clavier ouvert
    const edPatch = () => {
      const d = api.draft(); if (!d) return;
      d.after = api.previewTotals(g(), d.r, d.round);
      d.after.forEach((v, i) => { const el = document.getElementById(`sj-eds${i}`); if (el) update(el, edSub(d.round, i, v)); });
      setTally(document.getElementById('ed-tally'), statusOf(d.round));
    };
    return {
      'sj.key': d => act.key(d.k),
      'sj.card': d => { const e = entryFor(g()); if (e.cards[e.i].length < 12) { e.cards[e.i].push(+d.v); act.sum(); } },
      'sj.mode': () => { byCard = !byCard; api.render(); },
      'sj.sel': d => act.sel(+d.i),
      'sj.go': () => act.go(),
      'sj.closer': d => {
        const r = d.p === 'ed' ? api.draft().round : R();
        r.closer = r.closer === +d.i ? null : +d.i;
        if (d.p === 'ed') api.editorRefresh(); else changed();
      },
      'sj.edv': (value, el) => { api.draft().round.scores[+el.dataset.i] = SJ.parseScore(value); edPatch(); },
      'sj.ednext': (value, el) => {
        const next = document.getElementById(`sj-ed${+el.dataset.i + 1}`);
        if (next) next.focus(); else el.blur();
      },
      'sj.edsign': d => {
        const s = api.draft().round.scores, i = +d.i, el = document.getElementById(`sj-ed${i}`);
        if (typeof s[i] === 'number') { s[i] = -s[i] || 0; if (el) el.value = String(s[i]); edPatch(); }
        else if (el) { el.value = '-'; el.focus(); }
      }
    };
  }
};
