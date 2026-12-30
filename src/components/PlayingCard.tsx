import { formatCardName } from '../game/engine';
import { type Card, RANK_DISPLAY, SUIT_SYMBOLS, type Suit } from '../game/types';

interface PlayingCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  blockedEight?: boolean;
  isDrawnHighlight?: boolean;
  animateIn?: boolean;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-12 h-[70px] rounded-[5px] text-xs',
  md: 'w-[78px] h-[112px] sm:w-[88px] sm:h-[126px] rounded-[7px] text-sm',
  lg: 'w-[98px] h-[142px] sm:w-[116px] sm:h-[168px] rounded-[9px] text-base',
};

/**
 * Classic poker pip coordinates (x, y in 0..100, flip = rotate 180° for lower pips)
 */
const PIP_LAYOUTS: Record<string, Array<[number, number, boolean?]>> = {
  A: [[50, 50]],
  '2': [
    [50, 18],
    [50, 82, true],
  ],
  '3': [
    [50, 18],
    [50, 50],
    [50, 82, true],
  ],
  '4': [
    [28, 18],
    [72, 18],
    [28, 82, true],
    [72, 82, true],
  ],
  '5': [
    [28, 18],
    [72, 18],
    [50, 50],
    [28, 82, true],
    [72, 82, true],
  ],
  '6': [
    [28, 18],
    [72, 18],
    [28, 50],
    [72, 50],
    [28, 82, true],
    [72, 82, true],
  ],
  '7': [
    [28, 18],
    [72, 18],
    [50, 34],
    [28, 50],
    [72, 50],
    [28, 82, true],
    [72, 82, true],
  ],
  '8': [
    [28, 18],
    [72, 18],
    [50, 34],
    [28, 50],
    [72, 50],
    [50, 66, true],
    [28, 82, true],
    [72, 82, true],
  ],
  '9': [
    [28, 16],
    [72, 16],
    [28, 39],
    [72, 39],
    [50, 50],
    [28, 61, true],
    [72, 61, true],
    [28, 84, true],
    [72, 84, true],
  ],
  '10': [
    [28, 16],
    [72, 16],
    [50, 29],
    [28, 39],
    [72, 39],
    [28, 61, true],
    [72, 61, true],
    [50, 71, true],
    [28, 84, true],
    [72, 84, true],
  ],
};

function SuitSvg({
  suit,
  x,
  y,
  scale = 1,
  flip = false,
  fill,
}: {
  suit: Suit;
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  fill: string;
}) {
  const transform = `translate(${x} ${y}) ${flip ? 'rotate(180) ' : ''}scale(${scale})`;
  if (suit === 'clubs') {
    return (
      <g transform={transform} fill={fill}>
        <circle cx="0" cy="-6.2" r="5.1" />
        <circle cx="-5.6" cy="2.2" r="5.1" />
        <circle cx="5.6" cy="2.2" r="5.1" />
        <path d="M-2.2 2 L2.2 2 L4.4 10.6 L-4.4 10.6 Z" />
      </g>
    );
  }
  if (suit === 'spades') {
    return (
      <g transform={transform} fill={fill}>
        <path d="M0 -11 C-2 -7, -10.5 -2, -10.5 3.6 C-10.5 7.4, -7.2 9.4, -4 9.4 C-2 9.4, -0.8 8.4, -0.3 7.4 L-2.8 11.2 L2.8 11.2 L0.3 7.4 C0.8 8.4, 2 9.4, 4 9.4 C7.2 9.4, 10.5 7.4, 10.5 3.6 C10.5 -2, 2 -7, 0 -11 Z" />
      </g>
    );
  }
  if (suit === 'hearts') {
    return (
      <g transform={transform} fill={fill}>
        <path d="M0 10.4 C-1.4 9.2, -10.5 2.4, -10.5 -3.6 C-10.5 -7.8, -7 -10.2, -3.9 -10.2 C-1.8 -10.2, -0.5 -8.8, 0 -7.4 C0.5 -8.8, 1.8 -10.2, 3.9 -10.2 C7 -10.2, 10.5 -7.8, 10.5 -3.6 C10.5 2.4, 1.4 9.2, 0 10.4 Z" />
      </g>
    );
  }
  // diamonds
  return (
    <g transform={transform} fill={fill}>
      <path d="M0 -11.2 L8.8 0 L0 11.2 L-8.8 0 Z" />
    </g>
  );
}

