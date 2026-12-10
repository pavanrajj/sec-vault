import React, { useEffect } from 'react';
import { Delete, ArrowRight } from 'lucide-react';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  minLength?: number;
  maxLength?: number;
  disabled?: boolean;
  label?: string;
  submitLabel?: string;
  accent?: 'blue' | 'amber';
}

export const PinPad: React.FC<PinPadProps> = ({
  value,
  onChange,
  onSubmit,
  minLength = 4,
  maxLength = 6,
  disabled = false,
  label = 'PIN entry',
  submitLabel = 'Unlock',
  accent = 'blue',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (/^\d$/.test(e.key)) {
        if (value.length < maxLength) {
          onChange(value + e.key);
        }
      } else if (e.key === 'Backspace') {
        onChange(value.slice(0, -1));
      } else if (e.key === 'Enter' && value.length >= minLength) {
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [value, onChange, onSubmit, minLength, maxLength, disabled]);

  const appendDigit = (digit: string) => {
    if (disabled || value.length >= maxLength) return;
    onChange(value + digit);
  };

  const handleBackspace = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const canSubmit = !disabled && value.length >= minLength && value.length <= maxLength;

  const dotActiveClass =
    accent === 'amber'
      ? 'bg-amber-400 border-amber-400 scale-110'
      : 'bg-blue-400 border-blue-400 scale-110';

  const submitClass =
    accent === 'amber'
      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
      : 'bg-blue-600 hover:bg-blue-500 text-white';

  return (
    <div className="flex flex-col items-center w-full max-w-[300px] mx-auto select-none">
      {/* Visual PIN dots (never renders plaintext digits) */}
      <div
        role="group"
        aria-label={label}
        className="flex items-center justify-center gap-3.5 h-10 mb-6"
      >
        {Array.from({ length: maxLength }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <span
              key={idx}
              aria-hidden="true"
              className={`w-3.5 h-3.5 rounded-full border transition-all duration-150 ${
                filled
                  ? dotActiveClass
                  : idx < minLength
                    ? 'border-slate-600 bg-transparent'
                    : 'border-slate-800 bg-transparent opacity-50'
              }`}
            />
          );
        })}
      </div>

      {/* Numeric keypad */}
      <div className="grid grid-cols-3 gap-3 w-full">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabled}
            onClick={() => appendDigit(digit)}
            aria-label={`Digit ${digit}`}
            className="h-14 min-h-[44px] rounded-2xl bg-[#161A22] hover:bg-[#1E2430] active:scale-95 border border-white/[0.06] text-xl font-medium text-slate-100 tabular-nums transition-all duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleBackspace}
          aria-label="Backspace"
          className="h-14 min-h-[44px] rounded-2xl bg-[#12151C] hover:bg-[#1A1F29] active:scale-95 border border-white/[0.05] text-slate-300 flex items-center justify-center transition-all duration-150 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Delete className="w-5 h-5" />
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => appendDigit('0')}
          aria-label="Digit 0"
          className="h-14 min-h-[44px] rounded-2xl bg-[#161A22] hover:bg-[#1E2430] active:scale-95 border border-white/[0.06] text-xl font-medium text-slate-100 tabular-nums transition-all duration-150 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          0
        </button>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={onSubmit}
          aria-label={submitLabel}
          className={`h-14 min-h-[44px] rounded-2xl font-medium flex items-center justify-center transition-all duration-150 active:scale-95 disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${submitClass}`}
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
