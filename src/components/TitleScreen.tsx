import { useState } from 'react';
import { BookOpen, Play, Users } from 'lucide-react';
import {
  TURN_TIME_DEFAULT,
  TURN_TIME_OPTIONS,
  type AIDifficulty,
  type Card,
  type TurnTimeOption,
} from '../game/types';
import { PlayingCard } from './PlayingCard';

interface TitleScreenProps {
  onStartSolo: (config: {
    playerName: string;
    totalPlayers: number;
    difficulty: AIDifficulty;
    cardsPerPlayer: 7 | 8;
    turnTimeSeconds: TurnTimeOption;
  }) => void;
  onOpenMultiplayer: () => void;
  onOpenRules: () => void;
  defaultPlayerName: string;
}

const SHOWCASE_CARDS: { card: Card; anim: string }[] = [
  { card: { id: 'sc-1', suit: 'hearts', rank: 'A', color: 'red' }, anim: 'fan-float-a 5.4s ease-in-out infinite' },
  { card: { id: 'sc-2', suit: 'clubs', rank: '10', color: 'black' }, anim: 'fan-float-b 4.8s ease-in-out infinite' },
  { card: { id: 'sc-3', suit: 'spades', rank: '8', color: 'black' }, anim: 'fan-float-c 4.2s ease-in-out infinite' },
  { card: { id: 'sc-4', suit: 'diamonds', rank: 'J', color: 'red' }, anim: 'fan-float-d 5.1s ease-in-out infinite' },
  { card: { id: 'sc-5', suit: 'joker', rank: 'JOKER', color: 'red' }, anim: 'fan-float-e 5.6s ease-in-out infinite' },
];

