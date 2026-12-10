import React, { useState } from 'react';
import { AlertTriangle, KeyRound, ShieldOff, Trash2 } from 'lucide-react';

interface RecoverySettingsViewProps {
  isUnlocked: boolean;
  onWipeAndReset: () => Promise<void>;
  onBackToUnlock?: () => void;
}

export const RecoverySettingsView: React.FC<RecoverySettingsViewProps> = ({
  isUnlocked,
  onWipeAndReset,
  onBackToUnlock,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [wiping, setWiping] = useState(false);

  const canWipe = confirmText.trim().toUpperCase() === 'RESET VAULT';

  const handleWipe = async () => {
    if (!canWipe || wiping) return;
    setWiping(true);
    await onWipeAndReset();
    setWiping(false);
  };

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
      <div className="pb-5 border-b border-white/[0.07] flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Recovery &amp; Zero-Backdoor Policy
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Cryptographic recovery constraints, threat boundaries, and full vault reset.
          </p>
        </div>
        {!isUnlocked && onBackToUnlock && (
          <button
            type="button"
            onClick={onBackToUnlock}
            className="h-10 px-4 rounded-xl bg-[#161A22] hover:bg-[#1E2430] text-xs font-medium text-slate-200 border border-white/[0.08]"
          >
            Back to PIN Entry
          </button>
        )}
      </div>

      <section className="bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <KeyRound className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Why No Universal Master PIN Exists
            </h2>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Every file inside Private Vault is encrypted with a 256-bit AES-GCM key derived via
              PBKDF2-SHA256 from your PIN and vault-specific cryptographic salt. Plaintext PINs
              are never stored anywhere on disk. Any backdoor or universal recovery code would
              defeat authenticated encryption.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 pt-4 border-t border-white/[0.06]">
          <ShieldOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Documented Threat Model Limitations
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-400 list-disc pl-4">
              <li>Software encryption cannot protect against a compromised or rooted OS kernel.</li>
              <li>Physical access while the device and vault are unlocked compromises active keys.</li>
              <li>External cameras photographing the screen cannot be blocked by software flags.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-[#141013] border border-red-500/25 rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-red-200">
              Factory Reset &amp; Cryptographic Wipe
            </h2>
            <p className="text-xs text-red-200/75 mt-1 leading-relaxed">
              If you forgot your PIN or hit the 24-hour lockout limit, resetting the app destroys
              all encrypted media, albums, salts, and rate-limit records permanently. This action
              is irreversible.
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "RESET VAULT" to confirm'
            aria-label="Confirm vault reset phrase"
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#0B0D10] border border-red-500/30 text-xs text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          />
          <button
            type="button"
            disabled={!canWipe || wiping}
            onClick={handleWipe}
            className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            {wiping ? 'Wiping Vault...' : 'Wipe All Data'}
          </button>
        </div>
      </section>
    </div>
  );
};
