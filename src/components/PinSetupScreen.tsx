import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { PinPad } from './PinPad';
import { isValidPin } from '../vault/vaultLogic';
import { constantTimeEqual } from '../crypto/vaultCrypto';

interface PinSetupScreenProps {
  onBack: () => void;
  onCompleteSetup: (pin: string) => Promise<void>;
}

export const PinSetupScreen: React.FC<PinSetupScreenProps> = ({
  onBack,
  onCompleteSetup,
}) => {
  const [step, setStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProvisioning, setIsProvisioning] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (step === 'create') {
      if (!isValidPin(firstPin)) {
        setError('PIN must be 4 to 6 numeric digits.');
        return;
      }
      setStep('confirm');
      return;
    }

    if (!constantTimeEqual(firstPin, confirmPin)) {
      setError('PINs did not match. Please re-enter confirmation.');
      setConfirmPin('');
      return;
    }

    setIsProvisioning(true);
    try {
      await onCompleteSetup(firstPin);
    } catch {
      setError('Failed to derive encryption key. Please try again.');
      setIsProvisioning(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-md bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => {
              if (step === 'confirm') {
                setStep('create');
                setConfirmPin('');
                setError(null);
              } else {
                onBack();
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors min-h-[40px] px-2 -ml-2"
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 'confirm' ? 'Change PIN' : 'Back'}
          </button>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Step {step === 'create' ? '1' : '2'} of 2
          </span>
        </div>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-semibold text-white">
            {step === 'create' ? 'Create Normal Vault PIN' : 'Confirm Normal Vault PIN'}
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-xs">
            {step === 'create'
              ? 'Choose a 4 to 6 digit PIN. Never stored in plaintext; used for PBKDF2 key derivation.'
              : 'Re-enter your 4 to 6 digit PIN to verify and initialize AES-256-GCM storage.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 text-center"
          >
            {error}
          </div>
        )}

        {isProvisioning ? (
          <div className="py-12 flex flex-col items-center text-center">
            <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mb-4" />
            <p className="text-sm font-medium text-white">
              Deriving key and encrypting initial vault...
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Generating unique 96-bit nonces per item
            </p>
          </div>
        ) : (
          <PinPad
            value={step === 'create' ? firstPin : confirmPin}
            onChange={step === 'create' ? setFirstPin : setConfirmPin}
            onSubmit={handleSubmit}
            label={step === 'create' ? 'Create 4 to 6 digit PIN' : 'Confirm PIN'}
            submitLabel={step === 'create' ? 'Continue' : 'Create Vault'}
          />
        )}
      </div>
    </main>
  );
};
