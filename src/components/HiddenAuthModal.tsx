import React, { useEffect, useState } from 'react';
import { X, ShieldAlert, ArrowRight, AlertTriangle } from 'lucide-react';
import { PatternGrid } from './PatternGrid';
import { PinPad } from './PinPad';
import {
  RateLimitState,
  formatRemainingDuration,
  getAuthBlockStatus,
} from '../security/rateLimiter';
import { isValidSequence } from '../vault/vaultLogic';

interface HiddenAuthModalProps {
  isOpen: boolean;
  selectedPhotoCount: number;
  rateLimit: RateLimitState;
  onClose: () => void;
  onVerifyHiddenAccess: (
    sequence: number[],
    hiddenPin: string
  ) => Promise<{ ok: boolean }>;
}

export const HiddenAuthModal: React.FC<HiddenAuthModalProps> = ({
  isOpen,
  selectedPhotoCount,
  rateLimit,
  onClose,
  onVerifyHiddenAccess,
}) => {
  const [step, setStep] = useState<'sequence' | 'pin'>('sequence');
  const [sequence, setSequence] = useState<number[]>([]);
  const [hiddenPin, setHiddenPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) {
      setStep('sequence');
      setSequence([]);
      setHiddenPin('');
      setError(null);
      setVerifying(false);
      return;
    }
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const blockStatus = getAuthBlockStatus(rateLimit, now);

  const handleAdvanceToPin = () => {
    if (!isValidSequence(sequence) || blockStatus.blocked) return;
    setError(null);
    setStep('pin');
  };

  const handleSubmit = async () => {
    if (blockStatus.blocked || verifying) return;
    setVerifying(true);
    setError(null);
    // Evaluates BOTH sequence and hidden PIN simultaneously without revealing partial correctness
    const res = await onVerifyHiddenAccess(sequence, hiddenPin);
    setVerifying(false);
    if (!res.ok) {
      // Never disclose whether sequence or PIN was partially right
      setError('Authentication failed. Returning to normal folder.');
      setSequence([]);
      setHiddenPin('');
      setStep('sequence');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hidden-auth-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#12151B] border border-white/[0.1] rounded-2xl p-6 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1A1F29] border border-white/[0.08] flex items-center justify-center text-slate-300">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 id="hidden-auth-title" className="text-base font-semibold text-white">
                Additional Verification
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {selectedPhotoCount} item{selectedPhotoCount === 1 ? '' : 's'} selected · Factor{' '}
                {step === 'sequence' ? '1' : '2'} of 2
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel verification"
            className="w-10 h-10 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {blockStatus.blocked && (
          <div
            role="alert"
            className="mb-5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                {blockStatus.reason === 'lockout'
                  ? 'Locked for 24 hours after 5 failed attempts.'
                  : 'Cooldown delay active.'}
              </p>
              <p className="text-amber-300/80 mt-0.5 tabular-nums">
                Wait {formatRemainingDuration(blockStatus.remainingMs)}
              </p>
            </div>
          </div>
        )}

        {error && !blockStatus.blocked && (
          <div
            role="alert"
            className="mb-5 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 text-center"
          >
            {error}
          </div>
        )}

        {step === 'sequence' ? (
          <div className="flex flex-col items-center">
            <p className="text-xs text-slate-400 text-center mb-4">
              Enter your predefined authentication sequence (4 or more nodes).
            </p>
            <PatternGrid
              selected={sequence}
              onChange={setSequence}
              disabled={blockStatus.blocked}
              accent="blue"
              showIndices={false}
            />
            <button
              type="button"
              disabled={!isValidSequence(sequence) || blockStatus.blocked}
              onClick={handleAdvanceToPin}
              className="mt-5 w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
            >
              Continue to PIN
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <p className="text-xs text-slate-400 text-center mb-5">
              Enter your secondary vault PIN to complete verification.
            </p>
            <PinPad
              value={hiddenPin}
              onChange={setHiddenPin}
              onSubmit={handleSubmit}
              disabled={blockStatus.blocked || verifying}
              label="Hidden Vault PIN"
              submitLabel="Verify"
              accent="blue"
            />
            <button
              type="button"
              onClick={() => {
                setStep('sequence');
                setHiddenPin('');
              }}
              className="mt-4 text-xs text-slate-400 hover:text-white transition-colors"
            >
              Re-enter Sequence
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
