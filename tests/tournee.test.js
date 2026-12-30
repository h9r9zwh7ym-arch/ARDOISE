import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CARDS, TYPES, PACKS } from '../src/games/tournee/cards.js';
import tournee from '../src/games/tournee/index.js';
import { seenBy, souvenirs } from '../src/games/tournee/memory.js';
import { slotsOf, makeOrder, pickPlayers, resolve, rollSips, makeState, next, peek, back, playedCount, MAX_ACTIVE, templ, RULE, TIMER, words, fits, startBlock } from '../src/games/tournee/logic.js';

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
    else if (['prefer', 'intrus'].includes(c.t)) assert.ok(c.a && c.b, c.id);
    else assert.ok(c.x, c.id);
    assert.ok(!/\{[^ABCPWsS]\}/.test(templ(c)), c.id);
    assert.ok(/\{[sS]\}/.test(templ(c)) || ['game', 'virus', 'give'].includes(c.t), `${c.id} : pas de gorgées`);
  });
});

test('Jeux : chaque carte a un jeu connu, chaque jeu est bien fourni et rangé dans un groupe', () => {
  const ids = PACKS.map(p => p.id);
  assert.deepEqual(ids, ['soiree', 'jamais', 'qui', 'av', 'chrono', 'intrus', 'debat', 'fache', 'twist', 'prefer', 'flag', 'dix',
    'filtre', 'ouinon', 'para', 'balance', 'podium', 'hot', 'cru', 'tabou', 'noir', 'nous', 'deux', 'couette']);
  CARDS.forEach(c => assert.ok(ids.includes(packOf(c)), c.id));
  PACKS.forEach(p => assert.ok(CARDS.filter(c => packOf(c) === p.id).length >= 40, p.id));
  assert.deepEqual(PACKS.filter(p => p.hot).map(p => p.id), ['hot', 'cru', 'tabou', 'noir', 'couette']);
  // groupes contigus (un intertitre par groupe dans la liste), Couple en dernier
  const groups = PACKS.map(p => p.group);
  assert.ok(groups.every(Boolean));
  assert.deepEqual([...new Set(groups)], ['Classiques', 'Pour débattre', 'Drama', 'Interdit', 'Couple']);
  assert.ok(groups.every((g, k) => k === 0 || g === groups[k - 1] || !groups.slice(0, k).includes(g)));
  assert.deepEqual(PACKS.filter(p => p.group === 'Couple').map(p => p.id), ['nous', 'deux', 'couette']);
});

