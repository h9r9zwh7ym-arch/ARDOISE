import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, TYPES, PACKS } from '../src/games/tournee/cards.js';
import { slotsOf, makeOrder, pickPlayers, resolve, rollSips, makeState, next, back, playedCount, MAX_ACTIVE, templ, RULE, TIMER } from '../src/games/tournee/logic.js';

const byId = id => CARDS.find(c => c.id === id);
const packOf = c => c.p || 'soiree';
const SOIREE = CARDS.filter(c => packOf(c) === 'soiree');
// hasard reproductible pour les tests d'ordre
const rng = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

test('Paquet : identifiants uniques, types connus, chaque règle a sa fin', () => {
  assert.equal(new Set(CARDS.map(c => c.id)).size, CARDS.length);
  assert.ok(CARDS.length >= 150);
  CARDS.forEach(c => {
    assert.ok(TYPES[c.t], c.id);
    if (c.t === 'virus') assert.ok(c.end, c.id);
    if (c.t === 'tod') assert.ok(c.v && c.a, c.id);
    else if (c.t === 'prefer') assert.ok(c.a && c.b, c.id);
    else assert.ok(c.x, c.id);
    assert.ok(!/\{[^ABCsS]\}/.test(templ(c)), c.id);
    assert.ok(/\{[sS]\}/.test(templ(c)) || ['game', 'virus', 'give'].includes(c.t), `${c.id} : pas de gorgées`);
  });
});

test('Jeux : chaque carte a un jeu connu, chaque jeu est bien fourni et rangé dans un groupe', () => {
  const ids = PACKS.map(p => p.id);
  assert.deepEqual(ids, ['soiree', 'jamais', 'qui', 'av', 'chrono', 'debat', 'filtre', 'prefer', 'dix', 'para', 'hot']);
  CARDS.forEach(c => assert.ok(ids.includes(packOf(c)), c.id));
  PACKS.forEach(p => assert.ok(CARDS.filter(c => packOf(c) === p.id).length >= 40, p.id));
  assert.deepEqual(PACKS.filter(p => p.hot).map(p => p.id), ['hot']);
  // groupes contigus (un intertitre par groupe dans la liste), 18+ à part et en dernier
  const groups = PACKS.map(p => p.group);
  assert.ok(groups.every(Boolean));
  assert.deepEqual([...new Set(groups)], ['Classiques', 'Pour débattre', '18+']);
  assert.ok(groups.every((g, k) => k === 0 || g === groups[k - 1] || !groups.slice(0, k).includes(g)));
  assert.equal(PACKS.find(p => p.group === '18+').id, 'hot');
});

test('Pas de cartes « bateau »', () => {
  const text = c => [c.x, c.v, c.a, c.b, c.end].filter(Boolean).join(' ');
  const cliches = [/main gauche/i, /capitaine/i, /pierre-feuille-ciseaux/i, /petit doigt/i, /^Thème/, /pouce contre pouce/i,
    /chaussettes/i, /dauphin/i, /squats/i, /portent quelque chose de noir/i, /nés en hiver/i, /touche[rz]? son nez/i,
    /Tout le monde boit \{s\}\. Pas de raison/, /dernier à lever la main/i, /concours de regard/i, /pile ou face/i];
  CARDS.forEach(c => cliches.forEach(re => assert.ok(!re.test(text(c)), `${c.id} : ${re}`)));
  // une même phrase ne revient pas deux fois
  const seen = new Map();
  CARDS.forEach(c => { const k = text(c).toLowerCase(); assert.ok(!seen.has(k), `${c.id} = ${seen.get(k)}`); seen.set(k, c.id); });
});

