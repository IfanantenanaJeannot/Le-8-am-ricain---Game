import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  LogOut,
  MessageSquare,
  RotateCcw,
  RotateCw,
  ScrollText,
  Send,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type ChatMessage,
  type ClientGameView,
  type PublicPlayerState,
  SUIT_LABELS,
  type Suit,
} from '../game/types';
import { CardBack, PlayingCard } from './PlayingCard';

function SuitTokenGlyph({ suit }: { suit: Suit }) {
  const fill = suit === 'hearts' || suit === 'diamonds' ? '#b91c1c' : '#14161a';
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8 sm:w-9 sm:h-9" aria-hidden="true">
      {suit === 'clubs' && (
        <g transform="translate(18 18)" fill={fill}>
          <circle cx="0" cy="-6.2" r="5.4" />
          <circle cx="-5.8" cy="2.2" r="5.4" />
          <circle cx="5.8" cy="2.2" r="5.4" />
          <path d="M-2.2 2 L2.2 2 L4.8 11.4 L-4.8 11.4 Z" />
        </g>
      )}
      {suit === 'spades' && (
        <g transform="translate(18 18)" fill={fill}>
          <path d="M0 -12 C-2 -7.4, -11.4 -2, -11.4 4 C-11.4 8, -7.8 10.2, -4.4 10.2 C-2.2 10.2, -0.8 9, -0.3 8 L-3.2 12 L3.2 12 L0.3 8 C0.8 9, 2.2 10.2, 4.4 10.2 C7.8 10.2, 11.4 8, 11.4 4 C11.4 -2, 2 -7.4, 0 -12 Z" />
        </g>
      )}
      {suit === 'hearts' && (
        <g transform="translate(18 18.5)" fill={fill}>
          <path d="M0 11.2 C-1.6 9.8, -11.6 2.6, -11.6 -3.8 C-11.6 -8.4, -7.6 -11, -4.2 -11 C-2 -11, -0.6 -9.4, 0 -8 C0.6 -9.4, 2 -11, 4.2 -11 C7.6 -11, 11.6 -8.4, 11.6 -3.8 C11.6 2.6, 1.6 9.8, 0 11.2 Z" />
        </g>
      )}
      {suit === 'diamonds' && (
        <g transform="translate(18 18)" fill={fill}>
          <path d="M0 -12.4 L9.6 0 L0 12.4 L-9.6 0 Z" />
        </g>
      )}
    </svg>
  );
}

interface GameTableProps {
  view: ClientGameView;
  mode: 'solo' | 'multiplayer';
  roomCode?: string;
  chat?: ChatMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onRequestLeave: () => void;
  onPlayCard: (cardId: string) => void;
  onDrawCard: () => void;
  onPassTurn: () => void;
  onAnnounceCarte: () => void;
  onSendChat?: (text: string) => void;
  actionError?: string | null;
  turnRemainingMs?: number | null;
}