test('Pas de cartes « bateau »', () => {
  const text = c => [c.x, c.v, c.a, c.b, c.end].filter(Boolean).join(' ');
  const cliches = [/main gauche/i, /capitaine/i, /pierre-feuille-ciseaux/i, /petit doigt/i, /^Thème/, /pouce contre pouce/i,
    /chaussettes/i, /dauphin/i, /squats/i, /portent quelque chose de noir/i, /nés en hiver/i, /touche[rz]? son nez/i,
    /Tout le monde boit \{s\}\. Pas de raison/, /dernier à lever la main/i, /concours de regard/i, /pile ou face/i,
    /film préféré/i, /plat préféré/i, /qui riment/i, /couleur des yeux/i, /pigeons/i, /commentateur sportif/i, /guide de musée/i,
    /coucher de soleil/i, /son réveil/i, /météo/i, /tour de magie/i, /au karaoké/i];
  CARDS.forEach(c => cliches.forEach(re => assert.ok(!re.test(text(c)), `${c.id} : ${re}`)));
  // une même phrase ne revient pas deux fois
  const seen = new Map();
  CARDS.forEach(c => { const k = text(c).toLowerCase(); assert.ok(!seen.has(k), `${c.id} = ${seen.get(k)}`); seen.set(k, c.id); });
  // Coquin, Tabou et Sous la couette restent francs, jamais vulgaires : le vocabulaire cru est réservé à « Sans pudeur » (« un baiser », « plan cul » passent)
  const crude = [/\bbais(e|es|ent|é|ée|és)\b/i, /\bsuce/i, /(?<!plan )\bcul\b(?! sec)/i, /\bbite/i, /\bchatte/i];
  CARDS.filter(c => c.p !== 'cru').forEach(c => crude.forEach(re => assert.ok(!re.test(text(c)), `${c.id} : ${re}`)));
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
  // jeux riches en règles (Soirée, Coquin), plus des jeux qui ne se jouent pas à deux ; hasard reproductible
  const mix = CARDS.filter(c => ['soiree', 'hot', 'para', 'podium', 'intrus', 'nous'].includes(packOf(c)));
  const rnd = rng(11);
  const st = makeState(makeOrder(mix, [], rnd), 2);
  let ends = 0;
  for (let k = 0; k < 150; k++) {
    const c = next(st, { byId, names, rnd, refill: () => makeOrder(mix, [], rnd) });
    assert.ok(c);
    assert.ok(st.active.length <= MAX_ACTIVE);
    assert.ok(!/\{/.test(c.html));
    assert.ok(!/Cid|\?<\/b>/.test(c.html));
    if (c.t === 'end') ends++;
  }
  assert.ok(ends > 0);
  // à 2 joueurs, aucune carte à 3 joueurs, ni Paranoïa, ni Podium, ni L'intrus ; les jeux Couple, oui
  assert.ok(st.shown.every(c => c.t === 'end' || (slotsOf(byId(c.id)) <= 2 && !['para', 'podium', 'intrus'].includes(c.t))));
  assert.ok(st.shown.some(c => c.p === 'nous'));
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

test('Mini-jeux façon TOZ : amorce et consigne ajoutées par l’app', () => {
  const one = t => CARDS.find(c => c.t === t);
  const on = one('ouinon');
  assert.equal(templ(on), `<span class="tc-q">{A}, oui ou non ?</span>${on.x}<span class="tc-r">${RULE.ouinon}</span>`);
  assert.ok(templ(one('flag')).startsWith('<span class="tc-q">Red flag ou pas ?</span>'));
  assert.ok(templ(one('podium')).startsWith('<span class="tc-q">{A}, ton podium :</span>'));
  const ba = one('balance');
  assert.ok(templ(ba).startsWith('<span class="tc-q">{A}, balance sur {B} :</span>') && slotsOf(ba) === 2);
  // podiums flatteurs : la première place distribue
  const nice = CARDS.find(c => c.t === 'podium' && c.r);
  assert.ok(templ(nice).includes('distribue {S}') && !templ(nice).includes(RULE.podium));
  CARDS.filter(c => c.t === 'ouinon').forEach(c => assert.ok(/^[A-ZÀ-Ý].+ \?$/.test(c.x), c.id));
  CARDS.filter(c => ['podium', 'balance'].includes(c.t)).forEach(c => assert.ok(/^[a-zà-ÿ].+\.$/.test(c.x), c.id));
  CARDS.filter(c => c.t === 'flag').forEach(c => assert.ok(/^(Ton |Un ami |Après |Tu )/.test(c.x) && /[.»]$/.test(c.x), c.id));
  CARDS.filter(c => c.t === 'intrus').forEach(c => assert.ok(c.a && c.b && c.a !== c.b, c.id));
});

test('L’intrus : un bouton par joueur, un seul mot différent, prénoms échappés', () => {
  const card = { id: 'z', p: 'intrus', t: 'intrus', a: 'Ex', b: 'Crush' };
  const names = ['Ana', 'Bob', 'Cléo', 'D<n'];
  for (let seed = 1; seed < 30; seed++) {
    const h = words(card, names, rng(seed));
    const got = [...h.matchAll(/<span class="tc-sec-q">([^<]*)<\/span>/g)].map(m => m[1]);
    assert.equal(got.length, names.length);
    const count = w => got.filter(x => x === w).length;
    assert.deepEqual([count('Ex'), count('Crush')].sort(), [1, 3]);
    assert.ok(h.includes('D&lt;n') && (h.match(/data-hold/g) || []).length === 4);
  }
  // dans une partie : jamais à deux, les mots remplacent {W}
  const intrus = CARDS.filter(c => c.p === 'intrus');
  assert.equal(next(makeState(makeOrder(intrus), 2), { byId, names: ['Ana', 'Bob'] }), null);
  const c = next(makeState(makeOrder(intrus), 3), { byId, names: ['Ana', 'Bob', 'Cléo'] });
  assert.ok(c && !c.html.includes('{W}') && (c.html.match(/class="tc-sec tc-mot"/g) || []).length === 3);
});

test('Couple : {P} est l’autre joueur, et ces jeux ne se jouent qu’à deux', () => {
  assert.equal(resolve('{A}, et {P} ?', ['Ana', 'Bob'], [1], 1), '<b>Bob</b>, et <b>Ana</b>\u202f?');
  assert.equal(resolve('{A} et {P}', ['Ana', 'Bob', 'Cléo'], [0], 1), '<b>Ana</b> et ta moitié');
  ['nous', 'deux', 'couette'].forEach(p => {
    assert.ok(fits(p, 2) && !fits(p, 3), p);
    const cards = CARDS.filter(c => c.p === p);
    assert.equal(next(makeState(makeOrder(cards), 3), { byId, names: ['Ana', 'Bob', 'Cléo'] }), null, p);
    const st = makeState(makeOrder(cards), 2);
    for (let k = 0; k < cards.length; k++) {
      const c = next(st, { byId, names: ['Ana', 'Bob'] });
      assert.ok(c && !/\{/.test(c.html), `${p} ${c && c.id}`);
    }
    // l'app cite les deux joueurs à tour de rôle
    if (p !== 'deux') assert.ok(Math.abs(st.named[0] - st.named[1]) <= 1, p);
  });
  // chaque question s'adresse au joueur cité, et parle de l'autre ({P}) ou du couple
  CARDS.filter(c => ['couple', 'couette'].includes(c.t)).forEach(c => assert.ok(c.x.startsWith('{A}, ') && /\?/.test(c.x), c.id));
  CARDS.filter(c => c.p === 'couette' && c.t === 'dare').forEach(c => assert.ok(c.x.includes('{P}'), c.id));
  CARDS.filter(c => c.t === 'deux').forEach(c => assert.ok(/^[a-zé]/.test(c.x) && !/[?.]$/.test(c.x), c.id));
  assert.ok(templ(CARDS.find(c => c.t === 'deux')).startsWith('Qui de nous deux '));
  // les dilemmes à deux ont leur propre consigne (à deux, il n'y a pas de minorité)
  CARDS.filter(c => c.p === 'couette' && c.t === 'prefer').forEach(c => assert.ok(c.r && templ(c).includes(c.r), c.id));
});

test('Nombre de joueurs par jeu : Podium dès 4, Paranoïa et L’intrus dès 3', () => {
  assert.ok(!fits('podium', 3) && fits('podium', 4) && fits('podium', 12));
  assert.ok(!fits('para', 2) && fits('para', 3) && !fits('intrus', 2) && fits('intrus', 3));
  assert.ok(fits('soiree', 2) && fits('hot', 16));
  const podium = CARDS.filter(c => c.p === 'podium');
  assert.equal(next(makeState(makeOrder(podium), 3), { byId, names: ['A', 'B', 'C'] }), null);
  assert.ok(next(makeState(makeOrder(podium), 4), { byId, names: ['A', 'B', 'C', 'D'] }));
});

test('« Commencer » attend qu’au moins un des jeux choisis se joue à ce nombre de joueurs', () => {
  assert.equal(startBlock(['soiree', 'debat'], 2), null);
  assert.equal(startBlock(['soiree'], 16), null);
  assert.equal(startBlock(['nous', 'deux', 'couette'], 2), null);
  assert.equal(startBlock(['nous', 'deux', 'couette'], 3), '2 joueurs au maximum');
  assert.equal(startBlock(['nous', 'soiree'], 5), null);
  assert.equal(startBlock(['podium'], 3), 'Ajoutez au moins 4 joueurs');
  assert.equal(startBlock(['podium', 'para'], 3), null);
  assert.equal(startBlock(['podium', 'para'], 2), 'Ajoutez au moins 3 joueurs');
  // trou entre deux jeux : Nous deux (à deux) et Podium (dès 4) ne se jouent pas à 3
  assert.equal(startBlock(['nous', 'podium'], 3), 'Aucun jeu pour 3 joueurs');
  assert.equal(startBlock(['nous', 'podium'], 2), null);
  assert.equal(startBlock(['nous', 'podium'], 4), null);
});

test('La carte d’après est tirée d’avance, sans rien changer à la partie', () => {
  const names = ['Ana', 'Bob', 'Cléo'], st = makeState(makeOrder(SOIREE, [], rng(7)), 3), rnd = rng(3);
  for (let k = 0; k < 40; k++) {
    const before = JSON.stringify(st), seed = 100 + k;
    const p = peek(st, { byId, names, rnd: rng(seed) });
    assert.equal(JSON.stringify(st), before, 'la partie n’a pas bougé');
    const c = next(st, { byId, names, rnd: rng(seed) });
    assert.deepEqual(p.card, c);
    assert.deepEqual(p.st, st, 'jouer la carte tirée d’avance revient à la tirer maintenant');
    if (rnd() < .3) back(st);   // y compris quand on était revenu en arrière
  }
  assert.equal(peek(makeState([], 3), { byId, names }), null);
});

test('Jeux cachés : invisibles tant qu’ils ne sont pas débloqués, même dans d’anciens réglages', () => {
  const ids = () => tournee.visibleOptions(tournee.defaultOptions(), 3).find(o => o.key === 'packs').choices.map(p => p.id);
  const secret = /Coquin|Sous la couette|Tabou|Sans pudeur|Humour noir|Interdit|sexe|coquin/;
  tournee.unlock(false);
  assert.ok(!ids().some(id => ['hot', 'cru', 'tabou', 'noir', 'couette'].includes(id)));
  assert.ok(!secret.test(tournee.rulesHtml) && !secret.test(tournee.tagline));
  assert.deepEqual(tournee.cleanOptions({ packs: ['hot', 'debat', 'tabou'] }).packs, ['debat']);
  assert.deepEqual(tournee.cleanOptions({ packs: ['couette'] }).packs, ['soiree']);
  tournee.unlock(true);
  assert.equal(ids().length, PACKS.length);
  assert.ok(['Coquin', 'Sans pudeur', 'Tabou', 'Humour noir', 'Sous la couette'].every(n => tournee.rulesHtml.includes(`<b>${n}</b>`)));
  assert.deepEqual(tournee.cleanOptions({ packs: ['hot', 'debat'] }).packs.sort(), ['debat', 'hot']);
  tournee.unlock(false);
});

test('Rien de sexuel dans les jeux toujours visibles', () => {
  const sex = /\bsex(e|uel|uelle)\b|couch(er|erait|é|ée|e) avec|premier soir|au lit\b|fantasm|porno|\bnue?s?\b|bon coup|préliminaires|sous la couette|fais?ait l’amour|faire l’amour/i;
  const open = PACKS.filter(p => !p.hot).map(p => p.id);
  CARDS.filter(c => open.includes(packOf(c))).forEach(c =>
    assert.ok(!sex.test([c.x, c.v, c.a, c.b, c.q].filter(Boolean).join(' ')), `${c.id} : ${templ(c)}`));
});

test('Tabou à deux : ses questions secrètes attendent un troisième joueur', () => {
  const cards = CARDS.filter(c => c.p === 'tabou'), st = makeState(makeOrder(cards), 2);
  let c; while ((c = next(st, { byId, names: ['Ana', 'Bob'] }))) assert.ok(c.t !== 'para');
  assert.ok(playedCount(st) > 60);
});

test('Le curseur, Et si… ? et Finis la phrase : consigne de l’app, et assez de monde pour juger', () => {
  const of = t => CARDS.filter(c => c.t === t);
  assert.ok(templ(of('curseur')[0]).endsWith(`<span class="tc-r">${RULE.curseur}</span>`));
  of('curseur').forEach(c => assert.ok(/^[A-ZÀ-Ý].*\.$/.test(c.x) && slotsOf(c) === 0, c.id));
  of('phrase').forEach(c => assert.ok(/…( »)?$/.test(c.x) && slotsOf(c) >= 1, c.id));
  // le rebondissement attend derrière un bouton, et la question se tranche par oui ou par non
  of('twist').forEach(c => {
    assert.ok(/ \?$/.test(c.x) && c.y && !/\{/.test(c.x + c.y), c.id);
    assert.ok(templ(c).includes('data-act="to.twist"') && templ(c).includes(`aria-live="polite">${c.y}</span>`), c.id);
  });
  ['curseur', 'phrase'].forEach(t => assert.ok(!fits(t, 2) && fits(t, 3), t));
  assert.ok(fits('twist', 2));
  // la question {A} de la phrase finie juge : jamais la même personne que {B}
  const st = makeState(makeOrder(of('phrase')), 3);
  for (let k = 0; k < of('phrase').length; k++) {
    const names = [...next(st, { byId, names: ['Ana', 'Bob', 'Cléo'] }).html.matchAll(/<b>([^<]*)<\/b>/g)].map(m => m[1]);
    assert.ok(names.length === 1 || names.at(-1) !== names[0], names.join());
  }
});

test('Sujets qui fâchent : tous les bords, jamais un groupe de personnes ni une personne réelle', () => {
  const text = CARDS.filter(c => c.p === 'fache').map(c => [c.x, c.a, c.b].filter(Boolean).join(' ')).join('\n');
  // affirmations opposées présentes toutes les deux
  [[/trop gentille avec les criminels/, /La police a trop de pouvoir/], [/allé trop loin/, /pas encore allé assez loin/],
    [/choisir qui il laisse entrer/, /frontières n’ont aucune/], [/Quand on veut, on peut/, /mérite n’existe pas/],
    [/paient déjà bien assez/, /fortune d’une seule personne/], [/plus de mal que de bien/, /sans religion perd/]
  ].forEach(pair => pair.forEach(re => assert.ok(re.test(text), re)));
  assert.ok(!/juifs?\b|musulmans?\b|chrétiens?\b|\barabes?\b|\bnoirs\b|homosexuel|\bgays?\b|\btrans\b|roms?\b|handicap/i.test(text));
});

/* ─── Mémoire par table ─── */
const DAY = 864e5, NOW = 1.8e12;
const played = (playerIds, ids, days = 0, html = {}) => ({ gameId: 'tournee', playerIds, startedAt: NOW - days * DAY,
  st: { shown: ids.map(id => ({ id, t: byId(id) ? byId(id).t : 'debat', html: html[id] || '' })) } });

test('Mémoire : une carte vue par cette table passe après, et revient avec d’autres joueurs', () => {
  const games = [played(['moi', 'bob', 'cid'], ['ff01', 'ff02'], 3), played(['moi', 'dan'], ['ff03'], 2), { gameId: 'skyjo', playerIds: ['moi', 'bob'] }];
  assert.deepEqual([...seenBy(games, ['moi', 'bob', 'cid']).keys()], ['ff01', 'ff02']);
  assert.deepEqual([...seenBy(games, ['cid', 'moi', 'bob']).keys()], ['ff01', 'ff02']);   // l'ordre des joueurs ne compte pas
  assert.deepEqual([...seenBy(games, ['moi', 'eva', 'fred']).keys()], []);                 // autres amis : tout est neuf
  assert.deepEqual([...seenBy(games, ['moi', 'dan']).keys()], ['ff03']);
  assert.equal(seenBy([], ['moi', 'bob']).size, 0);
  // la carte connue d'une plus petite part de la table revient avant, puis la plus ancienne
  const r = seenBy([played(['a', 'b', 'c'], ['ff01'], 1), played(['a', 'b'], ['ff02'], 1), played(['a', 'b', 'c'], ['ff03'], 90)], ['a', 'b', 'c']);
  assert.ok(r.get('ff02') < r.get('ff03') && r.get('ff03') < r.get('ff01'));
  const cards = CARDS.filter(c => c.p === 'fache'), o = makeOrder(cards, r, rng(5));
  assert.equal(o.length, cards.length);
  assert.deepEqual(o.slice(-3), ['ff02', 'ff03', 'ff01']);
});

test('Souvenirs : seulement après une semaine, à au moins deux, et jamais une carte interdite ce soir', () => {
  const players = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cléo' }];
  const f = CARDS.find(c => c.t === 'filtre' && slotsOf(c) === 1).id;
  const at = days => ({ games: [played(['a', 'b', 'c'], [f, 'ff01', 'ff43'], days, { [f]: '<b>Bob</b>, raconte.' })], players });
  const get = (days, ids = ['a', 'b', 'c'], ok, max = 3) => souvenirs(at(days), ids, max, ok, rng(4), NOW);
  assert.equal(get(6).length, 0);
  const got = get(8);
  assert.deepEqual(got.map(m => m.id).sort(), [f, 'ff01', 'ff43'].sort());
  const q = got.find(m => m.id === f);
  assert.equal(q.a, 1);                                    // Bob avait répondu
  assert.ok([0, 2].includes(q.b));                         // quelqu'un d'autre s'en souvient
  assert.deepEqual(get(8, ['a', 'c']).map(m => m.id).sort(), ['ff01', 'ff43']);   // sans Bob, pas sa question
  assert.equal(get(8, ['a', 'zoe']).length, 0);
  assert.deepEqual(get(8, ['a', 'b', 'c'], id => id === 'ff43').map(m => m.id), ['ff43']);
  assert.equal(get(8, ['a', 'b', 'c'], undefined, 1).length, 1);
  // une carte ne revient qu'une fois : ni celle rejouée cette semaine, ni un souvenir déjà raconté
  const book = at(30), later = played(['a', 'b'], ['ff43'], 1), told = played(['a', 'b'], ['ff01'], 20);
  told.st.shown[0].t = 'souvenir';
  book.games.push(later, told);
  assert.deepEqual(souvenirs(book, ['a', 'b', 'c'], 3, undefined, rng(4), NOW).map(m => m.id), [f]);
});

test('Partie : le souvenir tombe au bon moment, daté, et ne revient pas ensuite', () => {
  tournee.unlock(false);
  const players = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cléo' }], ids = players.map(p => p.id);
  const old = { ...played(ids, ['ff01', 'ff43', 'ff44', 'ff05'], 0), startedAt: Date.now() - 30 * DAY };
  const start = options => {
    tournee.remember({ games: [old], players });
    const game = { gameId: 'tournee', playerIds: ids, startedAt: Date.now(), options: { ...tournee.defaultOptions(), packs: ['fache'], ...options } };
    tournee.setup(game);
    return game;
  };
  const g = start({});
  assert.ok(g.st.recalls.length >= 1 && g.st.recalls.length <= 3);
  g.st.recalls.forEach(r => assert.ok(!g.st.order.includes(r.id) && r.after > 0));
  const want = g.st.recalls.map(r => r.id), shown = [];
  for (let k = 0; k < 60; k++) shown.push(next(g.st, { byId, names: ['Ana', 'Bob', 'Cléo'] }));
  const mem = shown.filter(c => c && c.t === 'souvenir');
  assert.deepEqual(mem.map(c => c.id), want);
  mem.forEach(c => assert.ok(/<span class="tc-q">Le \d+(er)? \p{L}+/u.test(c.html) && /vous aviez voté/.test(c.html) && !/\{/.test(c.html), c.html));
  assert.equal(new Set(shown.filter(Boolean).map(c => c.id)).size, shown.filter(Boolean).length);
  assert.equal(start({ recall: false }).st.recalls.length, 0);
  tournee.remember({ games: [], players: [] });
});

test('Cartes longues : l’ajustement à l’écran marche aussi avec « Réduire les animations »', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  // une transition, même de .01ms, ferait rendre l'ancienne taille du texte à fitCard
  assert.match(css, /transition-duration: 0s !important/);
  assert.doesNotMatch(css, /transition-duration: \.01ms/);
  // une classe de bouton ne porte jamais le nom d'un type de carte (« tc-twist » est la carte)
  const html = CARDS.map(templ).join('');
  Object.keys(TYPES).forEach(t => assert.ok(!new RegExp(`class="[^"]*\\btc-${t}(?![\\w-])`).test(html), t));
});