/**
 * Ornate vintage skull Joker emblem inspired by the classic black & white deck reference
 */
function VintageJokerArt({ color, size }: { color: 'red' | 'black'; size: 'sm' | 'md' | 'lg' }) {
  const ink = color === 'red' ? '#b31b1b' : '#141518';
  const accent = color === 'red' ? '#dc2626' : '#3a3d45';

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between py-[8%] px-[10%] select-none">
      {/* Vertical corner JOKER index top-left */}
      <div
        className={`absolute top-1 left-1 flex flex-col items-center font-display font-bold leading-[0.88] ${
          size === 'sm' ? 'text-[4.5px]' : size === 'md' ? 'text-[6px]' : 'text-[7px]'
        }`}
        style={{ color: ink }}
        aria-hidden="true"
      >
        {'JOKER'.split('').map((ch, idx) => (
          <span key={idx}>{ch}</span>
        ))}
      </div>

      {/* Vertical corner JOKER index bottom-right */}
      <div
        className={`absolute bottom-1 right-1 flex flex-col items-center font-display font-bold leading-[0.88] rotate-180 ${
          size === 'sm' ? 'text-[4.5px]' : size === 'md' ? 'text-[6px]' : 'text-[7px]'
        }`}
        style={{ color: ink }}
        aria-hidden="true"
      >
        {'JOKER'.split('').map((ch, idx) => (
          <span key={idx}>{ch}</span>
        ))}
      </div>

      {/* Top ornate Joker label */}
      <div
        className={`font-display font-bold tracking-wider leading-none ${
          size === 'sm' ? 'text-[7px]' : size === 'md' ? 'text-[10px]' : 'text-[13px]'
        }`}
        style={{ color: ink }}
      >
        JoKeR
      </div>

      {/* Center detailed decorative skull & filigree SVG */}
      <svg
        viewBox="0 0 80 86"
        className={size === 'sm' ? 'w-8 h-9' : size === 'md' ? 'w-[54px] h-[58px]' : 'w-[72px] h-[76px]'}
        aria-hidden="true"
      >
        {/* Outer scrollwork filigree wreath */}
        <g fill="none" stroke={accent} strokeWidth="1.2" opacity="0.85">
          <path d="M40 6 C22 6, 12 20, 14 38 C16 56, 26 70, 40 76 C54 70, 64 56, 66 38 C68 20, 58 6, 40 6 Z" strokeDasharray="2 2.2" />
          <path d="M18 18 C10 22, 8 34, 15 40" />
          <path d="M62 18 C70 22, 72 34, 65 40" />
          <path d="M18 62 C12 56, 10 46, 18 44" />
          <path d="M62 62 C68 56, 70 46, 62 44" />
          <circle cx="40" cy="8" r="2.2" fill={ink} />
          <circle cx="40" cy="78" r="2.2" fill={ink} />
          <circle cx="11" cy="39" r="1.8" fill={ink} />
          <circle cx="69" cy="39" r="1.8" fill={ink} />
        </g>

        {/* Ornate skull silhouette */}
        <path
          d="M40 16 C27 16, 20 25, 20 37 C20 45, 24 50, 27 53 L27 63 C27 66, 30 68, 33 68 L47 68 C50 68, 53 66, 53 63 L53 53 C56 50, 60 45, 60 37 C60 25, 53 16, 40 16 Z"
          fill={ink}
        />
        {/* Decorative crown/scrolls inside skull forehead */}
        <g fill="#ffffff" opacity="0.92">
          <path d="M40 20 L42.8 25 L40 29 L37.2 25 Z" />
          <circle cx="32.5" cy="26" r="2.1" />
          <circle cx="47.5" cy="26" r="2.1" />
          <path d="M26 32 C30 28, 34 30, 36 33" stroke="#ffffff" strokeWidth="1.2" fill="none" />
          <path d="M54 32 C50 28, 46 30, 44 33" stroke="#ffffff" strokeWidth="1.2" fill="none" />
          {/* Eye sockets */}
          <ellipse cx="32" cy="40" rx="5.5" ry="6.2" fill="#ffffff" />
          <ellipse cx="48" cy="40" rx="5.5" ry="6.2" fill="#ffffff" />
          <circle cx="32" cy="40" r="2.5" fill={ink} />
          <circle cx="48" cy="40" r="2.5" fill={ink} />
          {/* Nasal heart inverted */}
          <path d="M40 44.5 L36.8 52.5 L40 51.2 L43.2 52.5 Z" />
          {/* Teeth */}
          <rect x="31" y="57.5" width="2.6" height="7" rx="0.8" />
          <rect x="35.1" y="57.5" width="2.6" height="7.5" rx="0.8" />
          <rect x="39.2" y="57.5" width="2.6" height="7.5" rx="0.8" />
          <rect x="43.3" y="57.5" width="2.6" height="7.5" rx="0.8" />
          <rect x="47.4" y="57.5" width="2.6" height="7" rx="0.8" />
        </g>

        {/* Bottom flourish ribbon */}
        <path d="M22 72 Q40 80 58 72" fill="none" stroke={ink} strokeWidth="1.4" />
      </svg>

      {/* Bottom inverted ornate Joker label */}
      <div
        className={`font-display font-bold tracking-wider leading-none rotate-180 ${
          size === 'sm' ? 'text-[7px]' : size === 'md' ? 'text-[10px]' : 'text-[13px]'
        }`}
        style={{ color: ink }}
      >
        JoKeR
      </div>
    </div>
  );
}

