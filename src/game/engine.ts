import {
  type AIDifficulty,
  type Card,
  type ClientGameView,
  type GameConfig,
  type GameState,
  type LogEntry,
  type Medals,
  type PlayerState,
  type PublicPlayerState,
  type Rank,
  type RoundRankingEntry,
  SUIT_LABELS,
  SUIT_SYMBOLS,
  type Suit,
  TARGET_SCORE_DEFAULT,
  TURN_TIME_DEFAULT,
  normalizeTurnTime,
} from './types';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Exclude<Rank, 'JOKER'>[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    const color: 'red' | 'black' =
      suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        color,
      });
    }
  }
  deck.push({
    id: 'joker-red',
    suit: 'joker',
    rank: 'JOKER',
    color: 'red',
  });
  deck.push({
    id: 'joker-black',
    suit: 'joker',
    rank: 'JOKER',
    color: 'black',
  });
  return deck;
}

export function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getCardPoints(card: Card): number {
  if (card.rank === '8' || card.rank === 'JOKER') return 50;
  if (card.rank === 'A' || card.rank === '2' || card.rank === 'J') return 20;
  if (card.rank === '10' || card.rank === 'Q' || card.rank === 'K') return 10;
  return Number(card.rank);
}

export function getHandPoints(hand: Card[]): number {
  return hand.reduce((sum, card) => sum + getCardPoints(card), 0);
}

export function getMedalPoints(medals: Medals): number {
  return medals.gold * 3 + medals.silver * 2 + medals.bronze * 1;
}

export function formatCardName(card: Card): string {
  if (card.rank === 'JOKER') {
    return card.color === 'red' ? 'Joker rouge' : 'Joker noir';
  }
  const rankMap: Record<Exclude<Rank, 'JOKER'>, string> = {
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
  };
  return `${rankMap[card.rank]} de ${SUIT_LABELS[card.suit as Suit]}`;
}

export function createPlayer(params: {
  id: string;
  name: string;
  seatIndex: number;
  isAI?: boolean;
  aiDifficulty?: AIDifficulty;
  isHost?: boolean;
  isReady?: boolean;
  isConnected?: boolean;
}): PlayerState {
  return {
    id: params.id,
    name: params.name,
    isAI: Boolean(params.isAI),
    aiDifficulty: params.aiDifficulty ?? 'normal',
    hand: [],
    score: 0,
    lastRoundScore: 0,
    medals: { gold: 0, silver: 0, bronze: 0 },
    isHost: Boolean(params.isHost),
    isReady: params.isReady ?? Boolean(params.isAI),
    isConnected: params.isConnected ?? true,
    hasAnnouncedCarte: false,
    cartePenaltyPending: false,
    seatIndex: params.seatIndex,
  };
}

function addLog(
  state: GameState,
  text: string,
  tone: LogEntry['tone'] = 'info',
  setBanner = false,
): void {
  const id = nextUid('log');
  state.logs = [
    { id, text, tone, timestamp: Date.now() },
    ...state.logs.slice(0, 59),
  ];
  if (setBanner) {
    state.lastBanner = { text, tone, id };
  }
}

export function cloneState(state: GameState): GameState {
  return {
    ...state,
    deck: [...state.deck],
    discardPile: [...state.discardPile],
    players: state.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      medals: { ...p.medals },
    })),
    logs: [...state.logs],
    roundRankings: [...state.roundRankings],
    finalRankings: [...state.finalRankings],
    lastBanner: state.lastBanner ? { ...state.lastBanner } : null,
    config: { ...state.config },
  };
}

export function getTopCard(state: GameState): Card | null {
  return state.discardPile.length > 0
    ? state.discardPile[state.discardPile.length - 1]
    : null;
}

/**
 * Reshuffles discard pile (keeping the top card) into the deck when deck is empty.
 */
export function ensureDeckHasCards(
  state: GameState,
  rng: () => number = Math.random,
): void {
  if (state.deck.length > 0) return;
  if (state.discardPile.length <= 1) return;
  const top = state.discardPile[state.discardPile.length - 1];
  const recycled = state.discardPile.slice(0, -1);
  state.deck = shuffleCards(recycled, rng);
  state.discardPile = [top];
  addLog(
    state,
    'La pioche est vide : le talon a été mélangé pour reformer la pioche.',
    'info',
  );
}

export function drawCardsFromDeck(
  state: GameState,
  count: number,
  rng: () => number = Math.random,
): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i += 1) {
    ensureDeckHasCards(state, rng);
    const next = state.deck.pop();
    if (!next) break;
    drawn.push(next);
  }
  return drawn;
}

