/* Les dix mains du poker, de la plus forte à la plus faible. `n` : combien de cartes font la main ; les autres complètent. */
export const HANDS = [
  { name: 'Quinte flush royale', desc: '10 à As, même couleur', cards: ['14S', '13S', '12S', '11S', '10S'], n: 5 },
  { name: 'Quinte flush', desc: 'Suite de même couleur', cards: ['9H', '8H', '7H', '6H', '5H'], n: 5 },
  { name: 'Carré', desc: '4 cartes identiques', cards: ['12S', '12H', '12C', '12D', '7S'], n: 4 },
  { name: 'Full', desc: 'Un brelan et une paire', cards: ['13S', '13H', '13C', '8D', '8S'], n: 5 },
  { name: 'Couleur', desc: '5 de même couleur', cards: ['14D', '11D', '8D', '6D', '3D'], n: 5 },
  { name: 'Quinte', desc: '5 qui se suivent', cards: ['10S', '9H', '8C', '7D', '6S'], n: 5 },
  { name: 'Brelan', desc: '3 cartes identiques', cards: ['11S', '11H', '11C', '9D', '4S'], n: 3 },
  { name: 'Double paire', desc: 'Deux paires', cards: ['14S', '14H', '6C', '6D', '10S'], n: 4 },
  { name: 'Paire', desc: '2 cartes identiques', cards: ['10S', '10H', '13C', '7D', '3S'], n: 2 },
  { name: 'Carte haute', desc: 'La plus forte carte', cards: ['14H', '11S', '8C', '5D', '3S'], n: 1 }
];

const count = xs => Object.values(xs.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {})).sort((a, b) => b - a);
/** Le rang d'une main de 5 cartes dans HANDS (0 : quinte flush royale … 9 : carte haute). */
export function rankHand(cards) {
  const r = cards.map(c => parseInt(c, 10)).sort((a, b) => b - a), same = count(r), flush = new Set(cards.map(c => c.slice(-1))).size === 1;
  const wheel = r.join() === '14,5,4,3,2', run = wheel || (same.length === 5 && r[0] - r[4] === 4);
  if (run && flush) return r[4] === 10 ? 0 : 1;
  if (same[0] === 4) return 2;
  if (same[0] === 3 && same[1] === 2) return 3;
  if (flush) return 4;
  if (run) return 5;
  if (same[0] === 3) return 6;
  return same[0] === 2 ? (same[1] === 2 ? 7 : 8) : 9;
}
