/* Module « Purple » (jeu à boire) pour Ardoise.
   L'app tire les cartes : chacun parie rouge, noir ou purple, la pile grossit à chaque bonne
   réponse, et le premier qui se trompe boit la pile. Les gorgées sont comptées toutes seules. */
import * as P from './logic.js';
import { RULES_HTML } from './rules-fr.js';
import { cardHtml, sipsRows, sipsStatus } from '../shared/cards.js';
import { withScores, sipsActions } from '../shared/sips.js';
import { esc, avatar, icon, plural, buzz } from '../../core/ui.js';
import { play } from '../../core/sound.js';

const OPTIONS = [
  { key: 'pass', label: 'Passer la main', type: 'choice', def: '3',
    choices: [['2', 'Après 2'], ['3', 'Après 3'], ['5', 'Après 5']],
    desc: o => `Après ${P.need(o)} bonnes réponses d’affilée, on peut passer la pile au joueur suivant.` },
  { key: 'cap', label: 'Plafond de gorgées', type: 'choice', def: '0',
    choices: [['0', 'Aucun'], ['10', '10'], ['5', '5']],
    desc: o => (+o.cap ? `Un raté coûte au plus ${o.cap} gorgées, même si la pile est plus grosse.` : 'On boit toute la pile, quelle que soit sa taille.') },
  { key: 'plusMinus', label: 'Plus ou moins', type: 'toggle', def: false,
    desc: () => 'On peut aussi parier que la carte suivante sera plus forte ou plus faible que celle du dessus de la pile (As le plus fort, égalité = raté).' }
];
const GUESS = { red: 'Rouge', black: 'Noir', purple: 'Purple', plus: 'Plus', minus: 'Moins' };

let fresh = false;   // vrai juste après un tirage : la carte se retourne à l'affichage

function reveal(st, names) {
  const s = st.shown;
  if (!s) return `<div class="dk-reveal empty"><p class="hint center">Rouge, noir ou purple ?<br>Purple : les deux prochaines cartes sont de couleurs différentes.</p></div>`;
  const cards = s.cards.map(c => cardHtml(c, { cls: fresh ? 'deal' : '' })).join('');
  const verdict = s.ok
    ? `<p class="dk-v ok">${icon('check', 20)} ${GUESS[s.guess]}, bien vu !</p>`
    : `<p class="dk-v ko">Raté ! <b>${esc(names[s.by])}</b> boit <b>${plural(s.sips, 'gorgée', 'gorgées')}</b></p>`;
  return `<div class="dk-reveal ${s.ok ? '' : 'miss'}"><div class="dk-cards">${cards}</div>${verdict}</div>`;
}

function roundScreen(api, game) {
  const st = game.st, names = api.names(game), n = names.length, o = game.options;
  const who = st.player, size = st.pile.length, need = P.need(o);
  const html = `
    <section class="dk-turn">
      <span class="dk-k">Au tour de</span>
      <h2 class="dk-who">${avatar(names[who], 'lead')}${esc(names[who])}</h2>
      <div class="dk-pile">
        <div class="pile">${size ? `${cardHtml(st.last, { cls: 'sm' })}<span class="pile-n">${size}</span>` : '<span class="pc sm slot"></span>'}</div>
        <div class="dk-pile-t"><b>${size ? plural(size, 'carte', 'cartes') + ' dans la pile' : 'Pile vide'}</b>
          <span>Raté : ${P.missSips(size, 1, o)} gorgée${P.missSips(size, 1, o) > 1 ? 's' : ''} · purple raté : ${P.missSips(size, 2, o)}</span></div>
      </div>
      <div class="dots" aria-label="${st.streak} bonne${st.streak > 1 ? 's' : ''} réponse${st.streak > 1 ? 's' : ''} sur ${need} pour passer la main">
        ${Array.from({ length: need }, (_, k) => `<i class="${k < st.streak ? 'on' : ''}"></i>`).join('')}
        <span>${st.streak >= need ? 'Tu peux passer la main' : `${need - Math.min(st.streak, need)} avant de pouvoir passer la main`}</span></div>
    </section>
    ${reveal(st, names)}`;
  fresh = false;
  const pm = o.plusMinus && st.last;
  return {
    title: `Tour ${game.cur + 1}`, sub: 'Purple',
    right: `<button class="icon-btn" data-act="menu" aria-label="Options de la partie">${icon('more')}</button>`,
    body: html,
    bar: `<div class="guess">
        <button class="btn btn-secondary g-red" data-act="pu.guess" data-v="red"><span class="sy red">♥♦</span>Rouge</button>
        <button class="btn btn-secondary" data-act="pu.guess" data-v="black"><span class="sy">♠♣</span>Noir</button>
        <button class="btn btn-secondary" data-act="pu.guess" data-v="purple"><span class="sy"><span class="red">♥</span>♠</span>Purple</button>
      </div>
      ${pm ? `<div class="btn-row"><button class="btn btn-secondary" data-act="pu.guess" data-v="plus">Plus fort</button>
        <button class="btn btn-secondary" data-act="pu.guess" data-v="minus">Plus faible</button></div>` : ''}
      ${P.canPass(st, o) ? `<button class="btn btn-primary" data-act="pu.pass">Passer la pile à ${esc(names[(who + 1) % n])} ${icon('next', 20)}</button>` : ''}`
  };
}

