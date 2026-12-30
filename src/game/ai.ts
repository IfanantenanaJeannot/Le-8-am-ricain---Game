import { getPlayableCards } from './engine';
import type { AIDifficulty, Card, GameState, Suit } from './types';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function pickMajoritySuit(hand: Card[]): Suit {
  const counts: Record<Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };
  for (const card of hand) {
    if (card.suit !== 'joker') {
      counts[card.suit] += 1;
    }
  }
  let bestSuit: Suit = 'spades';
  let bestCount = -1;
  for (const suit of SUITS) {
    if (counts[suit] > bestCount) {
      bestCount = counts[suit];
      bestSuit = suit;
    }
  }
  return bestSuit;
}

function scoreCardForAI(card: Card, difficulty: AIDifficulty, hand: Card[]): number {
  if (difficulty === 'facile') {
    return Math.random() * 10;
  }

  let priority = 0;

  // Prefer shedding high-point non-wild cards when hand gets smaller or against low opponents
  if (card.rank === '10') priority += 40; // Replay!
  if (card.rank === '7') priority += 32; // Skip!
  if (card.rank === 'A') priority += 35; // Attack +2 wave!
  if (card.rank === '2') priority += 30; // Attack +2!
  if (card.rank === 'J') priority += 26; // Reverse!

  // Save 8 and Joker slightly in normal/hard mode unless we have few cards or high points risk
  if (card.rank === 'JOKER') {
    priority += hand.length <= 3 ? 45 : 18;
  }
  if (card.rank === '8') {
    // Avoid playing 8 too early in hard mode so we never get stuck with an 8 last
    priority += difficulty === 'difficile' ? (hand.length === 2 ? 60 : 5) : 12;
  }

  // Prefer shedding higher nominal cards
  if (card.rank === 'Q' || card.rank === 'K') priority += 16;
  if (['3', '4', '5', '6', '9'].includes(card.rank)) {
    priority += Number(card.rank);
  }

  // Bonus for keeping the majority suit in hand
  if (card.suit !== 'joker' && difficulty === 'difficile') {
    const suitCount = hand.filter((c) => c.suit === card.suit).length;
    priority += suitCount * 2;
  }

  return priority;
}

export type AIDecision =
  | { type: 'PLAY'; cardId: string; chosenSuit?: Suit }
  | { type: 'DRAW' }
  | { type: 'PASS' }
  | { type: 'CHOOSE_SUIT'; suit: Suit };

export function decideAIMove(state: GameState, playerId: string): AIDecision {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { type: 'PASS' };

  if (state.phase === 'AWAITING_SUIT' && state.awaitingSuitPlayerId === playerId) {
    return { type: 'CHOOSE_SUIT', suit: pickMajoritySuit(player.hand) };
  }

  const playable = getPlayableCards(state, player);

  if (playable.length === 0) {
    if (state.hasDrawnThisTurn) return { type: 'PASS' };
    return { type: 'DRAW' };
  }

  // Choose highest-scoring card
  const sorted = [...playable].sort(
    (a, b) =>
      scoreCardForAI(b, player.aiDifficulty, player.hand) -
      scoreCardForAI(a, player.aiDifficulty, player.hand),
  );
  const chosen = sorted[0];

  if (chosen.rank === '8' || chosen.rank === 'JOKER') {
    const remaining = player.hand.filter((c) => c.id !== chosen.id);
    return {
      type: 'PLAY',
      cardId: chosen.id,
      chosenSuit: pickMajoritySuit(remaining),
    };
  }

  return { type: 'PLAY', cardId: chosen.id };
}
