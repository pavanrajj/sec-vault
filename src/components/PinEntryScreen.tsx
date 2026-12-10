import React, { useEffect, useState } from 'react';
import { Lock, Fingerprint, AlertTriangle, Calculator } from 'lucide-react';
import { PinPad } from './PinPad';
import {
  RateLimitState,
  formatRemainingDuration,
  getAuthBlockStatus,
} from '../security/rateLimiter';

interface PinEntryScreenProps {
  rateLimit: RateLimitState;
  biometricEnabled: boolean;
  decoyModeEnabled: boolean;
  onAttemptPin: (pin: string) => Promise<{ ok: boolean; message?: string }>;
  onBiometricUnlock: () => Promise<{ ok: boolean; message?: string }>;
  onOpenRecovery: () => void;
}

export const PinEntryScreen: React.FC<PinEntryScreenProps> = ({
  rateLimit,
  biometricEnabled,
  decoyModeEnabled,
  onAttemptPin,
  onBiometricUnlock,
  onOpenRecovery,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [decoyRevealed, setDecoyRevealed] = useState(!decoyModeEnabled);
  const [calcDisplay, setCalcDisplay] = useState('0');

  useEffect(() => {
    setDecoyRevealed(!decoyModeEnabled);
  }, [decoyModeEnabled]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const blockStatus = getAuthBlockStatus(rateLimit, now);

  const handleSubmit = async () => {
    if (blockStatus.blocked || verifying) return;
    setVerifying(true);
    setError(null);
    const res = await onAttemptPin(pin);
    if (!res.ok) {
      setError(res.message ?? 'Incorrect PIN');
      setPin('');
    }
    setVerifying(false);
  };

  if (!decoyRevealed) {
    const pressCalc = (char: string) => {
      if (char === 'C') {
        setCalcDisplay('0');
        return;
      }
      if (char === '=') {
        try {
          if (/^[0-9+\-*/. ]+$/.test(calcDisplay)) {
            // Simple safe arithmetic evaluation for decoy calculator
            const result = Function(`"use strict"; return (${calcDisplay})`)();
            setCalcDisplay(String(Number.isFinite(result) ? result : '0'));
          }
        } catch {
          setCalcDisplay('Error');
        }
        return;
      }
      setCalcDisplay((prev) => (prev === '0' ? char : prev + char));
    };

    return (
      <main className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-xs bg-[#12151B] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-slate-300">
              <Calculator className="w-4 h-4" />
              <span className="text-sm font-medium">Calculator</span>
            </div>
            <button
              type="button"
              onClick={() => setDecoyRevealed(true)}
              className="text-xs text-slate-400 hover:text-white underline underline-offset-4 py-1"
            >
              Switch to Vault
            </button>
          </div>
          <div className="bg-[#0B0D10] border border-white/[0.06] rounded-xl px-4 py-4 text-right font-mono text-2xl text-white tabular-nums mb-4 truncate">
            {calcDisplay}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', 'C', '0', '=', '+'].map(
              (btn) => (
                <button
                  key={btn}
                  type="button"
                  onClick={() => pressCalc(btn)}
                  className="h-12 rounded-xl bg-[#191E28] hover:bg-[#232A38] text-sm font-mono text-slate-100 transition-colors"
                >
                  {btn}
                </button>
              )
            )}
          </div>
          <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
            Decoy interface active. Note: decoy covers do not replace OS-level security on unlocked
            or rooted devices.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-2xl bg-[#181D26] border border-white/[0.08] flex items-center justify-center text-blue-400 mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-white">Unlock Private Vault</h1>
          <p className="text-sm text-slate-400 mt-1">
            Enter your 4 to 6 digit PIN to decrypt local media.
          </p>
        </div>

        {blockStatus.blocked ? (
          <div
            role="alert"
            className="mb-5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                {blockStatus.reason === 'lockout'
                  ? 'Vault locked for 24 hours after 5 failed attempts.'
                  : 'Rate limit delay active.'}
              </p>
              <p className="text-amber-300/80 mt-0.5 tabular-nums">
                Retry available in {formatRemainingDuration(blockStatus.remainingMs)}
              </p>
            </div>
          </div>
        ) : (
          error && (
            <div
              role="alert"
              className="mb-5 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 text-center"
            >
              {error}
            </div>
          )
        )}

        <PinPad
          value={pin}
          onChange={setPin}
          onSubmit={handleSubmit}
          disabled={blockStatus.blocked || verifying}
          label="Enter Normal Vault PIN"
          submitLabel="Unlock"
        />

        <div className="mt-6 pt-5 border-t border-white/[0.06] flex items-center justify-between gap-4 text-xs">
          {biometricEnabled ? (
            <button
              type="button"
              disabled={blockStatus.blocked || verifying}
              onClick={async () => {
                setError(null);
                const res = await onBiometricUnlock();
                if (!res.ok && res.message) {
                  setError(res.message);
                }
              }}
              className="inline-flex items-center gap-1.5 text-blue-400 hover:text-blue-300 font-medium py-1.5 disabled:opacity-40"
            >
              <Fingerprint className="w-4 h-4" />
              Use Biometric Unlock
            </button>
          ) : (
            <span className="text-slate-500 tabular-nums">
              Attempts: {rateLimit.failureCount} / 5
            </span>
          )}

          <button
            type="button"
            onClick={onOpenRecovery}
            className="text-slate-400 hover:text-white transition-colors py-1.5"
          >
            Recovery &amp; Reset
          </button>
        </div>
      </div>
    </main>
  );
};
