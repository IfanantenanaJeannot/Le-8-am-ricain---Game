import test from 'node:test';
import assert from 'node:assert/strict';
import {
  announceCarte,
  buildClientView,
  chooseSuit,
  createDeck,
  createInitialGameState,
  createPlayer,
  drawCardAction,
  evaluateCardPlayability,
  getCardPoints,
  getHandPoints,
  getMedalPoints,
  handleTurnTimeout,
  passTurn,
  playCard,
  startRound,
} from './engine';
import { normalizeTurnTime, type Card } from './types';

function makePlayers(count = 3) {
  return Array.from({ length: count }, (_, i) =>
    createPlayer({
      id: `p${i + 1}`,
      name: `Joueur ${i + 1}`,
      seatIndex: i,
      isHost: i === 0,
      isAI: i > 0,
    }),
  );
}

function card(suit: Card['suit'], rank: Card['rank'], id?: string): Card {
  const color: 'red' | 'black' =
    suit === 'hearts' || suit === 'diamonds' || id === 'joker-red' ? 'red' : 'black';
  return {
    id: id ?? `${suit}-${rank}`,
    suit,
    rank,
    color,
  };
}

test('createDeck produces 54 unique cards including 2 jokers', () => {
  const deck = createDeck();
  assert.equal(deck.length, 54);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 54);
  const jokers = deck.filter((c) => c.rank === 'JOKER');
  assert.equal(jokers.length, 2);
});

test('scoring rules match specification exactly', () => {
  assert.equal(getCardPoints(card('spades', '8')), 50);
  assert.equal(getCardPoints(card('joker', 'JOKER', 'joker-red')), 50);
  assert.equal(getCardPoints(card('hearts', 'A')), 20);
  assert.equal(getCardPoints(card('clubs', '2')), 20);
  assert.equal(getCardPoints(card('diamonds', 'J')), 20);
  assert.equal(getCardPoints(card('spades', '10')), 10);
  assert.equal(getCardPoints(card('hearts', 'Q')), 10);
  assert.equal(getCardPoints(card('clubs', 'K')), 10);
  assert.equal(getCardPoints(card('spades', '7')), 7);
  assert.equal(getCardPoints(card('hearts', '3')), 3);
  assert.equal(
    getHandPoints([card('spades', '8'), card('hearts', 'A'), card('clubs', '5')]),
    75,
  );
});

test('startRound deals 7 cards per player and exposes a discard card', () => {
  const state = startRound(createInitialGameState(makePlayers(4)));
  assert.equal(state.phase, 'PLAYING');
  assert.equal(state.roundNumber, 1);
  assert.equal(state.discardPile.length, 1);
  for (const p of state.players) {
    assert.equal(p.hand.length, 7);
  }
  assert.equal(state.deck.length, 54 - 28 - 1);
});

test('cannot finish the round by playing an 8 as the last card', () => {
  const state = startRound(createInitialGameState(makePlayers(2)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '5')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('spades', '8')];

  const check = evaluateCardPlayability(state, state.players[0], state.players[0].hand[0]);
  assert.equal(check.playable, false);
  const res = playCard(state, 'p1', 'spades-8', 'hearts');
  assert.equal(res.ok, false);
});

test('8 changes the requested suit and advances turn', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '5')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('spades', '8'), card('clubs', '9')];

  const res = playCard(state, 'p1', 'spades-8');
  assert.equal(res.ok, true);
  assert.equal(res.state.phase, 'AWAITING_SUIT');

  const chosen = chooseSuit(res.state, 'p1', 'diamonds');
  assert.equal(chosen.ok, true);
  assert.equal(chosen.state.phase, 'PLAYING');
  assert.equal(chosen.state.currentSuit, 'diamonds');
  assert.equal(chosen.state.currentPlayerIndex, 1);
});

test('Joker forces next player to draw 4 cards and changes suit', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('clubs', '4')];
  state.currentSuit = 'clubs';
  state.players[0].hand = [card('joker', 'JOKER', 'joker-red'), card('hearts', '9')];
  const initialCountP2 = state.players[1].hand.length;

  const res = playCard(state, 'p1', 'joker-red', 'hearts');
  assert.equal(res.ok, true);
  assert.equal(res.state.pendingEffect, 'JOKER_DRAW');
  assert.equal(res.state.pendingDrawCount, 4);
  assert.equal(res.state.currentSuit, 'hearts');
  assert.equal(res.state.currentPlayerIndex, 1);

  const drawn = drawCardAction(res.state, 'p2');
  assert.equal(drawn.ok, true);
  assert.equal(drawn.state.players[1].hand.length, initialCountP2 + 4);
  assert.equal(drawn.state.pendingEffect, 'NONE');
  assert.equal(drawn.state.currentPlayerIndex, 2);
});