test('Jeux qui font débattre : consigne, chrono et question secrète ajoutés par l’app', () => {
  const one = t => CARDS.find(c => c.t === t);
  const d = templ(one('debat'));
  assert.ok(d.startsWith(`« ${one('debat').x} »`) && d.includes(RULE.debat));
  assert.ok(d.includes(`data-act="to.timer" data-s="${TIMER.debat}"`) && TIMER.debat === 30);
  const ch = templ(one('chrono'));
  assert.ok(ch.includes(`data-s="${TIMER.chrono}"`) && TIMER.chrono === 7);
  const pa = one('para'), h = templ(pa);
  assert.ok(h.includes('data-hold') && h.includes('data-act="to.peek"') && h.includes(`<span class="tc-sec-q">${pa.x}</span>`));
  assert.equal(slotsOf(pa), 1);
  const tp = one('prefer'), hp = templ(tp);
  assert.ok(hp.includes('Tu préfères…') && hp.includes(`<i>1</i>${tp.a}`) && hp.includes(`<i>2</i>${tp.b}`) && hp.includes(RULE.prefer));
  const q = CARDS.find(c => c.t === 'prefer' && c.q);
  assert.ok(templ(q).startsWith(`<span class="tc-q">${q.q}</span>`));
  assert.ok(templ(one('dix')).startsWith('<span class="tc-q">C’est un 10, mais…</span>'));
  assert.ok(templ(one('filtre')).endsWith(`<span class="tc-r">${RULE.filtre}</span>`));
  // chaque carte « Sans filtre » et « 7 secondes » s'adresse au joueur cité, chaque carte « Paranoïa » est une question
  CARDS.filter(c => ['filtre', 'chrono'].includes(c.t)).forEach(c => assert.ok(c.x.startsWith('{A}, '), c.id));
  CARDS.filter(c => c.t === 'para').forEach(c => assert.ok(/^Qui ici .+ \?$/.test(c.x), c.id));
  CARDS.filter(c => c.t === 'dix').forEach(c => assert.ok(c.x.startsWith('… '), c.id));
});

test('Paranoïa : jamais à deux joueurs', () => {
  const para = CARDS.filter(c => c.t === 'para');
  const st2 = makeState(makeOrder(para), 2);
  assert.equal(next(st2, { byId, names: ['Ana', 'Bob'] }), null);
  const st3 = makeState(makeOrder(para), 3);
  const c = next(st3, { byId, names: ['Ana', 'Bob', 'Cléo'] });
  assert.ok(c && c.t === 'para' && c.html.includes('tc-sec'));
});

test('Consignes ajoutées par l’app : action ou vérité, qui de nous, je n’ai jamais', () => {
  const tod = CARDS.find(c => c.t === 'tod');
  const h = templ(tod);
  assert.ok(h.includes('{A}, action ou vérité ?') && h.includes(tod.v) && h.includes(tod.a) && h.includes('{S}'));
  assert.equal(slotsOf(tod), /\{B\}/.test(tod.v + tod.a) ? 2 : 1);
  const most = CARDS.find(c => c.t === 'most' && !c.r);
  assert.equal(templ(most), `Qui de nous ${most.x} ?<span class="tc-r">${RULE.most}</span>`);
  const never = CARDS.find(c => packOf(c) === 'jamais' && !c.r);
  assert.ok(templ(never).endsWith(`<span class="tc-r">${RULE.never}</span>`));
  // les cartes « Soirée » donnent déjà leur consigne : texte inchangé
  SOIREE.forEach(c => assert.equal(templ(c), c.x, c.id));
  // une carte qui cite {B} dans une action seulement compte bien deux joueurs
  assert.equal(slotsOf({ t: 'tod', v: 'Ta pire honte ?', a: 'Fais rire {B}.' }), 2);
});

test('Plusieurs catégories : parts égales, cartes jamais vues d’abord dans chacune', () => {
  const cards = CARDS.filter(c => ['soiree', 'hot'].includes(packOf(c)));
  const seen = SOIREE.slice(0, 50).map(c => c.id);
  const o = makeOrder(cards, seen, rng(7));
  assert.equal(o.length, cards.length);
  assert.equal(new Set(o).size, cards.length);
  for (const n of [10, 40, 80]) {
    const hot = o.slice(0, n).filter(id => byId(id).p === 'hot').length;
    assert.equal(hot, n / 2, `${hot} cartes coquines sur les ${n} premières`);
  }
  const soiree = o.filter(id => packOf(byId(id)) === 'soiree');
  assert.ok(soiree.slice(0, soiree.length - 54).every(id => !seen.includes(id)));
  let same = 0;
  for (let i = 1; i < 80; i++) if (byId(o[i]).t === byId(o[i - 1]).t) same++;
  assert.ok(same <= 3, `${same} paires identiques`);
  // tous les jeux : chacun a sa part dès le début
  const all = makeOrder(CARDS, [], rng(3)).slice(0, PACKS.length * 4).map(id => packOf(byId(id)));
  PACKS.forEach(p => assert.equal(all.filter(x => x === p.id).length, 4, p.id));
});