export default withScores({
  id: 'purple',
  icon: 'cards',
  kind: 'drink',
  name: 'Purple',
  tagline: 'Rouge, noir ou purple ? · 2 à 12 joueurs',
  players: { min: 2, max: 12 },
  winner: 'highest',
  formats: [],
  options: OPTIONS,
  optionsSub: 'Réglages de la table',
  rulesHtml: RULES_HTML,
  manualEnd: true,
  roundChart: false,   // un tour = un seul perdant : le graphique par tour serait presque vide
  unit: v => (Math.abs(v) > 1 ? 'gorgées' : 'gorgée'),
  roundsLabel: v => plural(v, 'tour', 'tours'),

  defaultOptions() { return Object.fromEntries(OPTIONS.map(d => [d.key, d.def])); },
  visibleOptions() { return OPTIONS; },
  optionsSummary(o) {
    return [`Passer après ${P.need(o)}`, +o.cap ? `${o.cap} gorgées max` : '', o.plusMinus ? 'Plus ou moins' : ''].filter(Boolean).join(' · ');
  },

  setup(game) {
    const n = game.playerIds.length;
    game.st = P.makeState(); game.st.player = (game.dealer || 0) % n;
    game.rounds = [P.makeRound(n)]; game.cur = 0;
    return game;
  },
  prepareRound(game) { while (game.rounds.length <= game.cur) game.rounds.push(P.makeRound(game.playerIds.length)); },
  isOver: () => false,
  roundPoints(game, r) { return game.rounds[r].sips.slice(); },
  validateRound: () => ({ ok: true, msg: null }),
  roundHead(game, r) { const R = game.rounds[r]; return { label: `T${r + 1}`, sub: R.size ? `${R.size}c` : '', long: R.size ? `pile de ${R.size} cartes` : '' }; },
  progress(game) { return { total: null, ratio: null, label: `Tour ${game.cur + 1}` }; },
  nextLabel: () => 'Reprendre',
  endStats(game, names) {
    let big = null, best = { v: 0, i: 0 }, purples = 0;
    game.rounds.forEach(x => {
      const s = x.sips.reduce((a, b) => a + b, 0);
      if (x.loser !== null && (!big || s > big.s)) big = { s, i: x.loser };
      x.best.forEach((v, i) => { if (v > best.v) best = { v, i }; });
      purples += x.purple.reduce((a, b) => a + b, 0);
    });
    return [
      { v: big ? big.s : 0, l: big ? `gorgées, plus gros raté · ${esc(names[big.i])}` : 'gorgées, plus gros raté' },
      { v: best.v, l: best.v ? `bonnes réponses d’affilée · ${esc(names[best.i])}` : 'bonnes réponses d’affilée' },
      { v: purples, l: purples > 1 ? 'purples réussis' : 'purple réussi' }
    ];
  },
  roundScreen,
  editorBody(api, game, draft) { return { body: sipsRows(api.names(game), draft.round.sips, 'ed'), status: sipsStatus(draft.round) }; },

  actions(api) {
    return {
      ...sipsActions(api),
      'pu.guess': d => {
        const g = api.game(), n = g.playerIds.length, R = g.rounds[g.cur];
        const res = P.play(g.st, R, d.v, g.options);
        fresh = true;
        play('carte');
        play(res.ok ? 'juste' : 'rate', { delay: 260 });
        if (res.ok) buzz(10);
        else {
          // le tour est fini : il est enregistré tout de suite, la pile repart à zéro
          buzz([30, 60, 30]);
          g.cur++; g.rounds.push(P.makeRound(n));
          P.nextPile(g.st, n);
        }
        api.save(); api.render();
      },
      'pu.pass': () => { const g = api.game(); P.pass(g.st, g.playerIds.length); buzz(16); play('carte', { rate: .88 }); api.save(); api.render(true); }
    };
  }
});
