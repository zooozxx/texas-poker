/**
 * PokerGame - Core Texas Hold'em state machine
 *
 * States: waiting -> preflop -> flop -> turn -> river -> showdown -> waiting
 */

const { newShuffledDeck, deal } = require('./deck');
const { determineWinners } = require('./hand-evaluator');

const STAGES = ['waiting', 'preflop', 'flop', 'turn', 'river', 'showdown'];

class PokerGame {
  constructor(roomId, options = {}) {
    this.roomId = roomId;
    this.smallBlind = options.smallBlind || 10;
    this.bigBlind = options.bigBlind || 20;

    // Players: [{ id, username, chips, seatIndex, bet, folded, allIn, connected }]
    this.players = [];
    this.stage = 'waiting';
    this.deck = [];
    this.communityCards = [];
    this.pot = 0;
    this.sidePots = []; // [{amount, eligible: [playerId]}]
    this.currentBet = 0;
    this.dealerIndex = -1;
    this.currentPlayerIndex = -1;
    this.lastRaisePlayerId = null;
    this.minRaise = this.bigBlind;
    this.handNumber = 0;
  }

  // ─── Player Management ──────────────────────────────────────────────────────

  addPlayer(id, username, chips) {
    if (this.players.length >= 9) return { error: 'Room is full' };
    if (this.players.find(p => p.id === id)) return { error: 'Already in game' };
    if (this.stage !== 'waiting') return { error: 'Game already in progress' };

    const seatIndex = this._nextAvailableSeat();
    this.players.push({
      id, username, chips,
      seatIndex, bet: 0,
      folded: false, allIn: false,
      connected: true, holeCards: []
    });
    return { ok: true, seatIndex };
  }

  removePlayer(id) {
    const idx = this.players.findIndex(p => p.id === id);
    if (idx === -1) return;
    if (this.stage === 'waiting') {
      this.players.splice(idx, 1);
    } else {
      // Mark disconnected / fold if it's their turn
      this.players[idx].connected = false;
      if (this._activeIndex() === idx) {
        this.fold(id);
      }
    }
  }

  markConnected(id, connected) {
    const p = this.players.find(p => p.id === id);
    if (p) p.connected = connected;
  }

  canStart() {
    return this.players.length >= 2 && this.stage === 'waiting';
  }

  // ─── Game Flow ───────────────────────────────────────────────────────────────

  startHand() {
    if (!this.canStart()) return { error: 'Cannot start: need 2+ players and waiting state' };

    this.handNumber++;
    this.deck = newShuffledDeck();
    this.communityCards = [];
    this.pot = 0;
    this.sidePots = [];
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.lastRaisePlayerId = null;
    this.stage = 'preflop';

    // Reset player state
    for (const p of this.players) {
      p.bet = 0;
      p.folded = false;
      p.allIn = false;
      p.holeCards = [];
    }

    // Advance dealer button
    this.dealerIndex = (this.dealerIndex + 1) % this.players.length;

    // Small blind and big blind positions
    const sbIdx = (this.dealerIndex + 1) % this.players.length;
    const bbIdx = (this.dealerIndex + 2) % this.players.length;

    // Post blinds
    this._postBlind(sbIdx, this.smallBlind);
    this._postBlind(bbIdx, this.bigBlind);
    this.currentBet = this.bigBlind;

    // Deal 2 hole cards to each player
    for (const p of this.players) {
      const { cards, remaining } = deal(this.deck, 2);
      p.holeCards = cards;
      this.deck = remaining;
    }

    // First to act preflop: player after BB
    this.currentPlayerIndex = (bbIdx + 1) % this.players.length;
    this._skipFoldedAllIn();

    return { ok: true, stage: this.stage };
  }

  // ─── Actions ─────────────────────────────────────────────────────────────────

  fold(playerId) {
    const p = this._getActive(playerId);
    if (!p) return { error: 'Not your turn' };
    p.folded = true;
    return this._afterAction();
  }

  check(playerId) {
    const p = this._getActive(playerId);
    if (!p) return { error: 'Not your turn' };
    if (p.bet < this.currentBet) return { error: 'Cannot check, must call or raise' };
    return this._afterAction();
  }

