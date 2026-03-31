/**
 * Hand Evaluator - evaluates the best 5-card hand from 7 cards (2 hole + 5 community)
 *
 * Hand rankings (higher = better):
 *   9 - Royal Flush     皇家同花顺
 *   8 - Straight Flush  同花顺
 *   7 - Four of a Kind  四条
 *   6 - Full House      葫芦
 *   5 - Flush           同花
 *   4 - Straight        顺子
 *   3 - Three of a Kind 三条
 *   2 - Two Pair        两对
 *   1 - One Pair        一对
 *   0 - High Card       高牌
 */

/**
 * Get all C(n, k) combinations
 */
function combinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  const withFirst = combinations(rest, k - 1).map(c => [first, ...c]);
  const withoutFirst = combinations(rest, k);
  return [...withFirst, ...withoutFirst];
}

/**
 * Evaluate a 5-card hand
 * Returns { rank, tiebreakers, name }
 */
function evaluateFive(cards) {
  // Sort descending by value
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const values = sorted.map(c => c.value);
  const suits = sorted.map(c => c.suit);

  const isFlush = suits.every(s => s === suits[0]);

  // Check straight (including A-2-3-4-5 wheel)
  let isStraight = false;
  let straightHighCard = values[0];
  if (values[0] - values[4] === 4 && new Set(values).size === 5) {
    isStraight = true;
  }
  // Wheel: A-2-3-4-5
  if (!isStraight && values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
    isStraight = true;
    straightHighCard = 5;
  }

  // Count frequencies
  const freq = {};
  for (const v of values) freq[v] = (freq[v] || 0) + 1;
  const counts = Object.values(freq).sort((a, b) => b - a);
  const countKeys = Object.keys(freq)
    .map(Number)
    .sort((a, b) => freq[b] - freq[a] || b - a);

  let rank, tiebreakers, name;

  if (isFlush && isStraight) {
    if (values[0] === 14 && values[1] === 13) {
      rank = 9; name = 'Royal Flush'; tiebreakers = [straightHighCard];
    } else {
      rank = 8; name = 'Straight Flush'; tiebreakers = [straightHighCard];
    }
  } else if (counts[0] === 4) {
    rank = 7; name = 'Four of a Kind';
    const quad = countKeys[0];
    const kicker = countKeys[1];
    tiebreakers = [quad, kicker];
  } else if (counts[0] === 3 && counts[1] === 2) {
    rank = 6; name = 'Full House';
    const triple = countKeys[0];
    const pair = countKeys[1];
    tiebreakers = [triple, pair];
  } else if (isFlush) {
    rank = 5; name = 'Flush'; tiebreakers = values;
  } else if (isStraight) {
    rank = 4; name = 'Straight'; tiebreakers = [straightHighCard];
  } else if (counts[0] === 3) {
    rank = 3; name = 'Three of a Kind';
    const triple = countKeys[0];
    const kickers = countKeys.slice(1);
    tiebreakers = [triple, ...kickers];
  } else if (counts[0] === 2 && counts[1] === 2) {
    rank = 2; name = 'Two Pair';
    const highPair = countKeys[0];
    const lowPair = countKeys[1];
    const kicker = countKeys[2];
    tiebreakers = [highPair, lowPair, kicker];
  } else if (counts[0] === 2) {
    rank = 1; name = 'One Pair';
    const pair = countKeys[0];
    const kickers = countKeys.slice(1);
    tiebreakers = [pair, ...kickers];
  } else {
    rank = 0; name = 'High Card'; tiebreakers = values;
  }

  return { rank, tiebreakers, name, cards: sorted };
}

/**
 * Find best 5-card hand from 7 cards
 */
function evaluateBest(sevenCards) {
  const fives = combinations(sevenCards, 5);
  let best = null;
  for (const five of fives) {
    const result = evaluateFive(five);
    if (!best || compareHands(result, best) > 0) {
      best = result;
    }
  }
  return best;
}

/**
 * Compare two hand evaluation results
 * Returns positive if a > b, negative if a < b, 0 if tie
 */
function compareHands(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;
  for (let i = 0; i < Math.max(a.tiebreakers.length, b.tiebreakers.length); i++) {
    const av = a.tiebreakers[i] || 0;
    const bv = b.tiebreakers[i] || 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

/**
 * Determine winners from an array of { playerId, cards } (hole cards) and communityCards
 * Returns array of winner playerIds (can be multiple in case of tie)
 */
function determineWinners(players, communityCards) {
  const evaluated = players.map(p => ({
    playerId: p.playerId,
    result: evaluateBest([...p.cards, ...communityCards])
  }));

  let best = evaluated[0].result;
  for (const e of evaluated) {
    if (compareHands(e.result, best) > 0) best = e.result;
  }

  const winners = evaluated
    .filter(e => compareHands(e.result, best) === 0)
    .map(e => e.playerId);

  return { winners, evaluated };
}

module.exports = { evaluateFive, evaluateBest, compareHands, determineWinners };