function OpponentSlot({
  player,
  isCurrentTurn,
  position,
}: {
  player: PublicPlayerState;
  isCurrentTurn: boolean;
  position: 'top' | 'left' | 'right';
}) {
  const showBackCount = Math.min(player.cardCount, 5);
  return (
    <div
      className={`flex flex-col items-center gap-1.5 px-3 py-2.5 rounded-xl border transition-colors ${
        isCurrentTurn
          ? 'bg-[#0e3f2a]/95 border-[#f1d479] shadow-lg shadow-[#d4af37]/15'
          : 'casino-rail-plaque border-[#d4af37]/25'
      } ${position === 'top' ? 'min-w-[175px]' : 'w-[140px] sm:w-[164px]'}`}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="text-xs sm:text-sm font-bold text-[#f8f5ec] truncate">
          {player.name}
        </span>
        <span className="text-xs font-mono-tab font-semibold text-[#f1d479] shrink-0">
          {player.score} pts
        </span>
      </div>

      {/* Tiny hidden cards fan */}
      <div className="flex items-center justify-center -space-x-4 h-11">
        {Array.from({ length: showBackCount }).map((_, idx) => (
          <CardBack
            key={idx}
            size="xs"
            className="transform"
          />
        ))}
        {player.cardCount === 0 && (
          <span className="text-xs font-semibold text-[#34d399]">Main vide !</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] text-[#c5d9cd]">
        <span className="tabular-nums font-medium">
          {player.cardCount} carte{player.cardCount > 1 ? 's' : ''}
        </span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums" title="Médailles (Or / Argent / Bronze)">
          🥇{player.medals.gold} 🥈{player.medals.silver} 🥉{player.medals.bronze}
        </span>
      </div>

      <div className="flex items-center gap-2 text-[10px] font-semibold h-4">
        {!player.isConnected ? (
          <span className="text-amber-300">Absent</span>
        ) : player.hasAnnouncedCarte && player.cardCount === 1 ? (
          <span className="text-[#f1d479]">« Carte ! »</span>
        ) : isCurrentTurn ? (
          <span className="text-[#34d399]">En train de jouer…</span>
        ) : null}
      </div>
    </div>
  );
}

export function GameTable({
  view,
  mode,
  roomCode,
  chat = [],
  muted,
  onToggleMute,
  onOpenRules,
  onRequestLeave,
  onPlayCard,
  onDrawCard,
  onPassTurn,
  onAnnounceCarte,
  onSendChat,
  actionError,
  turnRemainingMs = null,
}: GameTableProps) {
  const [copied, setCopied] = useState(false);
  const [sideTab, setSideTab] = useState<'log' | 'chat'>('log');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const prevDirectionRef = useRef<1 | -1>(view.direction);
  const [reversePulseKey, setReversePulseKey] = useState(0);

  useEffect(() => {
    if (prevDirectionRef.current !== view.direction) {
      prevDirectionRef.current = view.direction;
      setReversePulseKey((k) => k + 1);
    }
  }, [view.direction]);

  const myPlayer = view.players.find((p) => p.id === view.myId) ?? view.players[0];
  const myIndex = view.players.findIndex((p) => p.id === view.myId);
  const isMyTurn = view.phase === 'PLAYING' && view.currentPlayerId === view.myId;
  const currentTurnPlayer = view.players[view.currentPlayerIndex];

  // Arrange opponents clockwise starting after me
  const orderedOpponents: PublicPlayerState[] = [];
  for (let i = 1; i < view.players.length; i += 1) {
    orderedOpponents.push(view.players[(myIndex + i) % view.players.length]);
  }

  let leftOpp: PublicPlayerState | undefined;
  let topOpp: PublicPlayerState | undefined;
  let rightOpp: PublicPlayerState | undefined;
  if (orderedOpponents.length === 1) {
    topOpp = orderedOpponents[0];
  } else if (orderedOpponents.length === 2) {
    leftOpp = orderedOpponents[0];
    rightOpp = orderedOpponents[1];
  } else if (orderedOpponents.length >= 3) {
    leftOpp = orderedOpponents[0];
    topOpp = orderedOpponents[1];
    rightOpp = orderedOpponents[2];
  }

  const playableSet = new Set(view.playableCardIds);
  const blockedEightSet = new Set(view.blockedEightIds);

  const canCallCarte =
    Boolean(myPlayer) &&
    (view.myHand.length === 1 || view.myHand.length === 2) &&
    !myPlayer.hasAnnouncedCarte;

  const isForcedDraw = view.pendingEffect !== 'NONE' && view.pendingDrawCount > 0;

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleChatSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !onSendChat) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between p-2 sm:p-4 gap-2 sm:gap-3">
      {/* Top Perimeter HUD Strip */}
      <header className="casino-rail-plaque flex items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border border-[#d4af37]/38">
        <div className="flex items-center gap-x-2 sm:gap-x-3 text-xs sm:text-sm min-w-0">
          <span className="font-display font-bold text-[#f1d479] text-sm sm:text-lg whitespace-nowrap">
            Le 8 <span className="hidden sm:inline">Américain</span>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span className="font-semibold text-[#f8f5ec] tabular-nums whitespace-nowrap">
            M{view.roundNumber}
          </span>
          <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[#cfe3d8] whitespace-nowrap">
            {view.direction === 1 ? (
              <RotateCw className="w-3.5 h-3.5 text-[#f1d479] animate-orbit-cw" style={{ animationDuration: '8s' }} />
            ) : (
              <RotateCcw className="w-3.5 h-3.5 text-[#f1d479] animate-orbit-ccw" style={{ animationDuration: '8s' }} />
            )}
            {view.direction === 1 ? 'Horaire' : 'Anti-horaire'}
          </span>
          {roomCode && (
            <>
              <span className="text-white/25" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 font-mono-tab text-[#f1d479] hover:text-white cursor-pointer whitespace-nowrap"
                title="Copier le code de la room"
              >
                {roomCode}
                {copied ? <Check className="w-3 h-3 text-[#34d399]" /> : <Copy className="w-3 h-3" />}
              </button>
            </>
          )}
        </div>

        {/* Center Top Chronomètre */}
        {(() => {
          const totalSec = view.config.turnTimeSeconds ?? 0;
          const isUnlimited = totalSec <= 0;
          const isActiveRound = view.phase === 'PLAYING' || view.phase === 'AWAITING_SUIT';
          const effectiveMs =
            turnRemainingMs !== null
              ? Math.max(0, turnRemainingMs)
              : isUnlimited
                ? 0
                : totalSec * 1000;
          const remainingSec = Math.ceil(effectiveMs / 1000);
          const pct = isUnlimited || totalSec <= 0 ? 100 : Math.min(100, (effectiveMs / (totalSec * 1000)) * 100);
          const isCritical = !isUnlimited && isActiveRound && turnRemainingMs !== null && remainingSec <= 5;
          const isLow = !isUnlimited && isActiveRound && turnRemainingMs !== null && remainingSec <= 10 && !isCritical;
          const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
          const secs = String(remainingSec % 60).padStart(2, '0');
          const labelText = isUnlimited ? '∞' : `${mins}:${secs}`;

          return (
            <div
              role="timer"
              aria-live="off"
              aria-label={
                isUnlimited
                  ? 'Temps de réflexion illimité'
                  : `Chronomètre : ${remainingSec} secondes restantes`
              }
              title={
                isUnlimited
                  ? 'Temps de réflexion illimité'
                  : `Temps restant (${totalSec}s par tour)`
              }
              className={`relative shrink-0 flex flex-col items-center justify-center px-2.5 sm:px-3.5 py-1 rounded-lg border min-w-[76px] sm:min-w-[104px] transition-colors ${
                isCritical
                  ? 'bg-red-950/90 border-red-400/80 text-red-200 animate-pulse'
                  : isLow
                    ? 'bg-amber-950/80 border-amber-400/70 text-amber-200'
                    : 'bg-[#041a10]/90 border-[#d4af37]/45 text-[#f1d479]'
              }`}
            >
              <div className="flex items-center gap-1.5 leading-none">
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono-tab font-bold text-xs sm:text-sm tracking-wider">
                  {labelText}
                </span>
              </div>
              {!isUnlimited && (
                <div className="w-full h-[3px] mt-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-200 ease-linear ${
                      isCritical ? 'bg-red-400' : isLow ? 'bg-amber-400' : 'bg-[#d4af37]'
                    }`}
                    style={{ width: `${turnRemainingMs !== null ? pct : 100}%` }}
                  />
                </div>
              )}
            </div>
          );
        })()}

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            aria-label="Afficher le journal"
            className="lg:hidden p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-medium text-[#cfe3d8] hover:bg-white/10 cursor-pointer"
          >
            <ScrollText className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="p-1.5 sm:p-2 rounded-lg text-[#cfe3d8] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            aria-label="Ouvrir les règles"
            className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-medium text-[#cfe3d8] hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Règles</span>
          </button>
          <button
            type="button"
            onClick={onRequestLeave}
            aria-label="Quitter la partie"
            className="inline-flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-medium text-red-200 hover:bg-red-950/60 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Quitter</span>
          </button>
        </div>
      </header>

      {/* Main Layout: Table Arena + Desktop Side Log/Scores */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-3 min-h-0">
        {/* Card Table Arena */}
        <main className="casino-arena lg:col-span-9 rounded-3xl border-[6px] sm:border-[8px] border-[#2e1a12] flex flex-col justify-between gap-2 p-2.5 sm:p-4 min-h-0">
          {/* Mobile Compact Opponents Strip (all opponents in one horizontal row) */}
          <div className="grid sm:hidden grid-cols-3 gap-1.5">
            {orderedOpponents.map((opp) => {
              const active = view.currentPlayerId === opp.id;
              return (
                <div
                  key={opp.id}
                  className={`flex flex-col items-center px-2 py-1.5 rounded-lg border text-center min-w-0 ${
                    active
                      ? 'bg-[#0e3f2a]/92 border-[#f1d479]'
                      : 'bg-[#051d13]/75 border-white/12'
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#f8f5ec] truncate w-full">
                    {opp.name.replace(' (IA)', '')}
                  </span>
                  <span className="text-[10px] font-mono-tab text-[#f1d479]">
                    {opp.cardCount}c · {opp.score}p
                  </span>
                  <span className="text-[9px] text-[#c5d9cd] tabular-nums">
                    🥇{opp.medals.gold} 🥈{opp.medals.silver} 🥉{opp.medals.bronze}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Desktop Top Opponent */}
          <div className="hidden sm:flex items-center justify-center min-h-[82px]">
            {topOpp ? (
              <OpponentSlot
                player={topOpp}
                isCurrentTurn={view.currentPlayerId === topOpp.id}
                position="top"
              />
            ) : (
              <div className="h-6" />
            )}
          </div>

          {/* Middle Row: Left Opp · Center Deck & Talon · Right Opp */}
          <div className="flex items-center justify-between gap-2 sm:gap-4 px-1">
            <div className="hidden sm:flex items-center justify-start w-[164px] shrink-0">
              {leftOpp && (
                <OpponentSlot
                  player={leftOpp}
                  isCurrentTurn={view.currentPlayerId === leftOpp.id}
                  position="left"
                />
              )}
            </div>

            {/* Active Center Battle Zone */}
            <div className="flex-1 flex flex-col items-center justify-center gap-4 sm:gap-5">
              {/* Live turn / special effect banner */}
              <div
                className={`relative z-20 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-center max-w-md border ${
                  isForcedDraw && isMyTurn
                    ? 'bg-red-950/85 border-red-400/60 text-red-100'
                    : isMyTurn
                      ? 'bg-[#0c4a30]/92 border-[#f1d479]/70 text-[#fef9e7]'
                      : 'bg-[#051d13]/85 border-white/15 text-[#cfe3d8]'
                }`}
              >
                {actionError
                  ? actionError
                  : view.phase === 'AWAITING_SUIT'
                    ? view.awaitingSuitPlayerId === view.myId
                      ? 'Choisissez la nouvelle couleur demandée.'
                      : `${currentTurnPlayer?.name ?? 'Joueur'} choisit la couleur…`
                    : isForcedDraw && isMyTurn
                      ? view.pendingEffect === 'ACE_DRAW'
                        ? 'As joué ! Jouez un As pour parer ou piochez 2 cartes.'
                        : view.pendingEffect === 'TWO_DRAW'
                          ? `2 joué ! Jouez un 2, du ${SUIT_LABELS[view.currentSuit]} ou piochez 2 cartes.`
                          : 'Joker joué ! Vous devez piocher 4 cartes.'
                      : isMyTurn
                        ? view.hasDrawnThisTurn
                          ? 'Posez la carte piochée ou cliquez sur Passer.'
                          : 'À vous de jouer !'
                        : `Tour de ${currentTurnPlayer?.name ?? '…'}`}
              </div>

              {/* Deck + Discard surrounded by stationary animated elliptical direction ring */}
              <div className="relative flex flex-col items-center">
                <div className="relative flex items-center justify-center gap-5 sm:gap-9 py-6 px-9 sm:py-7 sm:px-14">
                  {/* Ambient marching dashed oval + directional arrowheads */}
                  <svg
                    viewBox="0 0 420 260"
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 w-full h-full overflow-visible"
                  >
                    <ellipse
                      cx="210"
                      cy="130"
                      rx="196"
                      ry="118"
                      fill="none"
                      stroke="#f1d479"
                      strokeOpacity="0.58"
                      strokeWidth="2.4"
                      strokeDasharray="12 10"
                      strokeLinecap="round"
                      className={view.direction === 1 ? 'animate-dash-cw' : 'animate-dash-ccw'}
                    />
                    {view.direction === 1 ? (
                      <g fill="#f1d479" fillOpacity="0.95">
                        {/* Top arrowhead pointing right (clockwise) */}
                        <path d="M 204 5 L 220 12 L 204 19 Z" />
                        {/* Bottom arrowhead pointing left (clockwise) */}
                        <path d="M 216 241 L 200 248 L 216 255 Z" />
                        {/* Right arrowhead pointing down (clockwise) */}
                        <path d="M 399 124 L 406 140 L 413 124 Z" />
                        {/* Left arrowhead pointing up (clockwise) */}
                        <path d="M 7 136 L 14 120 L 21 136 Z" />
                      </g>
                    ) : (
                      <g fill="#f1d479" fillOpacity="0.95">
                        {/* Top arrowhead pointing left (counter-clockwise) */}
                        <path d="M 216 5 L 200 12 L 216 19 Z" />
                        {/* Bottom arrowhead pointing right (counter-clockwise) */}
                        <path d="M 204 241 L 220 248 L 204 255 Z" />
                        {/* Right arrowhead pointing up (counter-clockwise) */}
                        <path d="M 399 136 L 406 120 L 413 136 Z" />
                        {/* Left arrowhead pointing down (counter-clockwise) */}
                        <path d="M 7 124 L 14 140 L 21 124 Z" />
                      </g>
                    )}
                  </svg>

                  {/* Instant pulse ring whenever direction flips via Valet */}
                  {reversePulseKey > 0 && (
                    <div
                      key={reversePulseKey}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#f1d479] animate-direction-flash"
                    />
                  )}

                  {/* Draw Pile (Pioche) */}
                  <button
                    type="button"
                    onClick={onDrawCard}
                    disabled={!isMyTurn || (view.hasDrawnThisTurn && !isForcedDraw)}
                    aria-label={`Piocher (${view.deckCount} cartes restantes)`}
                    className={`relative z-10 group flex flex-col items-center focus-visible:outline-none ${
                      isMyTurn && (!view.hasDrawnThisTurn || isForcedDraw)
                        ? 'cursor-pointer'
                        : 'opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <div className="relative">
                      <CardBack
                        size="lg"
                        count={view.deckCount}
                        className={
                          isMyTurn && (!view.hasDrawnThisTurn || isForcedDraw)
                            ? 'group-hover:-translate-y-1 group-hover:ring-2 group-hover:ring-[#f1d479] transition-transform'
                            : ''
                        }
                      />
                      {isForcedDraw && isMyTurn && (
                        <span className="absolute -top-2 -right-2 rounded-full bg-red-600 text-white font-mono-tab font-bold text-xs px-2 py-0.5 border border-red-200">
                          +{view.pendingDrawCount}
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Discard Pile (Talon) */}
                  <div className="relative z-10 flex flex-col items-center">
                    {view.topCard ? (
                      <PlayingCard
                        key={view.lastPlayedCardId ?? view.topCard.id}
                        card={view.topCard}
                        size="lg"
                        animateIn
                      />
                    ) : (
                      <div className="w-[98px] h-[142px] sm:w-[116px] sm:h-[168px] rounded-[9px] border-2 border-dashed border-white/25" />
                    )}
                  </div>
                </div>

                {/* Labels cleanly seated below the directional oval */}
                <div className="grid grid-cols-2 gap-5 sm:gap-9 px-9 sm:px-14 mt-1 text-xs font-medium text-[#cfe3d8] text-center">
                  <span className="w-[98px] sm:w-[116px] whitespace-nowrap">
                    {isMyTurn && (!view.hasDrawnThisTurn || isForcedDraw)
                      ? `Pioche · cliquer (${view.deckCount})`
                      : `Pioche · ${view.deckCount}`}
                  </span>
                  <span className="w-[98px] sm:w-[116px] whitespace-nowrap">
                    Talon · {view.discardCount}
                  </span>
                </div>
              </div>

              {/* Requested Suit Medallion (image only, zero text) */}
              <div className="relative z-20 flex items-center justify-center">
                <div
                  role="img"
                  aria-label={`Couleur demandée : ${SUIT_LABELS[view.currentSuit]}`}
                  title={SUIT_LABELS[view.currentSuit]}
                  className="casino-suit-token w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center"
                >
                  <SuitTokenGlyph suit={view.currentSuit} />
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-end w-[164px] shrink-0">
              {rightOpp && (
                <OpponentSlot
                  player={rightOpp}
                  isCurrentTurn={view.currentPlayerId === rightOpp.id}
                  position="right"
                />
              )}
            </div>
          </div>

          {/* Player Zone: Controls + Own Hand */}
          <section className="casino-rail-plaque rounded-2xl border border-[#d4af37]/38 px-2.5 sm:px-5 pt-2.5 pb-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm">
                <span className="font-bold text-[#f8f5ec]">{myPlayer?.name ?? 'Vous'}</span>
                <span className="font-mono-tab font-semibold text-[#f1d479]">
                  {myPlayer?.score ?? 0} pts
                </span>
                <span className="text-[#cfe3d8] tabular-nums text-xs">
                  {view.myHand.length} carte{view.myHand.length > 1 ? 's' : ''}
                </span>
                {myPlayer && (
                  <span className="hidden sm:inline text-xs text-[#c5d9cd] tabular-nums">
                    🥇{myPlayer.medals.gold} 🥈{myPlayer.medals.silver} 🥉{myPlayer.medals.bronze}
                  </span>
                )}
                {myPlayer?.hasAnnouncedCarte && view.myHand.length === 1 && (
                  <span className="text-xs font-bold text-[#f1d479]">« Carte ! » annoncé</span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onAnnounceCarte}
                  disabled={!canCallCarte}
                  className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                    canCallCarte
                      ? 'bg-[#d4af37] text-[#141a16] hover:bg-[#e5c24f] cursor-pointer ring-2 ring-[#fef3c7]/60'
                      : 'bg-white/5 text-white/35 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  Carte !
                </button>

                <button
                  type="button"
                  onClick={onPassTurn}
                  disabled={!isMyTurn || isForcedDraw || !view.hasDrawnThisTurn}
                  className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap border transition-colors ${
                    isMyTurn && !isForcedDraw && view.hasDrawnThisTurn
                      ? 'bg-[#0d3524] border-[#34d399]/60 text-[#ecfdf5] hover:bg-[#144c34] cursor-pointer'
                      : 'bg-white/5 text-white/35 border-white/10 cursor-not-allowed'
                  }`}
                >
                  Passer
                </button>
              </div>
            </div>

            {/* Player Hand (justify-start on mobile prevents left-side clipping during horizontal scroll) */}
            <div className="flex items-end justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto pt-4 pb-1 px-1 min-h-[126px] sm:min-h-[136px]">
              {view.myHand.map((card) => {
                const playable = playableSet.has(card.id);
                const blockedEight = blockedEightSet.has(card.id);
                const isDrawn = view.drawnCardId === card.id;
                return (
                  <div key={card.id} className="shrink-0">
                    <PlayingCard
                      card={card}
                      size="md"
                      playable={playable}
                      dimmed={isMyTurn && !playable && !blockedEight}
                      blockedEight={blockedEight}
                      isDrawnHighlight={isDrawn}
                      disabled={!playable}
                      onClick={() => onPlayCard(card.id)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        {/* Right Side Panel (Scores + Action Log / Chat) */}
        <aside
          className={`${
            drawerOpen ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col gap-3 max-h-[calc(100vh-110px)]`}
        >
          {/* Compact Scoreboard */}
          <div className="casino-rail-plaque rounded-xl border border-[#d4af37]/32 p-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#f1d479] mb-2.5">
              Scores · Objectif 500 pts
            </h2>
            <div className="space-y-1.5">
              {view.players.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between text-xs px-2 py-1.5 rounded ${
                    view.currentPlayerId === p.id ? 'bg-[#0e3f2a] text-white border border-[#d4af37]/40' : 'text-[#cfe3d8]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {p.name}
                      {!p.isConnected ? ' (absent)' : ''}
                    </p>
                    <p className="text-[11px] text-[#a9c4b4] tabular-nums">
                      🥇{p.medals.gold} 🥈{p.medals.silver} 🥉{p.medals.bronze} · {p.medalPoints} pts méd.
                    </p>
                  </div>
                  <span className="font-mono-tab text-sm font-bold text-[#f1d479] shrink-0">
                    {p.score}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Log / Chat Panel */}
          <div className="casino-rail-plaque flex-1 flex flex-col rounded-xl border border-[#d4af37]/32 p-3.5 min-h-[200px] overflow-hidden">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#03130c] mb-2.5">
              <button
                type="button"
                onClick={() => setSideTab('log')}
                className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  sideTab === 'log' ? 'bg-[#0e3f2a] text-[#f1d479]' : 'text-[#a9c4b4]'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                Journal
              </button>
              {mode === 'multiplayer' && (
                <button
                  type="button"
                  onClick={() => setSideTab('chat')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                    sideTab === 'chat' ? 'bg-[#0e3f2a] text-[#f1d479]' : 'text-[#a9c4b4]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat
                </button>
              )}
            </div>

            {sideTab === 'log' ? (
              <div className="flex-1 overflow-y-auto thin-scroll space-y-1.5 pr-1">
                {view.logs.map((entry) => (
                  <p
                    key={entry.id}
                    className={`text-xs leading-snug ${
                      entry.tone === 'victory'
                        ? 'text-[#34d399] font-semibold'
                        : entry.tone === 'warning'
                          ? 'text-amber-300'
                          : entry.tone === 'special'
                            ? 'text-[#f1d479]'
                            : 'text-[#cfe3d8]'
                    }`}
                  >
                    {entry.text}
                  </p>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto thin-scroll space-y-1.5 mb-2 pr-1">
                  {chat.map((msg) => (
                    <p
                      key={msg.id}
                      className={`text-xs leading-snug ${
                        msg.isSystem ? 'text-[#f1d479]/80 italic' : 'text-[#e7e2d4]'
                      }`}
                    >
                      {!msg.isSystem && (
                        <strong className="text-white mr-1">{msg.senderName} :</strong>
                      )}
                      {msg.text}
                    </p>
                  ))}
                </div>
                {onSendChat && (
                  <form onSubmit={handleChatSend} className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={240}
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Message…"
                      aria-label="Envoyer un message"
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#03130c] border border-white/15 text-xs text-[#f8f5ec] focus:outline-none focus:border-[#f1d479]"
                    />
                    <button
                      type="submit"
                      aria-label="Envoyer"
                      className="px-2.5 py-1.5 rounded bg-[#0d3524] text-[#f1d479] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
