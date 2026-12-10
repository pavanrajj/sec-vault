import React from 'react';
import { RotateCcw } from 'lucide-react';

interface PatternGridProps {
  selected: number[];
  onChange: (nodes: number[]) => void;
  disabled?: boolean;
  accent?: 'blue' | 'amber';
  showIndices?: boolean;
}

const NODE_COORDS: Array<{ x: number; y: number }> = [
  { x: 50, y: 50 },
  { x: 150, y: 50 },
  { x: 250, y: 50 },
  { x: 50, y: 150 },
  { x: 150, y: 150 },
  { x: 250, y: 150 },
  { x: 50, y: 250 },
  { x: 150, y: 250 },
  { x: 250, y: 250 },
];

export const PatternGrid: React.FC<PatternGridProps> = ({
  selected,
  onChange,
  disabled = false,
  accent = 'amber',
  showIndices = true,
}) => {
  const handleToggleNode = (index: number) => {
    if (disabled) return;
    if (selected.includes(index)) {
      // Allow deselecting only the last node to adjust step cleanly
      if (selected[selected.length - 1] === index) {
        onChange(selected.slice(0, -1));
      }
      return;
    }
    onChange([...selected, index]);
  };

  const strokeColor = accent === 'amber' ? '#f59e0b' : '#3b82f6';
  const activeRing =
    accent === 'amber'
      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
      : 'border-blue-400 bg-blue-500/20 text-blue-200';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[240px] h-[240px] sm:w-[264px] sm:h-[264px] bg-[#101319] rounded-2xl border border-white/[0.08] p-4">
        <svg
          viewBox="0 0 300 300"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {selected.length > 1 &&
            selected.slice(1).map((nodeIdx, i) => {
              const from = NODE_COORDS[selected[i]];
              const to = NODE_COORDS[nodeIdx];
              return (
                <line
                  key={`${selected[i]}-${nodeIdx}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={strokeColor}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeOpacity="0.7"
                />
              );
            })}
        </svg>

        <div className="relative z-10 grid grid-cols-3 grid-rows-3 w-full h-full place-items-center">
          {Array.from({ length: 9 }).map((_, idx) => {
            const orderPos = selected.indexOf(idx);
            const isActive = orderPos !== -1;
            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => handleToggleNode(idx)}
                aria-label={`Sequence node ${idx + 1}${isActive ? ` (step ${orderPos + 1})` : ''}`}
                aria-pressed={isActive}
                className={`w-12 h-12 min-w-[44px] min-h-[44px] rounded-full border-2 flex items-center justify-center text-xs font-mono tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isActive
                    ? activeRing
                    : 'border-slate-700 bg-[#171B24] text-slate-500 hover:border-slate-500'
                }`}
              >
                {isActive && showIndices ? orderPos + 1 : isActive ? '•' : ''}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between w-full max-w-[264px] mt-3 text-xs text-slate-400">
        <span className="tabular-nums">
          {selected.length} / 4+ nodes selected
        </span>
        <button
          type="button"
          disabled={disabled || selected.length === 0}
          onClick={() => onChange([])}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white disabled:opacity-30 px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Clear
        </button>
      </div>
    </div>
  );
};