export function getNextPlayerIndex(
  state: GameState,
  fromIndex: number,
  steps = 1,
): number {
  const n = state.players.length;
  if (n === 0) return 0;
  let idx = fromIndex;
  let remaining = steps;
  let guard = 0;
  while (remaining > 0 && guard < n * 6) {
    idx = (idx + state.direction + n) % n;
    const p = state.players[idx];
    if (p && p.isConnected) {
      remaining -= 1;
    }
    guard += 1;
  }
  return idx;
}

/**
 * Checks if a card is legal to play right now by a specific player.
 * Also distinguishes ending-on-an-8 restriction so the UI can explain it clearly.
 */
export function evaluateCardPlayability(
  state: GameState,
  player: PlayerState,
  card: Card,
): { playable: boolean; reason?: string } {
  if (state.phase !== 'PLAYING') return { playable: false };
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.id !== player.id) {
    return { playable: false };
  }

  // Rule 5: Forbidden to finish with an 8 as the last card
  if (card.rank === '8' && player.hand.length === 1) {
    return {
      playable: false,
      reason: 'Impossible de finir la manche avec un 8.',
    };
  }

  // If the player already drew a card this turn, only that card can be played immediately
  if (state.hasDrawnThisTurn && state.drawnCardId && card.id !== state.drawnCardId) {
    return { playable: false };
  }

  // Pending special draw effects (no stacking of +2/+4 counts)
  if (state.pendingEffect === 'JOKER_DRAW') {
    return {
      playable: false,
      reason: 'Vous devez piocher 4 cartes (Joker).',
    };
  }

  if (state.pendingEffect === 'ACE_DRAW') {
    if (card.rank === 'A') {
      return { playable: true };
    }
    return {
      playable: false,
      reason: 'Jouez un As pour parer, ou piochez 2 cartes.',
    };
  }

  if (state.pendingEffect === 'TWO_DRAW') {
    if (card.rank === '2' || card.suit === state.currentSuit) {
      return { playable: true };
    }
    return {
      playable: false,
      reason: `Jouez un 2 ou du ${SUIT_LABELS[state.currentSuit]}, ou piochez 2 cartes.`,
    };
  }

  // Normal play rules: 8 or Joker always playable
  if (card.rank === '8' || card.rank === 'JOKER') {
    return { playable: true };
  }

  const top = getTopCard(state);
  if (!top) return { playable: true };

  if (card.suit === state.currentSuit) return { playable: true };
  if (card.rank === top.rank) return { playable: true };

  return { playable: false };
}

export function getPlayableCards(state: GameState, player: PlayerState): Card[] {
  return player.hand.filter((c) => evaluateCardPlayability(state, player, c).playable);
}

export function createInitialGameState(
  players: PlayerState[],
  config: Partial<GameConfig> = {},
): GameState {
  const fullConfig: GameConfig = {
    maxPlayers: config.maxPlayers ?? Math.max(2, Math.min(4, players.length)),
    cardsPerPlayer: config.cardsPerPlayer === 8 ? 8 : 7,
    allowAI: config.allowAI ?? true,
    targetScore: config.targetScore ?? TARGET_SCORE_DEFAULT,
    turnTimeSeconds: normalizeTurnTime(config.turnTimeSeconds ?? TURN_TIME_DEFAULT),
  };

  return {
    phase: 'LOBBY',
    roundNumber: 0,
    deck: [],
    discardPile: [],
    currentSuit: 'spades',
    direction: 1,
    currentPlayerIndex: 0,
    players: players.map((p, idx) => ({ ...p, seatIndex: idx })),
    pendingEffect: 'NONE',
    pendingDrawCount: 0,
    aceWaveRemaining: 0,
    hasDrawnThisTurn: false,
    drawnCardId: null,
    awaitingSuitPlayerId: null,
    carteWatchPlayerId: null,
    carteWatchTurnsLeft: 0,
    lastBanner: null,
    lastPlayedCardId: null,
    roundRankings: [],
    finalRankings: [],
    winnerId: null,
    logs: [],
    config: fullConfig,
  };
}