test('Ace causes +2 wave without stacking and can be deflected by another Ace', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '6')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('hearts', 'A'), card('clubs', '9')];
  state.players[1].hand = [card('spades', '3'), card('diamonds', '4')];
  state.players[2].hand = [card('clubs', '5'), card('diamonds', '6')];

  const played = playCard(state, 'p1', 'hearts-A');
  assert.equal(played.ok, true);
  assert.equal(played.state.pendingEffect, 'ACE_DRAW');
  assert.equal(played.state.pendingDrawCount, 2);
  assert.equal(played.state.aceWaveRemaining, 1);

  // p2 has no Ace -> draws 2 cards, wave propagates to p3
  const p2Draw = drawCardAction(played.state, 'p2');
  assert.equal(p2Draw.state.players[1].hand.length, 4);
  assert.equal(p2Draw.state.pendingEffect, 'ACE_DRAW');
  assert.equal(p2Draw.state.pendingDrawCount, 2);
  assert.equal(p2Draw.state.aceWaveRemaining, 0);

  // p3 has no Ace -> draws 2 cards, wave ends
  const p3Draw = drawCardAction(p2Draw.state, 'p3');
  assert.equal(p3Draw.state.players[2].hand.length, 4);
  assert.equal(p3Draw.state.pendingEffect, 'NONE');
  assert.equal(p3Draw.state.pendingDrawCount, 0);
});

test('Two can be defended with a 2 or matching suit', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('spades', '9')];
  state.currentSuit = 'spades';
  state.players[0].hand = [card('spades', '2'), card('hearts', '9')];
  state.players[1].hand = [card('spades', '5'), card('clubs', '3')];

  const played = playCard(state, 'p1', 'spades-2');
  assert.equal(played.ok, true);
  assert.equal(played.state.pendingEffect, 'TWO_DRAW');

  // p2 plays same suit (spades-5) to neutralize
  const defend = playCard(played.state, 'p2', 'spades-5');
  assert.equal(defend.ok, true);
  assert.equal(defend.state.pendingEffect, 'NONE');
  assert.equal(defend.state.currentPlayerIndex, 2);
});

test('7 skips next player, 10 replays, Valet reverses direction', () => {
  const base = startRound(createInitialGameState(makePlayers(3)));
  base.currentPlayerIndex = 0;
  base.discardPile = [card('clubs', '4')];
  base.currentSuit = 'clubs';
  base.players[0].hand = [card('clubs', '7'), card('clubs', '10'), card('clubs', 'J'), card('hearts', '3')];

  const after7 = playCard(base, 'p1', 'clubs-7');
  assert.equal(after7.state.currentPlayerIndex, 2);

  after7.state.currentPlayerIndex = 0;
  const after10 = playCard(after7.state, 'p1', 'clubs-10');
  assert.equal(after10.state.currentPlayerIndex, 0);

  const afterJ = playCard(after10.state, 'p1', 'clubs-J');
  assert.equal(afterJ.state.direction, -1);
  assert.equal(afterJ.state.currentPlayerIndex, 2);
});

test('empty deck reshuffles discard pile keeping top card', () => {
  const state = startRound(createInitialGameState(makePlayers(2)));
  state.deck = [];
  state.discardPile = [card('hearts', '3'), card('hearts', '4'), card('spades', '6')];
  state.currentSuit = 'spades';
  state.currentPlayerIndex = 0;

  const res = drawCardAction(state, 'p1');
  assert.equal(res.ok, true);
  assert.equal(res.state.discardPile.length, 1);
  assert.equal(res.state.discardPile[0].id, 'spades-6');
  assert.equal(res.state.deck.length, 1);
});

test('failing to announce Carte incurs a 2-card penalty after next turn', () => {
  const players = makePlayers(2);
  players[0].isAI = false; // human so no auto announce
  players[1].isAI = false;
  const state = startRound(createInitialGameState(players));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '4')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('hearts', '5'), card('clubs', '9')];
  state.players[1].hand = [card('hearts', '6'), card('diamonds', '3')];

  const p1Plays = playCard(state, 'p1', 'hearts-5');
  assert.equal(p1Plays.ok, true);
  assert.equal(p1Plays.state.players[0].hand.length, 1);
  assert.equal(p1Plays.state.carteWatchPlayerId, 'p1');

  // p2 draws and passes without p1 calling Carte
  const p2Draws = drawCardAction(p1Plays.state, 'p2');
  const p2Passes = passTurn(p2Draws.state, 'p2');
  assert.equal(p2Passes.ok, true);
  // p1 got penalized with 2 extra cards -> 3 cards total
  assert.equal(p2Passes.state.players[0].hand.length, 3);
});

