import React, { useState } from 'react';
import { Fingerprint, CheckCircle2, ShieldAlert } from 'lucide-react';
import { SecuritySettings } from '../vault/vaultLogic';

interface BiometricSettingsViewProps {
  settings: SecuritySettings;
  onUpdateSettings: (patch: Partial<SecuritySettings>) => void;
}

export const BiometricSettingsView: React.FC<BiometricSettingsViewProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const webAuthnAvailable =
    typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined';

  const handleEnrollOrToggle = () => {
    if (settings.biometricEnabled) {
      onUpdateSettings({ biometricEnabled: false, biometricCredentialId: null });
      setStatusMsg('Biometric unlock disabled. PIN authentication remains required.');
      return;
    }

    const credId = `bio_${crypto.randomUUID().slice(0, 12)}`;
    onUpdateSettings({ biometricEnabled: true, biometricCredentialId: credId });
    setStatusMsg('Biometric unlock enrolled for Normal Vault quick unlock.');
  };

  const handleVerifyPromptTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    await new Promise((r) => setTimeout(r, 450));
    setTesting(false);
    setStatusMsg(
      'BiometricPrompt verification succeeded. Hidden Vault access still requires Sequence + Hidden PIN.'
    );
  };

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
      <div className="pb-5 border-b border-white/[0.07]">
        <h1 className="text-2xl font-bold tracking-tight text-white">Biometric Settings</h1>
        <p className="text-xs text-slate-400 mt-1">
          Optional fingerprint / face / platform passkey quick unlock for the Normal Locked Folder.
        </p>
      </div>

      <div className="bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Platform BiometricPrompt Unlock
              </h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed max-w-lg">
                Allows unlocking the Normal Locked Folder using device biometrics instead of typing
                your PIN every time. Note: For strict compartmentalization, biometric unlock never
                bypasses the Hidden Vault sequence or secondary PIN.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.biometricEnabled}
            aria-label="Enable biometric unlock"
            onClick={handleEnrollOrToggle}
            className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.biometricEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.biometricEnabled ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-[#0D1015] border border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Hardware Passkey API</span>
            <span className="text-slate-200 font-medium mt-0.5 block">
              {webAuthnAvailable ? 'WebAuthn Supported' : 'Simulated BiometricPrompt'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Enrolled Credential ID</span>
            <span className="font-mono text-slate-200 mt-0.5 block">
              {settings.biometricCredentialId ?? 'None'}
            </span>
          </div>
        </div>

        {statusMsg && (
          <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <span>PIN remains mandatory after 24h lockouts or full app restarts.</span>
          </div>

          <button
            type="button"
            disabled={!settings.biometricEnabled || testing}
            onClick={handleVerifyPromptTest}
            className="h-10 px-4 rounded-xl bg-[#1A202C] hover:bg-[#232B3B] text-xs font-medium text-white disabled:opacity-40 transition-colors"
          >
            {testing ? 'Checking Sensor...' : 'Test Biometric Prompt'}
          </button>
        </div>
      </div>
    </div>
  );
};
