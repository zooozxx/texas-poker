/**
 * Deck module - 52-card deck, shuffle, deal
 */

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUES = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

/**
 * Create a fresh 52-card deck
 * Each card: { suit, rank, value }
 */
function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, value: RANK_VALUES[rank] });
    }
  }
  return deck;
}

/**
 * Fisher-Yates shuffle (in-place)
 */
function shuffle(deck) {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/**
 * Deal n cards from the top of the deck
 * Returns { cards, remaining }
 */
function deal(deck, n) {
  const cards = deck.slice(0, n);
  const remaining = deck.slice(n);
  return { cards, remaining };
}

/**
 * Create and shuffle a new deck
 */
function newShuffledDeck() {
  return shuffle(createDeck());
}

module.exports = { createDeck, shuffle, deal, newShuffledDeck, SUITS, RANKS, RANK_VALUES };