test('calling Carte prevents the 2-card penalty', () => {
  const players = makePlayers(2);
  players[0].isAI = false;
  players[1].isAI = false;
  const state = startRound(createInitialGameState(players));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '4')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('hearts', '5'), card('clubs', '9')];
  state.players[1].hand = [card('hearts', '6'), card('diamonds', '3')];

  const p1Plays = playCard(state, 'p1', 'hearts-5');
  const called = announceCarte(p1Plays.state, 'p1');
  assert.equal(called.ok, true);
  const p2Draws = drawCardAction(called.state, 'p2');
  const p2Passes = passTurn(p2Draws.state, 'p2');
  assert.equal(p2Passes.state.players[0].hand.length, 1);
});

test('winning a round awards medals and triggers GAME_OVER at 500 points', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('hearts', '4')];
  state.currentSuit = 'hearts';
  state.players[0].hand = [card('hearts', '9')];
  state.players[1].hand = [card('spades', '8')]; // 50 pts
  state.players[1].score = 460; // will reach 510
  state.players[2].hand = [card('clubs', 'K')]; // 10 pts

  const res = playCard(state, 'p1', 'hearts-9');
  assert.equal(res.ok, true);
  assert.equal(res.state.phase, 'GAME_OVER');
  assert.equal(res.state.winnerId, 'p1');
  assert.equal(res.state.roundRankings[0].medalAwarded, 'gold');
  assert.equal(res.state.roundRankings[1].medalAwarded, 'silver');
  assert.equal(res.state.roundRankings[2].medalAwarded, 'bronze');
  assert.equal(getMedalPoints(res.state.players[0].medals), 3);
});

test('buildClientView never leaks opponents hands', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  const view = buildClientView(state, 'p1');
  assert.equal(view.myHand.length, 7);
  for (const p of view.players) {
    assert.equal('hand' in p, false);
    assert.equal(p.cardCount, 7);
  }
});

test('normalizeTurnTime accepts valid durations and falls back to 30s', () => {
  assert.equal(normalizeTurnTime(15), 15);
  assert.equal(normalizeTurnTime(30), 30);
  assert.equal(normalizeTurnTime(45), 45);
  assert.equal(normalizeTurnTime(60), 60);
  assert.equal(normalizeTurnTime(0), 0);
  assert.equal(normalizeTurnTime(999), 30);
  assert.equal(normalizeTurnTime('invalid'), 30);
});

test('handleTurnTimeout draws and advances turn cleanly on normal play', () => {
  const state = startRound(createInitialGameState(makePlayers(3), { turnTimeSeconds: 15 }));
  state.currentPlayerIndex = 0;
  state.discardPile = [card('spades', '5')];
  state.currentSuit = 'spades';
  state.players[0].hand = [card('hearts', '3')];
  state.deck = [card('spades', '6')]; // playable drawn card still gets auto-passed on timeout

  const res = handleTurnTimeout(state, 'p1');
  assert.equal(res.ok, true);
  assert.equal(res.state.players[0].hand.length, 2);
  assert.equal(res.state.currentPlayerIndex, 1);
  assert.equal(res.state.hasDrawnThisTurn, false);
});

test('handleTurnTimeout auto-picks most common suit when AWAITING_SUIT', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 0;
  state.phase = 'AWAITING_SUIT';
  state.awaitingSuitPlayerId = 'p1';
  state.players[0].hand = [
    card('diamonds', '3'),
    card('diamonds', '9'),
    card('clubs', '4'),
  ];

  const res = handleTurnTimeout(state, 'p1');
  assert.equal(res.ok, true);
  assert.equal(res.state.phase, 'PLAYING');
  assert.equal(res.state.currentSuit, 'diamonds');
  assert.equal(res.state.currentPlayerIndex, 1);
});

test('handleTurnTimeout applies pending Joker draw penalty', () => {
  const state = startRound(createInitialGameState(makePlayers(3)));
  state.currentPlayerIndex = 1;
  state.pendingEffect = 'JOKER_DRAW';
  state.pendingDrawCount = 4;
  const before = state.players[1].hand.length;

  const res = handleTurnTimeout(state, 'p2');
  assert.equal(res.ok, true);
  assert.equal(res.state.players[1].hand.length, before + 4);
  assert.equal(res.state.pendingEffect, 'NONE');
  assert.equal(res.state.currentPlayerIndex, 2);
});

