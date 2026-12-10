import React, { useState } from 'react';
import { ArrowLeft, Shield, CheckCircle2 } from 'lucide-react';
import { PatternGrid } from './PatternGrid';
import { PinPad } from './PinPad';
import { isValidPin, isValidSequence } from '../vault/vaultLogic';
import { constantTimeEqual } from '../crypto/vaultCrypto';

interface SequenceConfigViewProps {
  hasHiddenVaultConfigured: boolean;
  onBack: () => void;
  onSaveHiddenConfig: (sequence: number[], hiddenPin: string) => Promise<void>;
}

export const SequenceConfigView: React.FC<SequenceConfigViewProps> = ({
  hasHiddenVaultConfigured,
  onBack,
  onSaveHiddenConfig,
}) => {
  const [step, setStep] = useState<'sequence' | 'pin' | 'confirmPin'>('sequence');
  const [sequence, setSequence] = useState<number[]>([]);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleNextFromSequence = () => {
    setError(null);
    if (!isValidSequence(sequence)) {
      setError('Select between 4 and 9 unique nodes for your sequence.');
      return;
    }
    setStep('pin');
  };

  const handlePinStep = async () => {
    setError(null);
    if (step === 'pin') {
      if (!isValidPin(pin)) {
        setError('Secondary PIN must be 4 to 6 numeric digits.');
        return;
      }
      setStep('confirmPin');
      return;
    }

    if (!constantTimeEqual(pin, confirmPin)) {
      setError('PINs did not match. Please try again.');
      setConfirmPin('');
      return;
    }

    setSaving(true);
    try {
      await onSaveHiddenConfig(sequence, pin);
      setSavedBanner(true);
    } catch {
      setError('Unable to configure isolated encryption keys.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white mb-6 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Security Settings
      </button>

      <div className="bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div>
            <h1 className="text-xl font-bold text-white">
              Authentication Sequence &amp; Isolated Vault
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl leading-relaxed">
              Configure a secret 3×3 node sequence and an independent 4–6 digit PIN. Both factors
              are verified together after selecting photos in the normal gallery, and derive a
              completely separate AES-256-GCM key with an isolated PBKDF2 salt.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <Shield className="w-5 h-5" />
          </div>
        </div>

        {savedBanner ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div>
              <h2 className="text-lg font-semibold text-white">
                Isolated Vault Credentials Saved
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                To open the isolated vault, select one or more photos in the normal gallery, click
                Sequence, and verify both your pattern and secondary PIN.
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="pt-6">
            <div className="flex items-center justify-between mb-6 text-xs text-slate-400">
              <span>
                Status:{' '}
                <strong className="text-slate-200 font-medium">
                  {hasHiddenVaultConfigured ? 'Configured (Updating)' : 'Not configured yet'}
                </strong>
              </span>
              <span className="font-mono tabular-nums">
                Step {step === 'sequence' ? '1' : step === 'pin' ? '2' : '3'} of 3
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 text-center"
              >
                {error}
              </div>
            )}

            {step === 'sequence' && (
              <div className="flex flex-col items-center">
                <p className="text-sm font-medium text-slate-200 mb-4">
                  1. Draw or tap your authentication sequence (4–9 nodes)
                </p>
                <PatternGrid
                  selected={sequence}
                  onChange={setSequence}
                  accent="amber"
                  showIndices={true}
                />
                <button
                  type="button"
                  disabled={!isValidSequence(sequence)}
                  onClick={handleNextFromSequence}
                  className="mt-6 h-11 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-medium disabled:opacity-40 transition-colors"
                >
                  Continue to Secondary PIN
                </button>
              </div>
            )}

            {step !== 'sequence' && (
              <div className="flex flex-col items-center">
                <p className="text-sm font-medium text-slate-200 mb-5">
                  {step === 'pin'
                    ? '2. Set independent Hidden Vault PIN (4–6 digits)'
                    : '3. Confirm Hidden Vault PIN'}
                </p>
                {saving ? (
                  <div className="py-10 text-center">
                    <div className="w-8 h-8 rounded-full border-2 border-amber-500 border-t-transparent animate-spin mx-auto mb-3" />
                    <p className="text-xs text-slate-300">
                      Deriving isolated key and encrypting hidden seed items...
                    </p>
                  </div>
                ) : (
                  <>
                    <PinPad
                      value={step === 'pin' ? pin : confirmPin}
                      onChange={step === 'pin' ? setPin : setConfirmPin}
                      onSubmit={handlePinStep}
                      accent="amber"
                      label={step === 'pin' ? 'Hidden Vault PIN' : 'Confirm Hidden Vault PIN'}
                      submitLabel={step === 'pin' ? 'Continue' : 'Save Configuration'}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setStep('sequence');
                        setPin('');
                        setConfirmPin('');
                        setError(null);
                      }}
                      className="mt-4 text-xs text-slate-400 hover:text-white"
                    >
                      Change Sequence
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