test('Partie coquine : chaque carte est marquée de sa catégorie', () => {
  const hot = CARDS.filter(c => c.p === 'hot'), names = ['Ana', 'Bob', 'Cléo'];
  const st = makeState(makeOrder(hot), 3);
  for (let k = 0; k < 150; k++) assert.ok(next(st, { byId, names, refill: () => makeOrder(hot) }));
  assert.ok(st.shown.every(c => c.t === 'end' || c.p === 'hot'));
  assert.ok(st.shown.every(c => !/\{/.test(c.html)));
  assert.ok(st.shown.some(c => c.t === 'tod' && c.html.includes('<span class="tc-o"><i>Vérité</i>')));
});

test('Joueurs cités : les moins cités d’abord, toujours différents', () => {
  assert.equal(slotsOf({ x: '{A} contre {B} : {C} arbitre' }), 3);
  const p = pickPlayers(2, [3, 0, 2, 0]);
  assert.deepEqual(p.slice().sort(), [1, 3]);
});

test('Texte : prénoms en gras (échappés), gorgées accordées', () => {
  const h = resolve('{A} offre {s} à {B}, ou boit {S}.', ['Ana', 'Bob<'], [1, 0], 1);
  assert.equal(h, '<b>Bob&lt;</b> offre 1\u00a0gorgée à <b>Ana</b>, ou boit 2\u00a0gorgées.');
  // typographie française : espaces fines insécables avant « ? ! : ; » et dans les guillemets
  assert.equal(resolve('{A}, pour ou contre ? « Oui » : non !', ['Ana'], [0], 1), '<b>Ana</b>, pour ou contre\u202f? «\u202fOui\u202f»\u202f: non\u202f!');
  for (let k = 0; k < 50; k++) { const v = rollSips('soft'); assert.ok(v >= 1 && v <= 2); }
  for (let k = 0; k < 50; k++) { const v = rollSips('strong'); assert.ok(v >= 2 && v <= 4); }
});

test('Ordre : les cartes déjà vues passent en dernier, pas deux types identiques à la suite', () => {
  const seen = SOIREE.slice(0, 100).map(c => c.id);
  const o = makeOrder(SOIREE, seen);
  assert.equal(o.length, SOIREE.length);
  assert.ok(o.slice(0, SOIREE.length - 100).every(id => !seen.includes(id)));
  let same = 0;
  for (let i = 1; i < o.length; i++) if (byId(o[i]).t === byId(o[i - 1]).t) same++;
  assert.ok(same <= 2, `${same} paires identiques`);
});

test('Partie : règles limitées, fin de règle automatique, retour en arrière', () => {
  const names = ['Ana', 'Bob'];
  const st = makeState(makeOrder(CARDS), 2);
  let ends = 0;
  for (let k = 0; k < 120; k++) {
    const c = next(st, { byId, names, refill: () => makeOrder(CARDS) });
    assert.ok(c);
    assert.ok(st.active.length <= MAX_ACTIVE);
    assert.ok(!/\{/.test(c.html));
    assert.ok(!/Cid|\?<\/b>/.test(c.html));
    if (c.t === 'end') ends++;
  }
  assert.ok(ends > 0);
  // à 2 joueurs, aucune carte à 3 joueurs, ni Paranoïa
  assert.ok(st.shown.every(c => c.t === 'end' || (slotsOf(byId(c.id)) <= 2 && c.t !== 'para')));
  const before = st.shown.length, cur = st.cur;
  back(st); back(st);
  assert.equal(st.cur, cur - 2);
  next(st, { byId, names }); next(st, { byId, names });
  assert.equal(st.shown.length, before);          // on rejoue les cartes déjà tirées
  assert.equal(playedCount(st), st.shown.filter(c => c.t !== 'end').length);
});

test('Options : un type désactivé n’apparaît jamais', () => {
  const st = makeState(makeOrder(CARDS), 3);
  for (let k = 0; k < 80; k++) next(st, { byId, names: ['A', 'B', 'C'], allow: c => c.t !== 'virus', refill: () => makeOrder(CARDS) });
  assert.ok(st.shown.every(c => c.t !== 'virus' && c.t !== 'end'));
});
