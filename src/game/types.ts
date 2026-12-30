export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'JOKER';

export type AIDifficulty = 'facile' | 'normal' | 'difficile';

export interface Card {
  id: string;
  suit: Suit | 'joker';
  rank: Rank;
  color: 'red' | 'black';
}

export interface Medals {
  gold: number;
  silver: number;
  bronze: number;
}

export type PendingEffectType = 'NONE' | 'ACE_DRAW' | 'TWO_DRAW' | 'JOKER_DRAW';

export type GamePhase =
  | 'LOBBY'
  | 'PLAYING'
  | 'AWAITING_SUIT'
  | 'ROUND_END'
  | 'GAME_OVER';

export interface LogEntry {
  id: string;
  text: string;
  tone: 'info' | 'special' | 'warning' | 'victory';
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  hand: Card[];
  score: number;
  lastRoundScore: number;
  medals: Medals;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  hasAnnouncedCarte: boolean;
  /** True when the player ended their previous turn with 1 card without calling Carte yet. */
  cartePenaltyPending: boolean;
  /** Seat order used as deterministic tiebreaker. */
  seatIndex: number;
}

export interface PublicPlayerState {
  id: string;
  name: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  cardCount: number;
  score: number;
  lastRoundScore: number;
  medals: Medals;
  medalPoints: number;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  hasAnnouncedCarte: boolean;
  cartePenaltyPending: boolean;
  seatIndex: number;
}

export interface RoundRankingEntry {
  playerId: string;
  name: string;
  rank: number;
  roundScore: number;
  totalScore: number;
  cardsLeft: number;
  medalAwarded: 'gold' | 'silver' | 'bronze' | null;
  medals: Medals;
  medalPoints: number;
  isAI: boolean;
}

export interface GameConfig {
  maxPlayers: number;
  cardsPerPlayer: 7 | 8;
  allowAI: boolean;
  targetScore: number;
  /** Thinking time per turn in seconds (0 = unlimited). */
  turnTimeSeconds: number;
}

export interface GameState {
  phase: GamePhase;
  roundNumber: number;
  deck: Card[];
  discardPile: Card[];
  currentSuit: Suit;
  direction: 1 | -1;
  currentPlayerIndex: number;
  players: PlayerState[];
  pendingEffect: PendingEffectType;
  pendingDrawCount: number;
  /** For Ace rule: 1 = initial target, 0 = second target wave if first drew instead of countering. */
  aceWaveRemaining: number;
  /** Tracks whether current player already drew a card this turn. */
  hasDrawnThisTurn: boolean;
  /** The specific card id drawn this turn (if still in hand). */
  drawnCardId: string | null;
  /** Player who just played an 8 or Joker and must choose a suit. */
  awaitingSuitPlayerId: string | null;
  /** Tracks who still needs to call Carte before the next turn finishes. */
  carteWatchPlayerId: string | null;
  carteWatchTurnsLeft: number;
  /** Last banner announcement for immediate readable feedback. */
  lastBanner: { text: string; tone: 'info' | 'special' | 'warning' | 'victory'; id: string } | null;
  /** Latest played card ID for entry animation. */
  lastPlayedCardId: string | null;
  roundRankings: RoundRankingEntry[];
  finalRankings: RoundRankingEntry[];
  winnerId: string | null;
  logs: LogEntry[];
  config: GameConfig;
}

/** Public view safe to broadcast to a specific player (never leaks opponents' hands). */
export interface ClientGameView {
  phase: GamePhase;
  roundNumber: number;
  deckCount: number;
  topCard: Card | null;
  discardCount: number;
  currentSuit: Suit;
  direction: 1 | -1;
  currentPlayerIndex: number;
  currentPlayerId: string | null;
  players: PublicPlayerState[];
  myHand: Card[];
  myId: string;
  pendingEffect: PendingEffectType;
  pendingDrawCount: number;
  aceWaveRemaining: number;
  hasDrawnThisTurn: boolean;
  drawnCardId: string | null;
  awaitingSuitPlayerId: string | null;
  carteWatchPlayerId: string | null;
  lastBanner: { text: string; tone: 'info' | 'special' | 'warning' | 'victory'; id: string } | null;
  lastPlayedCardId: string | null;
  roundRankings: RoundRankingEntry[];
  finalRankings: RoundRankingEntry[];
  winnerId: string | null;
  logs: LogEntry[];
  config: GameConfig;
  playableCardIds: string[];
  blockedEightIds: string[];
  /** Authoritative remaining milliseconds for the active turn (used by multiplayer). */
  turnRemainingMs?: number | null;
}

export interface RoomInfo {
  code: string;
  config: GameConfig;
  players: PublicPlayerState[];
  chat: ChatMessage[];
  inGame: boolean;
  hostId: string | null;
}

export const SUIT_LABELS: Record<Suit, string> = {
  spades: 'Pique',
  hearts: 'Cœur',
  diamonds: 'Carreau',
  clubs: 'Trèfle',
};

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const RANK_LABELS: Record<Rank, string> = {
  A: 'As',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'Valet',
  Q: 'Dame',
  K: 'Roi',
  JOKER: 'Joker',
};

export const RANK_DISPLAY: Record<Rank, string> = {
  A: 'A',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'J',
  Q: 'Q',
  K: 'K',
  JOKER: '★',
};

export const TARGET_SCORE_DEFAULT = 500;

export const TURN_TIME_OPTIONS = [15, 30, 45, 60, 0] as const;
export type TurnTimeOption = (typeof TURN_TIME_OPTIONS)[number];
export const TURN_TIME_DEFAULT: TurnTimeOption = 30;

export function normalizeTurnTime(raw: unknown): TurnTimeOption {
  const num = Number(raw);
  if (num === 0 || num === 15 || num === 30 || num === 45 || num === 60) {
    return num;
  }
  return TURN_TIME_DEFAULT;
}