export function TitleScreen({
  onStartSolo,
  onOpenMultiplayer,
  onOpenRules,
  defaultPlayerName,
}: TitleScreenProps) {
  const [showSoloSetup, setShowSoloSetup] = useState(false);
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [totalPlayers, setTotalPlayers] = useState(4);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('normal');
  const [cardsPerPlayer, setCardsPerPlayer] = useState<7 | 8>(7);
  const [turnTimeSeconds, setTurnTimeSeconds] = useState<TurnTimeOption>(TURN_TIME_DEFAULT);

  const handleSoloLaunch = () => {
    const clean = playerName.trim().slice(0, 20) || 'Vous';
    onStartSolo({
      playerName: clean,
      totalPlayers,
      difficulty,
      cardsPerPlayer,
      turnTimeSeconds,
    });
  };

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col items-center justify-center px-6 overflow-hidden ${
        showSoloSetup ? 'py-5' : 'py-12'
      }`}
    >
      <div className="relative z-10 w-full max-w-5xl flex flex-col items-center text-center">
        {/* Custom SVG Title Emblem */}
        <div className={`flex flex-col items-center ${showSoloSetup ? 'mb-3' : 'mb-6'}`}>
          <svg
            viewBox="0 0 120 76"
            className={showSoloSetup ? 'w-16 h-11 mb-1.5' : 'w-24 h-16 mb-3'}
            aria-hidden="true"
          >
            <path
              d="M22 64 L32 22 L60 12 L88 22 L98 64 Z"
              fill="#0a2e1f"
              stroke="#d4af37"
              strokeWidth="2.2"
            />
            <circle cx="60" cy="39" r="20" fill="#f8f5ec" stroke="#d4af37" strokeWidth="2.2" />
            <text
              x="60"
              y="48"
              textAnchor="middle"
              fill="#16181d"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="28"
            >
              8
            </text>
            <text x="36" y="47" textAnchor="middle" fill="#f1d479" fontSize="14">
              ♠
            </text>
            <text x="84" y="47" textAnchor="middle" fill="#dc2626" fontSize="14">
              ♥
            </text>
          </svg>

          <h1 className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-bold tracking-tight text-[#f8f5ec] leading-none">
            Le 8 Américain
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#cfe3d8] max-w-md">
            Videz votre main sans finir avec un 8, évitez les 500 points et collectionnez les médailles d’or.
          </p>
        </div>

        {/* Interactive Fanned Centerpiece Cards */}
        {!showSoloSetup && (
          <div
            className="relative flex items-center justify-center h-[160px] sm:h-[195px] my-4 w-full"
            aria-hidden="true"
          >
            <div className="flex items-end justify-center -space-x-3 sm:-space-x-4">
              {SHOWCASE_CARDS.map(({ card, anim }, i) => (
                <div
                  key={card.id}
                  style={{
                    animation: anim,
                    zIndex: i === 2 ? 20 : i === 1 || i === 3 ? 15 : 10,
                  }}
                >
                  <PlayingCard card={card} size="lg" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Primary Menu Actions or Solo Configuration */}
        {!showSoloSetup ? (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-xl">
            <button
              type="button"
              data-start="true"
              onClick={() => setShowSoloSetup(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#d4af37] text-[#141a16] font-semibold text-base hover:bg-[#e5c24f] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Mode Solo
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#0d3524] text-[#f8f5ec] border border-[#d4af37]/50 font-semibold text-base hover:bg-[#134630] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4" />
              Multijoueur
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-[#e7e2d4] hover:text-[#f8f5ec] hover:bg-white/5 font-medium text-base transition-all cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              Règles
            </button>
          </div>
        ) : (
          <div className="mt-4 w-full max-w-md rounded-xl casino-rail-plaque border border-[#d4af37]/40 p-5 text-left shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#f8f5ec] mb-3.5">
              Configurer la partie Solo
            </h2>

            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="solo-name"
                  className="block text-xs font-medium text-[#c5d9cd] mb-1.5"
                >
                  Votre pseudo
                </label>
                <input
                  id="solo-name"
                  type="text"
                  maxLength={20}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Ex. Marie"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#041a10] border border-[#d4af37]/30 text-[#f8f5ec] placeholder:text-[#7a9c89] focus:outline-none focus:border-[#f1d479]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium text-[#c5d9cd] mb-1.5">
                    Nombre de joueurs
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#041a10]">
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setTotalPlayers(n)}
                        className={`py-1.5 rounded text-sm font-semibold transition-colors cursor-pointer ${
                          totalPlayers === n
                            ? 'bg-[#d4af37] text-[#141a16]'
                            : 'text-[#c5d9cd] hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#c5d9cd] mb-1.5">
                    Cartes distribuées
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#041a10]">
                    {([7, 8] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCardsPerPlayer(c)}
                        className={`py-1.5 rounded text-sm font-semibold transition-colors cursor-pointer ${
                          cardsPerPlayer === c
                            ? 'bg-[#d4af37] text-[#141a16]'
                            : 'text-[#c5d9cd] hover:text-white'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#c5d9cd] mb-1.5">
                  Niveau des adversaires IA
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#041a10]">
                  {(['facile', 'normal', 'difficile'] as AIDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-1.5 rounded text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        difficulty === d
                          ? 'bg-[#d4af37] text-[#141a16]'
                          : 'text-[#c5d9cd] hover:text-white'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#c5d9cd] mb-1.5">
                  Temps de réflexion par tour
                </span>
                <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#041a10]">
                  {TURN_TIME_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setTurnTimeSeconds(sec)}
                      className={`py-1.5 rounded text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        turnTimeSeconds === sec
                          ? 'bg-[#d4af37] text-[#141a16]'
                          : 'text-[#c5d9cd] hover:text-white'
                      }`}
                      title={sec === 0 ? 'Temps illimité' : `${sec} secondes par tour`}
                    >
                      {sec === 0 ? '∞' : `${sec}s`}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowSoloSetup(false)}
                className="px-4 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-[#cfe3d8] hover:bg-white/5 cursor-pointer"
              >
                Retour
              </button>
              <button
                type="button"
                data-start="true"
                onClick={handleSoloLaunch}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4af37] text-[#141a16] text-sm font-bold hover:bg-[#e5c24f] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Lancer la partie
              </button>
            </div>
          </div>
        )}

        {/* Quiet inline key/mode hint in bottom safe margin */}
        <p className="mt-10 text-xs text-[#9ebea9]">
          54 cartes avec 2 Jokers · 2 à 4 joueurs · Manche jusqu’à 500 points · Médailles Or, Argent & Bronze
        </p>
      </div>
    </div>
  );
}