export function startRound(
  baseState: GameState,
  options: { resetMatch?: boolean; rng?: () => number } = {},
): GameState {
  const rng = options.rng ?? Math.random;
  const state = cloneState(baseState);

  if (options.resetMatch) {
    state.roundNumber = 0;
    state.finalRankings = [];
    state.winnerId = null;
    for (const p of state.players) {
      p.score = 0;
      p.lastRoundScore = 0;
      p.medals = { gold: 0, silver: 0, bronze: 0 };
    }
  }

  state.roundNumber += 1;
  state.phase = 'PLAYING';
  state.direction = 1;
  state.pendingEffect = 'NONE';
  state.pendingDrawCount = 0;
  state.aceWaveRemaining = 0;
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;
  state.awaitingSuitPlayerId = null;
  state.carteWatchPlayerId = null;
  state.carteWatchTurnsLeft = 0;
  state.roundRankings = [];

  const shuffled = shuffleCards(createDeck(), rng);

  // Deal cardsPerPlayer to each player
  for (const p of state.players) {
    p.hand = [];
    p.hasAnnouncedCarte = false;
    p.cartePenaltyPending = false;
    p.lastRoundScore = 0;
    for (let i = 0; i < state.config.cardsPerPlayer; i += 1) {
      const card = shuffled.pop();
      if (card) p.hand.push(card);
    }
  }

  // Flip first card for discard pile; prefer a non-special card to start cleanly
  let firstCardIndex = shuffled.length - 1;
  for (let i = shuffled.length - 1; i >= 0; i -= 1) {
    const c = shuffled[i];
    if (c.rank !== 'JOKER' && c.rank !== '8' && c.rank !== 'A' && c.rank !== '2' && c.rank !== '7' && c.rank !== '10' && c.rank !== 'J') {
      firstCardIndex = i;
      break;
    }
  }
  const [starter] = shuffled.splice(firstCardIndex, 1);
  state.deck = shuffled;
  state.discardPile = [starter];
  state.lastPlayedCardId = starter.id;
  state.currentSuit = starter.suit === 'joker' ? 'spades' : starter.suit;

  // Choose first connected player (rotates each round)
  let startIdx = (state.roundNumber - 1) % state.players.length;
  if (!state.players[startIdx]?.isConnected) {
    startIdx = getNextPlayerIndex(state, startIdx, 1);
  }
  state.currentPlayerIndex = startIdx;

  state.logs = [];
  addLog(
    state,
    `Manche ${state.roundNumber} lancée · Première carte : ${formatCardName(starter)}.`,
    'info',
    true,
  );
  addLog(
    state,
    `C'est au tour de ${state.players[state.currentPlayerIndex].name}.`,
    'info',
  );

  return state;
}

/**
 * Checks if any player has an expired "Carte" penalty before advancing the turn.
 */
function resolveCarteWatchAtTurnEnd(
  state: GameState,
  endingPlayerId: string,
  rng: () => number,
): void {
  if (!state.carteWatchPlayerId) return;
  const watched = state.players.find((p) => p.id === state.carteWatchPlayerId);
  if (!watched || watched.hand.length !== 1 || watched.hasAnnouncedCarte) {
    state.carteWatchPlayerId = null;
    state.carteWatchTurnsLeft = 0;
    return;
  }

  // Only decrement on a DIFFERENT player's turn end
  if (endingPlayerId !== watched.id) {
    state.carteWatchTurnsLeft -= 1;
    if (state.carteWatchTurnsLeft <= 0) {
      const penalty = drawCardsFromDeck(state, 2, rng);
      watched.hand.push(...penalty);
      watched.hasAnnouncedCarte = false;
      watched.cartePenaltyPending = false;
      state.carteWatchPlayerId = null;
      state.carteWatchTurnsLeft = 0;
      addLog(
        state,
        `${watched.name} n'a pas annoncé « Carte » ! Pénalité : +${penalty.length} cartes.`,
        'warning',
        true,
      );
    }
  }
}

