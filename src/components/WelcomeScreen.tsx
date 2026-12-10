import React from 'react';
import { Shield, Lock, EyeOff, KeyRound, ArrowRight } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  onStartSetup: () => void;
  onQuickDemoSetup: () => void;
  isSeedingDemo: boolean;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onStartSetup,
  onQuickDemoSetup,
  isSeedingDemo,
}) => {
  return (
    <main className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col justify-between px-6 py-8 lg:px-14 lg:py-12">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between border-b border-white/[0.06] pb-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#161A22] border border-white/[0.08] flex items-center justify-center text-blue-400">
            <Shield className="w-5 h-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Private Vault
          </span>
        </div>
        <span className="text-xs text-slate-400 font-mono">
          AES-256-GCM · Local Storage Only
        </span>
      </div>

      <section className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch my-10">
        {/* Left column: Focal editorial intro & primary action */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-medium tracking-wide text-blue-400 mb-3">
            Dual-Environment Encrypted Storage
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance] mb-5">
            Two isolated photo vaults protected by real cryptography.
          </h1>
          <p className="text-base text-slate-300 leading-relaxed max-w-xl mb-8">
            Private Vault encrypts every photograph and thumbnail locally using AES-256-GCM with
            unique 12-byte nonces and PBKDF2-derived keys. The normal folder never reveals whether
            a hidden vault exists.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartSetup}
              disabled={isSeedingDemo}
              className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              Create Vault PIN
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onQuickDemoSetup}
              disabled={isSeedingDemo}
              className="inline-flex items-center justify-center h-12 px-5 rounded-xl bg-[#151921] hover:bg-[#1C222D] border border-white/[0.08] text-slate-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              {isSeedingDemo ? 'Encrypting Sample Vault...' : 'Open Demo Vault (PIN 2580)'}
            </button>

            <PWAInstallButton />
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Zero network calls, zero analytics, and zero cloud uploads. Everything stays inside
            this device&apos;s encrypted IndexedDB store.
          </p>
        </div>

        {/* Right column: Architectural security commitments & honest disclosures */}
        <div className="lg:col-span-5 bg-[#12151B] border border-white/[0.07] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-white mb-5">
              Security Architecture &amp; Honest Limits
            </h2>

            <div className="space-y-5">
              <div className="flex items-start gap-3.5">
                <Lock className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-medium text-slate-100">
                    Separate Vault Keys &amp; Salts
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Normal and hidden vaults derive completely independent 256-bit keys with
                    isolated PBKDF2 salts and constant-time verifier checks.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <EyeOff className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-medium text-slate-100">
                    Plausible Vault Isolation
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Accessing the hidden vault requires selecting media, entering a secret
                    sequence, and verifying a separate hidden PIN—never revealing partial matches.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <KeyRound className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-medium text-slate-100">
                    No Backdoor Recovery
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    No master PIN exists. Forgotten credentials cannot decrypt media. Compromised or
                    rooted host OS environments and external cameras remain outside software
                    threat boundaries.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>Lockout: 5 attempts → 24h</span>
            <span>Nonce: 96-bit random</span>
          </div>
        </div>
      </section>

      <footer className="max-w-6xl w-full mx-auto border-t border-white/[0.06] pt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <span>Private Vault · Client-Side Encrypted Media Environment</span>
        <span>All cryptography verified via Web Crypto API</span>
      </footer>
    </main>
  );
};
