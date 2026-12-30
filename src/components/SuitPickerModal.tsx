import { SUIT_LABELS, SUIT_SYMBOLS, type Suit } from '../game/types';

interface SuitPickerModalProps {
  isOpen: boolean;
  onSelect: (suit: Suit) => void;
  title?: string;
}

const SUIT_OPTIONS: { suit: Suit; colorClass: string; bgClass: string }[] = [
  {
    suit: 'spades',
    colorClass: 'text-[#16181d]',
    bgClass: 'bg-[#f8f5ec] hover:bg-[#fffdf8] border-[#d4af37]/60',
  },
  {
    suit: 'hearts',
    colorClass: 'text-[#b91c1c]',
    bgClass: 'bg-[#f8f5ec] hover:bg-[#fffdf8] border-[#dc2626]/60',
  },
  {
    suit: 'diamonds',
    colorClass: 'text-[#b91c1c]',
    bgClass: 'bg-[#f8f5ec] hover:bg-[#fffdf8] border-[#dc2626]/60',
  },
  {
    suit: 'clubs',
    colorClass: 'text-[#16181d]',
    bgClass: 'bg-[#f8f5ec] hover:bg-[#fffdf8] border-[#d4af37]/60',
  },
];

export function SuitPickerModal({
  isOpen,
  onSelect,
  title = 'Choisissez la nouvelle couleur',
}: SuitPickerModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="suit-picker-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#072618] border border-[#d4af37]/50 p-6 shadow-2xl text-center">
        <h2
          id="suit-picker-title"
          className="font-display text-2xl font-bold text-[#f8f5ec] mb-2"
        >
          {title}
        </h2>
        <p className="text-xs text-[#b7cfc0] mb-5">
          Les prochains joueurs devront jouer cette couleur (ou un 8 / Joker).
        </p>

        <div className="grid grid-cols-2 gap-3">
          {SUIT_OPTIONS.map(({ suit, colorClass, bgClass }) => (
            <button
              key={suit}
              type="button"
              onClick={() => onSelect(suit)}
              className={`flex flex-col items-center justify-center py-4 rounded-lg border-2 transition-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer ${bgClass} ${colorClass}`}
            >
              <span className="text-4xl leading-none mb-1">{SUIT_SYMBOLS[suit]}</span>
              <span className="text-sm font-bold">{SUIT_LABELS[suit]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
