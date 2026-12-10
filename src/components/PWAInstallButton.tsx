import React, { useState } from 'react';
import { Download, Smartphone, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'secondary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'secondary',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-[#151921] hover:bg-[#1C222D] border border-white/[0.08] text-slate-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-4 h-4" />
        {isInstallable ? 'Install Android App' : 'Install on Phone'}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#12151B] border border-white/[0.1] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h2 id="pwa-guide-title" className="text-base font-semibold text-white">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install on Android Phone'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-9 h-9 rounded-lg hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>Open this app directly in Safari (outside embedded frames).</li>
                <li>
                  Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Open this app URL directly in <strong>Chrome on Android</strong> (not inside an
                  embedded preview frame).
                </li>
                <li>
                  Tap the Chrome <strong>⋮ menu</strong> in the top-right corner and select{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  Private Vault installs to your Android app drawer with its own launcher icon and
                  runs offline using local AES-256-GCM IndexedDB storage.
                </li>
              </ol>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#161A22] border border-amber-500/30 px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode · Encrypted local vault active</span>
    </div>
  );
};