  call(playerId) {
    const p = this._getActive(playerId);
    if (!p) return { error: 'Not your turn' };

    const toCall = Math.min(this.currentBet - p.bet, p.chips);
    p.chips -= toCall;
    p.bet += toCall;
    this.pot += toCall;

    if (p.chips === 0) p.allIn = true;
    return this._afterAction();
  }

  raise(playerId, amount) {
    const p = this._getActive(playerId);
    if (!p) return { error: 'Not your turn' };

    const totalBet = amount; // total bet this round
    if (totalBet < this.currentBet + this.minRaise && p.chips > this.currentBet - p.bet + this.minRaise) {
      return { error: `Minimum raise to ${this.currentBet + this.minRaise}` };
    }

    const toPut = Math.min(totalBet - p.bet, p.chips);
    this.minRaise = Math.max(this.minRaise, totalBet - this.currentBet);
    this.currentBet = Math.max(this.currentBet, totalBet);
    p.chips -= toPut;
    p.bet += toPut;
    this.pot += toPut;

    if (p.chips === 0) p.allIn = true;
    this.lastRaisePlayerId = playerId;
    return this._afterAction();
  }

  allIn(playerId) {
    const p = this._getActive(playerId);
    if (!p) return { error: 'Not your turn' };

    const amount = p.chips;
    const newBet = p.bet + amount;

    if (newBet > this.currentBet) {
      this.minRaise = Math.max(this.minRaise, newBet - this.currentBet);
      this.currentBet = newBet;
      this.lastRaisePlayerId = playerId;
    }

    this.pot += amount;
    p.bet = newBet;
    p.chips = 0;
    p.allIn = true;

    return this._afterAction();
  }

  // ─── Internal ─────────────────────────────────────────────────────────────────

  _postBlind(idx, amount) {
    const p = this.players[idx];
    const actual = Math.min(amount, p.chips);
    p.chips -= actual;
    p.bet += actual;
    this.pot += actual;
    if (p.chips === 0) p.allIn = true;
  }

  _getActive(playerId) {
    const idx = this._activeIndex();
    if (idx === -1) return null;
    const p = this.players[idx];
    if (p.id !== playerId) return null;
    return p;
  }

  _activeIndex() {
    return this.currentPlayerIndex;
  }

  _activePlayers() {
    return this.players.filter(p => !p.folded);
  }

  _canActPlayers() {
    return this.players.filter(p => !p.folded && !p.allIn);
  }

  _nextPlayerIndex(from) {
    let idx = (from + 1) % this.players.length;
    let tried = 0;
    while (tried < this.players.length) {
      const p = this.players[idx];
      if (!p.folded && !p.allIn) return idx;
      idx = (idx + 1) % this.players.length;
      tried++;
    }
    return -1; // no one can act
  }

  _skipFoldedAllIn() {
    if (this.currentPlayerIndex === -1) return;
    let idx = this.currentPlayerIndex;
    let tried = 0;
    while (tried < this.players.length) {
      const p = this.players[idx];
      if (!p.folded && !p.allIn) {
        this.currentPlayerIndex = idx;
        return;
      }
      idx = (idx + 1) % this.players.length;
      tried++;
    }
    this.currentPlayerIndex = -1;
  }

  _isBettingComplete() {
    const canAct = this._canActPlayers();
    if (canAct.length === 0) return true;
    // All active (non-folded, non-allIn) players have equal bets
    return canAct.every(p => p.bet === this.currentBet);
  }

  _afterAction() {
    const active = this._activePlayers();

    // Only one player left — they win
    if (active.length === 1) {
      return this._awardPot(active);
    }

    // Advance to next player
    const next = this._nextPlayerIndex(this.currentPlayerIndex);

    // Check if the betting round is complete:
    // Either no one can act, or we've gone around and everyone has matched
    if (next === -1 || this._isBettingComplete()) {
      // Check if the next player would be the last raiser (full round)
      if (next !== -1 && !this._isBettingComplete()) {
        this.currentPlayerIndex = next;
        return { ok: true, stage: this.stage, nextPlayer: this.players[next].id };
      }
      return this._advanceStage();
    }

    this.currentPlayerIndex = next;
    return { ok: true, stage: this.stage, nextPlayer: this.players[next].id };
  }

