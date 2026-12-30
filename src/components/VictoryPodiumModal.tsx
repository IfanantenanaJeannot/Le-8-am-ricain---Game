import { useMemo } from 'react';
import { Award, Home, Play, RotateCcw } from 'lucide-react';
import type { RoundRankingEntry } from '../game/types';

interface VictoryPodiumModalProps {
  isOpen: boolean;
  isFinal: boolean;
  roundNumber: number;
  rankings: RoundRankingEntry[];
  isHost: boolean;
  onNextRound: () => void;
  onReturnHome: () => void;
}

const CONFETTI_COLORS = ['#f1d479', '#d4af37', '#e5e7eb', '#34d399', '#f87171', '#fef3c7'];

function MedalOrb({ type }: { type: 'gold' | 'silver' | 'bronze' }) {
  const palette =
    type === 'gold'
      ? {
          outer: 'from-[#fff6cc] via-[#f1d479] to-[#a67c14]',
          ring: 'border-[#fff2b2]',
          glyph: '🥇',
          label: 'Or',
        }
      : type === 'silver'
        ? {
            outer: 'from-[#ffffff] via-[#d1d5db] to-[#6b7280]',
            ring: 'border-[#f3f4f6]',
            glyph: '🥈',
            label: 'Argent',
          }
        : {
            outer: 'from-[#fed7aa] via-[#c2834b] to-[#7c3f12]',
            ring: 'border-[#fde68a]',
            glyph: '🥉',
            label: 'Bronze',
          };

  return (
    <div
      className={`medal-badge-shine animate-medal-float relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br ${palette.outer} border-2 ${palette.ring} flex items-center justify-center shadow-xl`}
      aria-label={`Médaille d’${palette.label}`}
    >
      <span className="text-2xl sm:text-3xl select-none" aria-hidden="true">
        {palette.glyph}
      </span>
    </div>
  );
}

export function VictoryPodiumModal({
  isOpen,
  isFinal,
  roundNumber,
  rankings,
  isHost,
  onNextRound,
  onReturnHome,
}: VictoryPodiumModalProps) {
  const confetti = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 3.7 + 2) % 98}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: `${(i % 7) * 0.18}s`,
        duration: `${2.2 + (i % 5) * 0.35}s`,
        size: i % 2 === 0 ? 'w-2 h-3' : 'w-2.5 h-2.5 rounded-full',
      })),
    [],
  );

  if (!isOpen || rankings.length === 0) return null;

  const first = rankings[0];
  const second = rankings[1];
  const third = rankings[2];

  // Visual podium order: 2nd (left), 1st (center elevated), 3rd (right)
  const podiumSlots: { entry?: RoundRankingEntry; medal: 'silver' | 'gold' | 'bronze'; height: string; delay: string }[] = [
    { entry: second, medal: 'silver', height: 'h-24 sm:h-28', delay: '120ms' },
    { entry: first, medal: 'gold', height: 'h-32 sm:h-40', delay: '0ms' },
    { entry: third, medal: 'bronze', height: 'h-20 sm:h-24', delay: '220ms' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="podium-title"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#072618] border border-[#d4af37]/50 shadow-2xl overflow-hidden my-auto">
        {/* Confetti layer */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className={`absolute top-0 ${piece.size}`}
              style={{
                left: piece.left,
                backgroundColor: piece.color,
                animation: `confetti-fall ${piece.duration} linear ${piece.delay} infinite`,
              }}
            />
          ))}
        </div>

        <div className="relative z-10 p-6 sm:p-8">
          <div className="text-center mb-6">
            <p className="text-xs font-semibold tracking-wider uppercase text-[#f1d479] mb-1">
              {isFinal ? 'Partie terminée · 500 points atteints' : `Fin de la manche ${roundNumber}`}
            </p>
            <h2
              id="podium-title"
              className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec]"
            >
              {isFinal
                ? `${first.name} remporte la partie !`
                : `${first.name} gagne la manche !`}
            </h2>
          </div>

          {/* Animated Podium */}
          <div className="flex items-end justify-center gap-3 sm:gap-5 mb-7 pt-4">
            {podiumSlots.map(({ entry, medal, height, delay }) => {
              if (!entry) return <div key={medal} className="w-24 sm:w-32" />;
              const baseColor =
                medal === 'gold'
                  ? 'from-[#d4af37]/45 to-[#8a6510]/65 border-[#f1d479]/70'
                  : medal === 'silver'
                    ? 'from-[#cbd5e1]/35 to-[#475569]/60 border-[#e2e8f0]/60'
                    : 'from-[#d97706]/35 to-[#78350f]/60 border-[#fbbf24]/50';

              return (
                <div
                  key={entry.playerId}
                  className="animate-podium-rise flex flex-col items-center w-28 sm:w-36"
                  style={{ animationDelay: delay }}
                >
                  <div className="mb-2">
                    <MedalOrb type={medal} />
                  </div>
                  <p className="text-sm sm:text-base font-bold text-[#f8f5ec] truncate max-w-full text-center">
                    {entry.name}
                  </p>
                  <p className="text-xs text-[#cfe3d8] tabular-nums mb-2">
                    {isFinal ? `${entry.totalScore} pts` : `+${entry.roundScore} pts`}
                  </p>
                  <div
                    className={`w-full ${height} rounded-t-xl border-t-2 border-x bg-gradient-to-b ${baseColor} flex flex-col items-center justify-center`}
                  >
                    <span className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec] tabular-nums">
                      {entry.rank}
                    </span>
                    <span className="text-[11px] text-[#f5f2e9]/90 tabular-nums mt-0.5">
                      {entry.medalPoints} pts méd.
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete Ranking & Medal Totals */}
          <div className="rounded-xl bg-[#041a10]/85 border border-white/10 overflow-hidden mb-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#a9c4b4] border-b border-white/10">
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">Joueur</th>
                  <th className="py-2.5 px-3 font-medium text-right">Manche</th>
                  <th className="py-2.5 px-3 font-medium text-right">Total</th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" /> Médailles
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((entry) => (
                  <tr
                    key={entry.playerId}
                    className="border-b border-white/5 last:border-b-0 text-[#f5f2e9]"
                  >
                    <td className="py-2.5 px-3 font-mono-tab font-semibold text-[#f1d479]">
                      {entry.rank}
                    </td>
                    <td className="py-2.5 px-3 font-medium truncate max-w-[140px]">
                      {entry.name}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#cfe3d8]">
                      +{entry.roundScore}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tab font-semibold">
                      {entry.totalScore}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap text-xs">
                      <span title="Or">🥇{entry.medals.gold}</span>{' '}
                      <span title="Argent">🥈{entry.medals.silver}</span>{' '}
                      <span title="Bronze">🥉{entry.medals.bronze}</span>{' '}
                      <span className="text-[#f1d479] font-semibold">({entry.medalPoints})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReturnHome}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-white/20 text-sm font-medium text-[#dce8e1] hover:bg-white/5 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Accueil
            </button>

            {isHost ? (
              <button
                type="button"
                data-start="true"
                onClick={onNextRound}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#d4af37] text-[#141a16] text-sm font-bold hover:bg-[#e5c24f] cursor-pointer"
              >
                {isFinal ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    Nouvelle partie
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Nouvelle manche
                  </>
                )}
              </button>
            ) : (
              <p className="text-xs text-[#b7cfc0]">
                En attente de l’hôte pour lancer la {isFinal ? 'nouvelle partie' : 'manche suivante'}…
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
