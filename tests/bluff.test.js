/* « Menteur ! » (Pyramide) : ce que montre la feuille. La réponse est enregistrée avant d'être montrée,
   et de la main de celui qui annonce, on ne voit que la carte en question. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pyramide from '../src/games/pyramide/index.js';
import { claimedHtml } from '../src/games/shared/cards.js';

/** Une table de trois, un 7 retourné au deuxième étage (2 gorgées) ; rend les actions et ce qui s'est passé, dans l'ordre. */
function table(cleo) {
  const game = { playerIds: ['a', 'c', 'b'], options: { rows: '4', memory: true, alt: false }, cur: 0,
    st: { hands: [['2S', '3S', '4S', '5S'], cleo, ['8D', '9D', '10D', '11D']], pyr: ['7D'], phase: 'play', at: 0 },
    rounds: [{ card: '7D', row: 2, give: true, sips: [0, 0, 0], claims: [], auto: [] }] };
  const log = [], api = { game: () => game, names: () => ['Ana', 'Cléo', 'Bob'], save: () => log.push('enregistre'), render: () => log.push('redessine'), closeSheet: () => log.push('ferme'), sheet: s => log.push(s) };
  const act = pyramide.actions(api), shown = () => log.filter(x => x.body).pop();
  act['py.claim'](); act['py.from']({ i: '1' }); act['py.to']({ i: '0' });
  return { game, log, act, shown };
}
const faces = html => [...html.matchAll(/aria-label="(\w+) de (pique|cœur|carreau|trèfle)"/g)].map(m => `${m[1]} de ${m[2]}`);
const marks = html => (html.match(/class="mark[ "]/g) || []).length;

test('la question : une carte de dos entre les deux joueurs, et rien de la main', () => {
  const { shown } = table(['7H', '12S', '3C', '9H']), s = shown();
  assert.match(s.title, /Ana, tu bois/);
  assert.match(s.body, /pc back/);
  assert.deepEqual(faces(s.body), []);
  assert.ok(s.body.indexOf('Cléo') < s.body.indexOf('pc back') && s.body.indexOf('pc back') < s.body.lastIndexOf('Ana'), 'celui qui annonce, la carte, celui qui répond');
});

test('« Menteur ! » à tort : on voit son 7, et lui seul ; celui qui accuse boit', () => {
  const { act, shown, game, log } = table(['7H', '12S', '3C', '9H']);
  act['py.resolve']({ c: '1' });
  const s = shown();
  assert.deepEqual(faces(s.body), ['7 de cœur']);
  assert.match(s.body, /avait bien un 7/);
  assert.equal(marks(s.body), 4);
  assert.ok(s.body.search(/class="mark[ "]/) > s.body.indexOf('7 de cœur'), 'les bâtons sont du côté d’Ana');
  assert.deepEqual(game.rounds[0].sips, [4, 0, 0]);
  assert.ok(log.indexOf('enregistre') < log.indexOf(s), 'enregistré avant d’être montré');
});

test('« Menteur ! » à raison : la carte annoncée est barrée, sa main reste cachée', () => {
  const { act, shown, game } = table(['8H', '12S', '3C', '9H']);
  act['py.resolve']({ c: '1' });
  const s = shown();
  assert.deepEqual(faces(s.body), []);
  assert.doesNotMatch(s.body, /[♠♥♦♣]/);
  assert.match(s.body, /bluff démasqué/);
  assert.equal(marks(s.body), 4);
  assert.ok(s.body.search(/class="mark[ "]/) < s.body.indexOf('class="lc"'), 'les bâtons sont du côté de Cléo');
  assert.deepEqual(game.rounds[0].sips, [0, 4, 0]);
});

test('« Je bois » : la feuille se referme sans dire si c’était un bluff', () => {
  const { act, log, game } = table(['8H', '12S', '3C', '9H']);
  act['py.resolve']({ c: '0' });
  log.filter(x => x.body).forEach(s => assert.doesNotMatch(s.body, /bluff démasqué|avait bien/));
  assert.deepEqual(log.slice(-2), ['ferme', 'redessine']);
  assert.deepEqual(game.rounds[0].sips, [2, 0, 0]);
});

test('deux touchers de suite ne comptent qu’une fois ; fermer la feuille met l’écran à jour', () => {
  const { act, shown, game, log } = table(['7H', '12S', '3C', '9H']);
  act['py.resolve']({ c: '1' }); act['py.resolve']({ c: '1' }); act['py.resolve']({ c: '0' });
  assert.equal(game.rounds[0].claims.length, 1);
  shown().onClose();
  assert.equal(log.pop(), 'redessine');
});

test('la carte annoncée mais absente dit sa valeur, sans couleur', () => {
  assert.match(claimedHtml(12), />D</);
  assert.match(claimedHtml(7, 'big'), /class="pc pale big"/);
  assert.doesNotMatch(claimedHtml(14), /[♠♥♦♣]/);
});