function finalizeRound(state: GameState, winnerId: string): GameState {
  state.phase = 'ROUND_END';
  state.pendingEffect = 'NONE';
  state.pendingDrawCount = 0;
  state.aceWaveRemaining = 0;
  state.awaitingSuitPlayerId = null;
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;
  state.carteWatchPlayerId = null;
  state.carteWatchTurnsLeft = 0;

  // Calculate round scores
  const perPlayer = state.players.map((p) => {
    const roundScore = p.id === winnerId ? 0 : getHandPoints(p.hand);
    return {
      player: p,
      roundScore,
      cardsLeft: p.hand.length,
    };
  });

  // Sort for round ranking: lowest round score, then fewest cards left, then seat order
  perPlayer.sort((a, b) => {
    if (a.roundScore !== b.roundScore) return a.roundScore - b.roundScore;
    if (a.cardsLeft !== b.cardsLeft) return a.cardsLeft - b.cardsLeft;
    return a.player.seatIndex - b.player.seatIndex;
  });

  const roundRankings: RoundRankingEntry[] = perPlayer.map((entry, idx) => {
    const rank = idx + 1;
    let medalAwarded: RoundRankingEntry['medalAwarded'] = null;
    if (rank === 1) {
      entry.player.medals.gold += 1;
      medalAwarded = 'gold';
    } else if (rank === 2) {
      entry.player.medals.silver += 1;
      medalAwarded = 'silver';
    } else if (rank === 3 && state.players.length >= 3) {
      entry.player.medals.bronze += 1;
      medalAwarded = 'bronze';
    }
    entry.player.lastRoundScore = entry.roundScore;
    entry.player.score += entry.roundScore;

    return {
      playerId: entry.player.id,
      name: entry.player.name,
      rank,
      roundScore: entry.roundScore,
      totalScore: entry.player.score,
      cardsLeft: entry.cardsLeft,
      medalAwarded,
      medals: { ...entry.player.medals },
      medalPoints: getMedalPoints(entry.player.medals),
      isAI: entry.player.isAI,
    };
  });

  state.roundRankings = roundRankings;
  const roundWinner = state.players.find((p) => p.id === winnerId);
  addLog(
    state,
    `${roundWinner?.name ?? 'Un joueur'} remporte la manche ${state.roundNumber} !`,
    'victory',
    true,
  );

  // Check if any player reached targetScore (500 points)
  const anyoneReachedTarget = state.players.some(
    (p) => p.score >= state.config.targetScore,
  );

  if (anyoneReachedTarget) {
    state.phase = 'GAME_OVER';
    const finalSorted = [...state.players].sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      const mpA = getMedalPoints(a.medals);
      const mpB = getMedalPoints(b.medals);
      if (mpA !== mpB) return mpB - mpA;
      return a.seatIndex - b.seatIndex;
    });

    state.finalRankings = finalSorted.map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      rank: idx + 1,
      roundScore: p.lastRoundScore,
      totalScore: p.score,
      cardsLeft: p.hand.length,
      medalAwarded:
        idx === 0 ? 'gold' : idx === 1 ? 'silver' : idx === 2 && finalSorted.length >= 3 ? 'bronze' : null,
      medals: { ...p.medals },
      medalPoints: getMedalPoints(p.medals),
      isAI: p.isAI,
    }));

    state.winnerId = finalSorted[0]?.id ?? winnerId;
    addLog(
      state,
      `Fin de partie ! ${finalSorted[0]?.name} gagne avec ${finalSorted[0]?.score} points !`,
      'victory',
      true,
    );
  }

  return state;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  state: GameState;
  sound?: 'card' | 'draw' | 'special' | 'carte' | 'penalty' | 'victory';
}

