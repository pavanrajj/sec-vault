import React from 'react';
import { ArrowRight, Shield, Lock, EyeOff, ClipboardX, AlertTriangle, Calculator, Smartphone } from 'lucide-react';
import { SecuritySettings } from '../vault/vaultLogic';
import { RateLimitState } from '../security/rateLimiter';
import { PWAInstallButton } from './PWAInstallButton';

interface SecuritySettingsViewProps {
  settings: SecuritySettings;
  normalRateLimit: RateLimitState;
  hiddenRateLimit: RateLimitState;
  hasHiddenVaultConfigured: boolean;
  remainingIdleSeconds: number | null;
  onUpdateSettings: (patch: Partial<SecuritySettings>) => void;
  onOpenSequenceConfig: () => void;
  onOpenBiometrics: () => void;
}

export const SecuritySettingsView: React.FC<SecuritySettingsViewProps> = ({
  settings,
  normalRateLimit,
  hiddenRateLimit,
  hasHiddenVaultConfigured,
  remainingIdleSeconds,
  onUpdateSettings,
  onOpenSequenceConfig,
  onOpenBiometrics,
}) => {
  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
      <div className="pb-5 border-b border-white/[0.07]">
        <h1 className="text-2xl font-bold tracking-tight text-white">Security &amp; Privacy Settings</h1>
        <p className="text-xs text-slate-400 mt-1">
          Configure session lock timers, rate-limiting visibility, privacy overlays, and
          secondary access controls.
        </p>
      </div>

      {/* Session & Auto-Lock Controls */}
      <section className="bg-[#12151B] border border-white/[0.08] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-base font-semibold text-white">Session &amp; Inactivity Lock</h2>
              <p className="text-xs text-slate-400">
                Automatically zero decryption keys from memory when idle or switching apps.
              </p>
            </div>
          </div>
          {remainingIdleSeconds !== null && (
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Auto-lock in {Math.floor(remainingIdleSeconds / 60)}m{' '}
              {String(remainingIdleSeconds % 60).padStart(2, '0')}s
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-[#0D1015] border border-white/[0.06]">
            <label
              htmlFor="inactivity-timeout"
              className="block text-xs font-medium text-slate-200 mb-2"
            >
              Inactivity Timeout
            </label>
            <select
              id="inactivity-timeout"
              value={settings.inactivityTimeoutMinutes}
              onChange={(e) =>
                onUpdateSettings({ inactivityTimeoutMinutes: Number(e.target.value) })
              }
              className="w-full h-10 px-3 rounded-lg bg-[#151921] border border-white/[0.1] text-xs text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <option value={1}>1 minute</option>
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes (Default)</option>
              <option value={0}>Disabled</option>
            </select>
          </div>

          <div className="p-4 rounded-xl bg-[#0D1015] border border-white/[0.06] flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-200">Lock on Tab / App Switch</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Re-authenticate when returning from background.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoLockOnBlur}
              aria-label="Toggle lock on tab switch"
              onClick={() => onUpdateSettings({ autoLockOnBlur: !settings.autoLockOnBlur })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.autoLockOnBlur ? 'bg-blue-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.autoLockOnBlur ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Privacy Protections */}
      <section className="bg-[#12151B] border border-white/[0.08] rounded-2xl divide-y divide-white/[0.06]">
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <EyeOff className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-white">Privacy Screen Mode</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Obscures gallery thumbnails from nearby observers while keeping vault controls
                interactive.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.privacyScreenEnabled}
            aria-label="Toggle privacy screen mode"
            onClick={() =>
              onUpdateSettings({ privacyScreenEnabled: !settings.privacyScreenEnabled })
            }
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.privacyScreenEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.privacyScreenEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ClipboardX className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-white">Clipboard Protection</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Automatically clears clipboard contents upon authentication failure or vault lock.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.clipboardProtectionEnabled}
            aria-label="Toggle clipboard protection"
            onClick={() =>
              onUpdateSettings({
                clipboardProtectionEnabled: !settings.clipboardProtectionEnabled,
              })
            }
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.clipboardProtectionEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.clipboardProtectionEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-white">Export Confirmation Warnings</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Require explicit confirmation before saving unencrypted media outside the vault.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.exportWarningEnabled}
            aria-label="Toggle export confirmation warnings"
            onClick={() =>
              onUpdateSettings({ exportWarningEnabled: !settings.exportWarningEnabled })
            }
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.exportWarningEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.exportWarningEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Calculator className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-medium text-white">Decoy Cover Interface</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Shows a basic calculator surface before PIN entry. Note: surface camouflage is not
                cryptographic security and does not protect against OS-level inspection.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.decoyModeEnabled}
            aria-label="Toggle decoy cover interface"
            onClick={() => onUpdateSettings({ decoyModeEnabled: !settings.decoyModeEnabled })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.decoyModeEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.decoyModeEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Secondary Vault & Biometric Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenSequenceConfig}
          className="text-left p-5 rounded-2xl bg-[#12151B] hover:bg-[#161B24] border border-white/[0.08] transition-colors flex items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Shield className="w-4 h-4 text-amber-400" />
              Authentication Sequence
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {hasHiddenVaultConfigured
                ? 'Configured · Update 3×3 sequence & secondary PIN'
                : 'Set up sequence + independent hidden vault PIN'}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenBiometrics}
          className="text-left p-5 rounded-2xl bg-[#12151B] hover:bg-[#161B24] border border-white/[0.08] transition-colors flex items-center justify-between gap-4"
        >
          <div>
            <div className="text-sm font-semibold text-white">Biometric Unlock</div>
            <p className="text-xs text-slate-400 mt-1">
              {settings.biometricEnabled
                ? 'Enabled for Normal Vault PIN Entry'
                : 'Configure Fingerprint / Passkey quick unlock'}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Installable Android / Mobile App Card */}
      <section className="p-5 rounded-2xl bg-[#12151B] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Smartphone className="w-5 h-5 text-blue-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-medium text-white">Install on Android / Mobile</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Download as a standalone offline app to your phone&apos;s home screen and app drawer.
            </p>
          </div>
        </div>
        <PWAInstallButton variant="primary" />
      </section>

      {/* Persistent Rate Limit Telemetry */}
      <section className="p-5 rounded-2xl bg-[#101319] border border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <span>
          Persistent Rate Limiter (1s → 2s → 4s → 8s → 30s, 24h lockout at 5 failures)
        </span>
        <span className="font-mono tabular-nums text-slate-300">
          Normal failures: {normalRateLimit.failureCount} · Secondary failures:{' '}
          {hiddenRateLimit.failureCount}
        </span>
      </section>
    </div>
  );
};