const COURT_ARTWORK: Record<'J' | 'Q' | 'K', string> = {
  J: '/src/assets/images/court_jack_j_1798612410011.jpg',
  Q: '/src/assets/images/court_queen_q_1798612408148.jpg',
  K: '/src/assets/images/court_king_k_1798612407940.jpg',
};

function CourtCardFrame({ card }: { card: Card }) {
  const rank = card.rank as 'J' | 'Q' | 'K';
  const artSrc = COURT_ARTWORK[rank];
  const borderColor = card.color === 'red' ? 'border-[#991b1b]/80' : 'border-[#27272a]';

  return (
    <div className="w-full h-full px-[17%] py-[9%] flex items-center justify-center">
      <div
        className={`relative w-full h-full rounded-[2px] border ${borderColor} bg-white overflow-hidden flex flex-col`}
      >
        {/* Top half portrait */}
        <div className="relative flex-1 w-full overflow-hidden">
          <img
            src={artSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top mix-blend-multiply select-none pointer-events-none"
          />
        </div>

        {/* Classic gold & ink dividing line */}
        <div className="relative h-[1.5px] w-full bg-[#1a1a1a] shrink-0">
          <div className="absolute inset-x-0 top-0 h-[0.75px] bg-[#d4af37]" />
        </div>

        {/* Bottom half mirrored 180° portrait */}
        <div className="relative flex-1 w-full overflow-hidden rotate-180">
          <img
            src={artSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top mix-blend-multiply select-none pointer-events-none"
          />
        </div>
      </div>
    </div>
  );
}

function NumberPipGrid({ card }: { card: Card }) {
  const fill = card.color === 'red' ? '#c81e1e' : '#14161a';
  const suit = card.suit as Suit;
  const pips = PIP_LAYOUTS[card.rank] ?? PIP_LAYOUTS.A;
  const scale = card.rank === 'A' ? 1.55 : card.rank === '2' || card.rank === '3' ? 0.92 : 0.78;

  return (
    <div className="w-full h-full px-[17%] py-[12%]">
      <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {pips.map(([x, y, flip], idx) => (
          <SuitSvg key={idx} suit={suit} x={x} y={y} scale={scale} flip={flip} fill={fill} />
        ))}
      </svg>
    </div>
  );
}

export function PlayingCard({
  card,
  size = 'md',
  playable = false,
  dimmed = false,
  blockedEight = false,
  isDrawnHighlight = false,
  animateIn = false,
  onClick,
  className = '',
  disabled = false,
}: PlayingCardProps) {
  const isRed = card.color === 'red';
  const textColor = isRed ? 'text-[#c81e1e]' : 'text-[#14161a]';
  const isJoker = card.rank === 'JOKER';
  const isCourt = card.rank === 'J' || card.rank === 'Q' || card.rank === 'K';
  const symbol = card.suit === 'joker' ? '' : SUIT_SYMBOLS[card.suit];
  const label = RANK_DISPLAY[card.rank];

  const baseClass = `relative select-none playing-card border ${SIZE_CLASSES[size]} ${textColor} ${
    animateIn ? 'animate-card-enter' : ''
  } ${
    playable && !disabled
      ? 'playing-card-playable border-[#d4af37] ring-2 ring-[#f1d479]/85 cursor-pointer'
      : blockedEight
        ? 'border-[#ef4444]/85 ring-2 ring-[#ef4444]/60 opacity-85'
        : dimmed
          ? 'border-[#9ca3af] opacity-55 brightness-95'
          : 'border-[#33363d]'
  } ${isDrawnHighlight ? 'ring-2 ring-[#34d399]' : ''} ${className}`;

  const content = isJoker ? (
    <VintageJokerArt color={card.color} size={size} />
  ) : (
    <>
      {/* Top-left corner index */}
      <div className="absolute top-[3px] left-[4px] flex flex-col items-center leading-[0.95] pointer-events-none">
        <span
          className={`font-display font-bold tracking-tighter tabular-nums ${
            size === 'sm' ? 'text-[9px]' : size === 'md' ? 'text-[12px] sm:text-[13px]' : 'text-[15px]'
          }`}
        >
          {label}
        </span>
        <span className={size === 'sm' ? 'text-[8px]' : size === 'md' ? 'text-[10px]' : 'text-[12px]'}>
          {symbol}
        </span>
      </div>

      {/* Center classic poker pips or double-ended court portrait */}
      <div className="absolute inset-0 pointer-events-none">
        {isCourt ? <CourtCardFrame card={card} /> : <NumberPipGrid card={card} />}
      </div>

      {/* Bottom-right corner index rotated 180° */}
      <div className="absolute bottom-[3px] right-[4px] flex flex-col items-center leading-[0.95] rotate-180 pointer-events-none">
        <span
          className={`font-display font-bold tracking-tighter tabular-nums ${
            size === 'sm' ? 'text-[9px]' : size === 'md' ? 'text-[12px] sm:text-[13px]' : 'text-[15px]'
          }`}
        >
          {label}
        </span>
        <span className={size === 'sm' ? 'text-[8px]' : size === 'md' ? 'text-[10px]' : 'text-[12px]'}>
          {symbol}
        </span>
      </div>

      {blockedEight && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#7f1d1d] px-1.5 py-0.5 text-[9px] font-semibold text-[#fef2f2] border border-[#ef4444]/70 z-10">
          Interdit fin
        </span>
      )}

      {isDrawnHighlight && playable && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#065f46] px-1.5 py-0.5 text-[9px] font-semibold text-[#ecfdf5] border border-[#34d399]/70 z-10">
          Piochée
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={`${formatCardName(card)}${
          playable ? ', jouable' : blockedEight ? ', impossible de finir avec un 8' : ''
        }`}
        className={`${baseClass} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f1d479]`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={baseClass} aria-label={formatCardName(card)}>
      {content}
    </div>
  );
}

/**
 * Classic monochrome ornate filigree playing card back matching the attached reference image
 */
function FiligreeBackMedallion({ y }: { y: number }) {
  return (
    <g transform={`translate(50 ${y})`}>
      {/* Lace scalloped oval */}
      <ellipse cx="0" cy="0" rx="22" ry="25" fill="#111317" stroke="#ffffff" strokeWidth="1.4" />
      <ellipse cx="0" cy="0" rx="18" ry="21" fill="none" stroke="#ffffff" strokeWidth="0.9" strokeDasharray="2 1.8" />
      {/* Mini vintage skull crest */}
      <path
        d="M0 -13 C-8 -13, -12 -7, -12 0 C-12 5, -9 8, -7 10 L-7 15 C-7 16.5, -5.5 17.5, -4 17.5 L4 17.5 C5.5 17.5, 7 16.5, 7 15 L7 10 C9 8, 12 5, 12 0 C12 -7, 8 -13, 0 -13 Z"
        fill="#f8f8f8"
        stroke="#111317"
        strokeWidth="0.8"
      />
      <ellipse cx="-4.2" cy="0" rx="2.6" ry="3" fill="#111317" />
      <ellipse cx="4.2" cy="0" rx="2.6" ry="3" fill="#111317" />
      <path d="M0 3 L-1.6 7 L1.6 7 Z" fill="#111317" />
      <line x1="-3.5" y1="12" x2="-3.5" y2="16.5" stroke="#111317" strokeWidth="1" />
      <line x1="0" y1="12" x2="0" y2="16.5" stroke="#111317" strokeWidth="1" />
      <line x1="3.5" y1="12" x2="3.5" y2="16.5" stroke="#111317" strokeWidth="1" />
    </g>
  );
}

export function CardBack({
  size = 'sm',
  count,
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  count?: number;
  className?: string;
}) {
  const dims =
    size === 'xs'
      ? 'w-7 h-10 rounded-[4px] p-[2px]'
      : size === 'sm'
        ? 'w-11 h-16 rounded-[5px] p-[2.5px]'
        : size === 'md'
          ? 'w-[78px] h-[112px] sm:w-[88px] sm:h-[126px] rounded-[7px] p-[4px]'
          : 'w-[98px] h-[142px] sm:w-[116px] sm:h-[168px] rounded-[9px] p-[5px]';

  return (
    <div className={`relative playing-card-back border border-[#2c2f36] ${dims} ${className}`}>
      <svg
        viewBox="0 0 100 144"
        className="w-full h-full rounded-[2px]"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id="filigree-lace" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill="#14161a" />
            <circle cx="6" cy="6" r="4" fill="none" stroke="#f5f5f5" strokeWidth="0.7" />
            <circle cx="6" cy="6" r="1.4" fill="#f5f5f5" />
            <path d="M0 0 L3 3 M12 0 L9 3 M0 12 L3 9 M12 12 L9 9" stroke="#f5f5f5" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100" height="144" fill="#14161a" />
        <rect x="2.5" y="2.5" width="95" height="139" fill="url(#filigree-lace)" stroke="#ffffff" strokeWidth="1.2" />
        <rect x="7" y="7" width="86" height="130" fill="none" stroke="#ffffff" strokeWidth="0.8" strokeDasharray="3 2" />
        <FiligreeBackMedallion y={42} />
        <g transform="rotate(180 50 102)">
          <FiligreeBackMedallion y={102} />
        </g>
        <line x1="12" y1="72" x2="88" y2="72" stroke="#ffffff" strokeWidth="1" />
        <circle cx="50" cy="72" r="5" fill="#14161a" stroke="#ffffff" strokeWidth="1.2" />
        <circle cx="50" cy="72" r="2" fill="#ffffff" />
      </svg>

      {typeof count === 'number' && (
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="px-2.5 py-1 rounded bg-[#14161a]/92 border border-[#f1d479]/80 font-mono-tab font-bold text-[#f8f5ec] text-base sm:text-lg shadow-lg">
            {count}
          </span>
        </span>
      )}
    </div>
  );
}