export function playCard(
  baseState: GameState,
  playerId: string,
  cardId: string,
  chosenSuit?: Suit,
  rng: () => number = Math.random,
): ActionResult {
  const state = cloneState(baseState);
  if (state.phase !== 'PLAYING') {
    return { ok: false, error: 'La manche n’est pas en cours.', state: baseState };
  }
  const current = state.players[state.currentPlayerIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'Ce n’est pas votre tour.', state: baseState };
  }

  const cardIndex = current.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { ok: false, error: 'Carte introuvable dans votre main.', state: baseState };
  }

  const card = current.hand[cardIndex];
  const check = evaluateCardPlayability(state, current, card);
  if (!check.playable) {
    return {
      ok: false,
      error: check.reason ?? 'Cette carte ne peut pas être jouée sur le talon.',
      state: baseState,
    };
  }

  // Remove card from hand & push onto discard
  current.hand.splice(cardIndex, 1);
  state.discardPile.push(card);
  state.lastPlayedCardId = card.id;
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;

  // If the player was previously watching Carte and played out of it
  if (state.carteWatchPlayerId === current.id && current.hand.length === 0) {
    state.carteWatchPlayerId = null;
    state.carteWatchTurnsLeft = 0;
  }

  // Check victory before special suit modal (except 8 is already blocked as last card)
  if (current.hand.length === 0) {
    addLog(state, `${current.name} pose ${formatCardName(card)} et vide sa main !`, 'victory');
    return { ok: true, state: finalizeRound(state, current.id), sound: 'victory' };
  }

  // Set up Carte announcement watch if player now has 1 card left
  if (current.hand.length === 1) {
    if (current.isAI) {
      current.hasAnnouncedCarte = true;
      current.cartePenaltyPending = false;
      addLog(state, `${current.name} annonce « Carte ! »`, 'special');
    } else if (!current.hasAnnouncedCarte) {
      current.cartePenaltyPending = true;
      state.carteWatchPlayerId = current.id;
      state.carteWatchTurnsLeft = 1;
    }
  } else {
    current.hasAnnouncedCarte = false;
    current.cartePenaltyPending = false;
  }

  // If defending against a TWO_DRAW with a matching suit (not a 2), clear pending effect
  const wasDefendingTwoWithSuit =
    state.pendingEffect === 'TWO_DRAW' && card.rank !== '2';
  const wasDefendingAceWithAce =
    state.pendingEffect === 'ACE_DRAW' && card.rank === 'A';
  const wasDefendingTwoWithTwo =
    state.pendingEffect === 'TWO_DRAW' && card.rank === '2';

  if (wasDefendingTwoWithSuit) {
    state.pendingEffect = 'NONE';
    state.pendingDrawCount = 0;
  }

  let sound: ActionResult['sound'] = 'card';

  // Handle special card effects
  if (card.rank === '8' || card.rank === 'JOKER') {
    sound = 'special';
    if (card.rank === 'JOKER') {
      state.pendingEffect = 'JOKER_DRAW';
      state.pendingDrawCount = 4;
      state.aceWaveRemaining = 0;
    } else {
      state.pendingEffect = 'NONE';
      state.pendingDrawCount = 0;
      state.aceWaveRemaining = 0;
    }

    if (chosenSuit && SUITS.includes(chosenSuit)) {
      state.currentSuit = chosenSuit;
      state.awaitingSuitPlayerId = null;
      const effectText =
        card.rank === 'JOKER'
          ? `${current.name} joue ${formatCardName(card)} (+4 cartes au suivant) et demande ${SUIT_SYMBOLS[chosenSuit]} ${SUIT_LABELS[chosenSuit]}.`
          : `${current.name} joue un ${formatCardName(card)} et demande ${SUIT_SYMBOLS[chosenSuit]} ${SUIT_LABELS[chosenSuit]}.`;
      addLog(state, effectText, 'special', true);
      resolveCarteWatchAtTurnEnd(state, current.id, rng);
      state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
      return { ok: true, state, sound };
    }

    state.phase = 'AWAITING_SUIT';
    state.awaitingSuitPlayerId = current.id;
    addLog(
      state,
      `${current.name} joue ${formatCardName(card)} et choisit une nouvelle couleur.`,
      'special',
    );
    return { ok: true, state, sound };
  }

  // Update current suit for regular/other special cards
  state.currentSuit = card.suit as Suit;

  if (card.rank === 'A') {
    sound = 'special';
    state.pendingEffect = 'ACE_DRAW';
    state.pendingDrawCount = 2;
    state.aceWaveRemaining = 1;
    addLog(
      state,
      wasDefendingAceWithAce
        ? `${current.name} contre avec ${formatCardName(card)} ! L’attaque +2 passe au suivant.`
        : `${current.name} joue ${formatCardName(card)} : les 2 prochains joueurs risquent +2 cartes sans As !`,
      'special',
      true,
    );
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    return { ok: true, state, sound };
  }

  if (card.rank === '2') {
    sound = 'special';
    state.pendingEffect = 'TWO_DRAW';
    state.pendingDrawCount = 2;
    state.aceWaveRemaining = 0;
    addLog(
      state,
      wasDefendingTwoWithTwo
        ? `${current.name} renvoie le 2 ! Le suivant doit jouer un 2, du ${SUIT_LABELS[state.currentSuit]} ou piocher 2.`
        : `${current.name} joue ${formatCardName(card)} : jouez un 2, du ${SUIT_LABELS[state.currentSuit]} ou piochez 2 !`,
      'special',
      true,
    );
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    return { ok: true, state, sound };
  }

  if (card.rank === '7') {
    sound = 'special';
    const skippedIdx = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    const skippedPlayer = state.players[skippedIdx];
    addLog(
      state,
      `${current.name} joue ${formatCardName(card)} : ${skippedPlayer.name} passe son tour !`,
      'special',
      true,
    );
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 2);
    return { ok: true, state, sound };
  }

  if (card.rank === '10') {
    sound = 'special';
    addLog(
      state,
      `${current.name} joue ${formatCardName(card)} et rejoue immédiatement !`,
      'special',
      true,
    );
    return { ok: true, state, sound };
  }

  if (card.rank === 'J') {
    sound = 'special';
    state.direction = state.direction === 1 ? -1 : 1;
    const dirLabel = state.direction === 1 ? 'horaire' : 'anti-horaire';
    if (state.players.filter((p) => p.isConnected).length === 2) {
      addLog(
        state,
        `${current.name} joue ${formatCardName(card)} : sens inversé (${dirLabel}), ${current.name} rejoue !`,
        'special',
        true,
      );
      return { ok: true, state, sound };
    }
    addLog(
      state,
      `${current.name} joue ${formatCardName(card)} : le sens passe en ${dirLabel} !`,
      'special',
      true,
    );
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    return { ok: true, state, sound };
  }

  addLog(
    state,
    wasDefendingTwoWithSuit
      ? `${current.name} pare le 2 avec ${formatCardName(card)}.`
      : `${current.name} pose ${formatCardName(card)}.`,
    'info',
  );
  resolveCarteWatchAtTurnEnd(state, current.id, rng);
  state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
  return { ok: true, state, sound };
}