  _advanceStage() {
    // Reset bets for new round
    for (const p of this.players) p.bet = 0;
    this.currentBet = 0;
    this.minRaise = this.bigBlind;
    this.lastRaisePlayerId = null;

    switch (this.stage) {
      case 'preflop': {
        this.stage = 'flop';
        const { cards, remaining } = deal(this.deck, 3);
        this.communityCards = cards;
        this.deck = remaining;
        break;
      }
      case 'flop': {
        this.stage = 'turn';
        const { cards, remaining } = deal(this.deck, 1);
        this.communityCards.push(...cards);
        this.deck = remaining;
        break;
      }
      case 'turn': {
        this.stage = 'river';
        const { cards, remaining } = deal(this.deck, 1);
        this.communityCards.push(...cards);
        this.deck = remaining;
        break;
      }
      case 'river': {
        return this._showdown();
      }
      default:
        return { error: 'Invalid stage transition' };
    }

    // Post-street: first active player after dealer acts first
    const startIdx = (this.dealerIndex + 1) % this.players.length;
    this.currentPlayerIndex = startIdx;
    this._skipFoldedAllIn();

    // If no one can act (all-in), keep advancing
    if (this.currentPlayerIndex === -1) {
      return this._advanceStage();
    }

    return { ok: true, stage: this.stage, nextPlayer: this.players[this.currentPlayerIndex].id };
  }

  _showdown() {
    this.stage = 'showdown';
    const active = this._activePlayers();

    const handPlayers = active.map(p => ({ playerId: p.id, cards: p.holeCards }));
    const { winners, evaluated } = determineWinners(handPlayers, this.communityCards);

    // Distribute pot evenly among winners
    const share = Math.floor(this.pot / winners.length);
    const remainder = this.pot % winners.length;

    for (const p of this.players) {
      if (winners.includes(p.id)) p.chips += share;
    }
    // Give remainder to first winner
    if (remainder > 0) {
      const first = this.players.find(p => p.id === winners[0]);
      if (first) first.chips += remainder;
    }

    const result = {
      ok: true,
      stage: 'showdown',
      winners,
      pot: this.pot,
      evaluated: evaluated.map(e => ({
        playerId: e.playerId,
        handName: e.result.name,
        handRank: e.result.rank
      })),
      players: this.players.map(p => ({ id: p.id, username: p.username, chips: p.chips, holeCards: p.holeCards }))
    };

    this.stage = 'waiting';
    return result;
  }

  _awardPot(activePlayers) {
    const winner = activePlayers[0];
    winner.chips += this.pot;
    const result = {
      ok: true,
      stage: 'showdown',
      winners: [winner.id],
      pot: this.pot,
      evaluated: [],
      players: this.players.map(p => ({ id: p.id, username: p.username, chips: p.chips, holeCards: [] }))
    };
    this.stage = 'waiting';
    return result;
  }

  _nextAvailableSeat() {
    const taken = new Set(this.players.map(p => p.seatIndex));
    for (let i = 0; i < 9; i++) {
      if (!taken.has(i)) return i;
    }
    return -1;
  }

  // ─── Serialization ────────────────────────────────────────────────────────────

  /**
   * Get public state (hide hole cards of other players)
   */
  getPublicState(requestingPlayerId = null) {
    return {
      roomId: this.roomId,
      stage: this.stage,
      communityCards: this.communityCards,
      pot: this.pot,
      currentBet: this.currentBet,
      currentPlayerId: this.currentPlayerIndex >= 0 ? this.players[this.currentPlayerIndex].id : null,
      dealerIndex: this.dealerIndex,
      handNumber: this.handNumber,
      players: this.players.map(p => ({
        id: p.id,
        username: p.username,
        chips: p.chips,
        bet: p.bet,
        folded: p.folded,
        allIn: p.allIn,
        connected: p.connected,
        seatIndex: p.seatIndex,
        cardCount: p.holeCards.length,
        // Only reveal own hole cards
        holeCards: (p.id === requestingPlayerId || this.stage === 'showdown') ? p.holeCards : []
      }))
    };
  }
}

module.exports = PokerGame;