export function chooseSuit(
  baseState: GameState,
  playerId: string,
  suit: Suit,
  rng: () => number = Math.random,
): ActionResult {
  const state = cloneState(baseState);
  if (state.phase !== 'AWAITING_SUIT' || state.awaitingSuitPlayerId !== playerId) {
    return { ok: false, error: 'Aucun choix de couleur attendu.', state: baseState };
  }
  if (!SUITS.includes(suit)) {
    return { ok: false, error: 'Couleur invalide.', state: baseState };
  }

  const current = state.players.find((p) => p.id === playerId);
  state.currentSuit = suit;
  state.phase = 'PLAYING';
  state.awaitingSuitPlayerId = null;

  const isJoker = state.pendingEffect === 'JOKER_DRAW';
  addLog(
    state,
    isJoker
      ? `${current?.name ?? 'Joueur'} demande ${SUIT_SYMBOLS[suit]} ${SUIT_LABELS[suit]} (+4 cartes pour le suivant !)`
      : `${current?.name ?? 'Joueur'} change la couleur en ${SUIT_SYMBOLS[suit]} ${SUIT_LABELS[suit]}.`,
    'special',
    true,
  );

  resolveCarteWatchAtTurnEnd(state, playerId, rng);
  state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
  return { ok: true, state, sound: 'special' };
}

export function drawCardAction(
  baseState: GameState,
  playerId: string,
  rng: () => number = Math.random,
): ActionResult {
  const state = cloneState(baseState);
  if (state.phase !== 'PLAYING') {
    return { ok: false, error: 'La manche n’est pas en cours.', state: baseState };
  }
  const current = state.players[state.currentPlayerIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'Ce n’est pas votre tour.', state: baseState };
  }

  // Forced penalty draws (Joker +4, Ace +2 wave, Two +2)
  if (state.pendingEffect !== 'NONE' && state.pendingDrawCount > 0) {
    const drawCount = state.pendingDrawCount;
    const effect = state.pendingEffect;
    const cards = drawCardsFromDeck(state, drawCount, rng);
    current.hand.push(...cards);
    current.hasAnnouncedCarte = false;
    current.cartePenaltyPending = false;
    if (state.carteWatchPlayerId === current.id) {
      state.carteWatchPlayerId = null;
      state.carteWatchTurnsLeft = 0;
    }

    if (effect === 'ACE_DRAW') {
      if (state.aceWaveRemaining > 0) {
        state.aceWaveRemaining -= 1;
        state.pendingEffect = 'ACE_DRAW';
        state.pendingDrawCount = 2;
        addLog(
          state,
          `${current.name} pioche ${cards.length} cartes (effet As). Le joueur suivant pioche aussi 2 cartes sans As !`,
          'warning',
          true,
        );
      } else {
        state.pendingEffect = 'NONE';
        state.pendingDrawCount = 0;
        addLog(
          state,
          `${current.name} pioche ${cards.length} cartes (fin de l’effet As).`,
          'warning',
          true,
        );
      }
    } else if (effect === 'TWO_DRAW') {
      state.pendingEffect = 'NONE';
      state.pendingDrawCount = 0;
      addLog(
        state,
        `${current.name} pioche ${cards.length} cartes (effet 2).`,
        'warning',
        true,
      );
    } else if (effect === 'JOKER_DRAW') {
      state.pendingEffect = 'NONE';
      state.pendingDrawCount = 0;
      addLog(
        state,
        `${current.name} pioche ${cards.length} cartes (effet Joker) et passe son tour !`,
        'warning',
        true,
      );
    }

    state.hasDrawnThisTurn = false;
    state.drawnCardId = null;
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    return { ok: true, state, sound: 'penalty' };
  }

  // Normal single draw
  if (state.hasDrawnThisTurn) {
    return {
      ok: false,
      error: 'Vous avez déjà pioché. Posez la carte piochée ou passez votre tour.',
      state: baseState,
    };
  }

  const [drawn] = drawCardsFromDeck(state, 1, rng);
  if (!drawn) {
    addLog(state, `Plus de cartes disponibles dans la pioche : ${current.name} passe.`, 'warning');
    resolveCarteWatchAtTurnEnd(state, current.id, rng);
    state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
    return { ok: true, state, sound: 'draw' };
  }

  current.hand.push(drawn);
  current.hasAnnouncedCarte = false;
  current.cartePenaltyPending = false;
  if (state.carteWatchPlayerId === current.id) {
    state.carteWatchPlayerId = null;
    state.carteWatchTurnsLeft = 0;
  }

  state.hasDrawnThisTurn = true;
  state.drawnCardId = drawn.id;

  const canPlayDrawn = evaluateCardPlayability(state, current, drawn).playable;
  addLog(
    state,
    canPlayDrawn
      ? `${current.name} pioche une carte (jouable immédiatement).`
      : `${current.name} pioche une carte.`,
    'info',
  );

  return { ok: true, state, sound: 'draw' };
}

export function passTurn(
  baseState: GameState,
  playerId: string,
  rng: () => number = Math.random,
): ActionResult {
  const state = cloneState(baseState);
  if (state.phase !== 'PLAYING') {
    return { ok: false, error: 'La manche n’est pas en cours.', state: baseState };
  }
  const current = state.players[state.currentPlayerIndex];
  if (!current || current.id !== playerId) {
    return { ok: false, error: 'Ce n’est pas votre tour.', state: baseState };
  }

  if (state.pendingEffect !== 'NONE' && state.pendingDrawCount > 0) {
    return drawCardAction(baseState, playerId, rng);
  }

  if (!state.hasDrawnThisTurn) {
    // Passing without drawing triggers a draw first (rule 2)
    return drawCardAction(baseState, playerId, rng);
  }

  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;
  addLog(state, `${current.name} passe son tour.`, 'info');
  resolveCarteWatchAtTurnEnd(state, current.id, rng);
  state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
  return { ok: true, state, sound: 'card' };
}

export function announceCarte(baseState: GameState, playerId: string): ActionResult {
  const state = cloneState(baseState);
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { ok: false, error: 'Joueur introuvable.', state: baseState };
  }
  if (player.hand.length !== 1 && player.hand.length !== 2) {
    return {
      ok: false,
      error: 'Annoncez « Carte » lorsqu’il vous reste 1 carte (ou juste avant).',
      state: baseState,
    };
  }
  if (player.hasAnnouncedCarte) {
    return { ok: true, state };
  }

  player.hasAnnouncedCarte = true;
  player.cartePenaltyPending = false;
  if (state.carteWatchPlayerId === player.id) {
    state.carteWatchPlayerId = null;
    state.carteWatchTurnsLeft = 0;
  }
  addLog(state, `${player.name} annonce « Carte ! »`, 'special', true);
  return { ok: true, state, sound: 'carte' };
}

export function skipDisconnectedTurn(
  baseState: GameState,
  rng: () => number = Math.random,
): GameState {
  const state = cloneState(baseState);
  if (state.phase === 'AWAITING_SUIT') {
    const p = state.players.find((x) => x.id === state.awaitingSuitPlayerId);
    if (p && !p.isConnected) {
      state.currentSuit = 'spades';
      state.phase = 'PLAYING';
      state.awaitingSuitPlayerId = null;
      state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
      addLog(state, `${p.name} est absent : couleur Pique choisie automatiquement.`, 'warning');
    }
    return state;
  }
  if (state.phase !== 'PLAYING') return state;
  const current = state.players[state.currentPlayerIndex];
  if (!current || current.isConnected) return state;

  // If disconnected player has a pending draw, apply it cleanly then advance
  if (state.pendingEffect !== 'NONE' && state.pendingDrawCount > 0) {
    const res = drawCardAction(state, current.id, rng);
    addLog(res.state, `${current.name} est absent : tour sauté.`, 'warning');
    return res.state;
  }

  addLog(state, `${current.name} est absent : tour sauté.`, 'warning');
  state.hasDrawnThisTurn = false;
  state.drawnCardId = null;
  state.currentPlayerIndex = getNextPlayerIndex(state, state.currentPlayerIndex, 1);
  return state;
}

function pickAutoSuit(player: PlayerState): Suit {
  const counts: Record<Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };
  for (const c of player.hand) {
    if (c.suit !== 'joker') {
      counts[c.suit] += 1;
    }
  }
  let best: Suit = 'spades';
  let bestCount = -1;
  for (const s of SUITS) {
    if (counts[s] > bestCount) {
      bestCount = counts[s];
      best = s;
    }
  }
  return best;
}

/**
 * Resolves a turn when the thinking timer expires.
 * Shared deterministically by Solo mode and the authoritative Multiplayer server.
 */
export function handleTurnTimeout(
  baseState: GameState,
  expectedPlayerId?: string,
  rng: () => number = Math.random,
): ActionResult {
  if (baseState.phase === 'AWAITING_SUIT') {
    const waiting = baseState.players.find((p) => p.id === baseState.awaitingSuitPlayerId);
    if (!waiting) return { ok: false, state: baseState };
    if (expectedPlayerId && waiting.id !== expectedPlayerId) {
      return { ok: false, state: baseState };
    }
    const suit = pickAutoSuit(waiting);
    const res = chooseSuit(baseState, waiting.id, suit);
    if (!res.ok) return res;
    addLog(
      res.state,
      `Temps écoulé pour ${waiting.name} : ${SUIT_LABELS[suit]} choisi automatiquement.`,
      'warning',
    );
    return res;
  }

  if (baseState.phase !== 'PLAYING') {
    return { ok: false, state: baseState };
  }

  const current = baseState.players[baseState.currentPlayerIndex];
  if (!current) return { ok: false, state: baseState };
  if (expectedPlayerId && current.id !== expectedPlayerId) {
    return { ok: false, state: baseState };
  }

  // Forced draw penalty (+2 / +4)
  if (baseState.pendingEffect !== 'NONE' && baseState.pendingDrawCount > 0) {
    const res = drawCardAction(baseState, current.id, rng);
    if (res.ok) {
      addLog(
        res.state,
        `Temps écoulé pour ${current.name} : pioche automatique.`,
        'warning',
      );
    }
    return res;
  }

  // Already drew a card: immediately pass turn
  if (baseState.hasDrawnThisTurn) {
    const res = passTurn(baseState, current.id, rng);
    if (res.ok) {
      addLog(
        res.state,
        `Temps écoulé pour ${current.name} : tour passé automatiquement.`,
        'warning',
      );
    }
    return res;
  }

  // Otherwise draw 1 card and advance turn cleanly
  const drawnRes = drawCardAction(baseState, current.id, rng);
  if (!drawnRes.ok) return drawnRes;

  const stillMyTurn =
    drawnRes.state.phase === 'PLAYING' &&
    drawnRes.state.hasDrawnThisTurn &&
    drawnRes.state.players[drawnRes.state.currentPlayerIndex]?.id === current.id;

  if (stillMyTurn) {
    const passRes = passTurn(drawnRes.state, current.id, rng);
    if (passRes.ok) {
      addLog(
        passRes.state,
        `Temps écoulé pour ${current.name} : pioche et tour passé.`,
        'warning',
      );
      return passRes;
    }
  }

  addLog(
    drawnRes.state,
    `Temps écoulé pour ${current.name} : pioche automatique.`,
    'warning',
  );
  return drawnRes;
}

export function toPublicPlayer(player: PlayerState): PublicPlayerState {
  return {
    id: player.id,
    name: player.name,
    isAI: player.isAI,
    aiDifficulty: player.aiDifficulty,
    cardCount: player.hand.length,
    score: player.score,
    lastRoundScore: player.lastRoundScore,
    medals: { ...player.medals },
    medalPoints: getMedalPoints(player.medals),
    isHost: player.isHost,
    isReady: player.isReady,
    isConnected: player.isConnected,
    hasAnnouncedCarte: player.hasAnnouncedCarte,
    cartePenaltyPending: player.cartePenaltyPending,
    seatIndex: player.seatIndex,
  };
}

export function buildClientView(state: GameState, playerId: string): ClientGameView {
  const player = state.players.find((p) => p.id === playerId);
  const myHand = player ? player.hand : [];
  const playableCardIds: string[] = [];
  const blockedEightIds: string[] = [];

  if (player && state.phase === 'PLAYING') {
    for (const card of myHand) {
      const check = evaluateCardPlayability(state, player, card);
      if (check.playable) {
        playableCardIds.push(card.id);
      } else if (card.rank === '8' && myHand.length === 1) {
        blockedEightIds.push(card.id);
      }
    }
  }

  const currentPlayer = state.players[state.currentPlayerIndex] ?? null;

  return {
    phase: state.phase,
    roundNumber: state.roundNumber,
    deckCount: state.deck.length,
    topCard: getTopCard(state),
    discardCount: state.discardPile.length,
    currentSuit: state.currentSuit,
    direction: state.direction,
    currentPlayerIndex: state.currentPlayerIndex,
    currentPlayerId: currentPlayer?.id ?? null,
    players: state.players.map(toPublicPlayer),
    myHand: [...myHand],
    myId: playerId,
    pendingEffect: state.pendingEffect,
    pendingDrawCount: state.pendingDrawCount,
    aceWaveRemaining: state.aceWaveRemaining,
    hasDrawnThisTurn: state.hasDrawnThisTurn,
    drawnCardId: state.drawnCardId,
    awaitingSuitPlayerId: state.awaitingSuitPlayerId,
    carteWatchPlayerId: state.carteWatchPlayerId,
    lastBanner: state.lastBanner ? { ...state.lastBanner } : null,
    lastPlayedCardId: state.lastPlayedCardId,
    roundRankings: [...state.roundRankings],
    finalRankings: [...state.finalRankings],
    winnerId: state.winnerId,
    logs: [...state.logs],
    config: { ...state.config },
    playableCardIds,
    blockedEightIds,
  };
}
