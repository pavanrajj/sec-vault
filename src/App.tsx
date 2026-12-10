import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  bytesToHex,
  constantTimeEqual,
  derivePinVerifier,
  deriveVaultKey,
  generateSalt,
  hexToBytes,
} from './crypto/vaultCrypto';
import {
  RateLimitState,
  createInitialRateLimitState,
  getAuthBlockStatus,
  recordAuthFailure,
  recordAuthSuccess,
} from './security/rateLimiter';
import {
  EncryptedMediaRecord,
  VaultConfigRecord,
  clearBiometricKey,
  getBiometricKey,
  getEncryptedMediaById,
  getRateLimitState,
  getSecuritySettings,
  getVaultConfig,
  listAlbums,
  listEncryptedMedia,
  overwriteAndDeleteMedia,
  saveAlbum,
  saveBiometricKey,
  saveEncryptedMedia,
  saveRateLimitState,
  saveSecuritySettings,
  saveVaultConfig,
  wipeAllVaultData,
} from './storage/vaultDb';
import { clearClipboardSafely, seedInitialVaultMedia } from './vault/mediaEngine';
import {
  AlbumRecord,
  DEFAULT_SECURITY_SETTINGS,
  SecuritySettings,
  VaultScope,
  isValidPin,
  isValidSequence,
  sequenceToCanonicalString,
} from './vault/vaultLogic';
import { WelcomeScreen } from './components/WelcomeScreen';
import { PinSetupScreen } from './components/PinSetupScreen';
import { PinEntryScreen } from './components/PinEntryScreen';
import { VaultGallery } from './components/VaultGallery';
import { ImportModal } from './components/ImportModal';
import { HiddenAuthModal } from './components/HiddenAuthModal';
import { SequenceConfigView } from './components/SequenceConfigView';
import { SecuritySettingsView } from './components/SecuritySettingsView';
import { BiometricSettingsView } from './components/BiometricSettingsView';
import { RecoverySettingsView } from './components/RecoverySettingsView';
import { OfflineIndicator } from './components/PWAInstallButton';

type AppRoute =
  | 'loading'
  | 'welcome'
  | 'pin_setup'
  | 'pin_entry'
  | 'recovery_locked'
  | 'normal_gallery'
  | 'hidden_gallery'
  | 'sequence_config'
  | 'security_settings'
  | 'biometric_settings'
  | 'recovery_settings';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('loading');
  const [normalConfig, setNormalConfig] = useState<VaultConfigRecord | null>(null);
  const [hiddenConfig, setHiddenConfig] = useState<VaultConfigRecord | null>(null);
  const [settings, setSettings] = useState<SecuritySettings>(DEFAULT_SECURITY_SETTINGS);
  const [normalRateLimit, setNormalRateLimit] = useState<RateLimitState>(
    createInitialRateLimitState('normal')
  );
  const [hiddenRateLimit, setHiddenRateLimit] = useState<RateLimitState>(
    createInitialRateLimitState('hidden')
  );

  // Active keys live strictly in React memory; cleared immediately on lock or timeout
  const [normalKey, setNormalKey] = useState<CryptoKey | null>(null);
  const [hiddenKey, setHiddenKey] = useState<CryptoKey | null>(null);

  const [normalMedia, setNormalMedia] = useState<EncryptedMediaRecord[]>([]);
  const [normalAlbums, setNormalAlbums] = useState<AlbumRecord[]>([]);
  const [hiddenMedia, setHiddenMedia] = useState<EncryptedMediaRecord[]>([]);
  const [hiddenAlbums, setHiddenAlbums] = useState<AlbumRecord[]>([]);

  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [hiddenAuthOpen, setHiddenAuthOpen] = useState(false);
  const [hiddenTriggerSelection, setHiddenTriggerSelection] = useState<string[]>([]);

  const lastActivityRef = useRef<number>(Date.now());
  const [remainingIdleSeconds, setRemainingIdleSeconds] = useState<number | null>(null);

  const lockVault = useCallback(async () => {
    setNormalKey(null);
    setHiddenKey(null);
    setNormalMedia([]);
    setHiddenMedia([]);
    setImportOpen(false);
    setHiddenAuthOpen(false);
    if (settings.clipboardProtectionEnabled) {
      await clearClipboardSafely();
    }
    setRoute((prev) =>
      prev === 'welcome' || prev === 'pin_setup' ? prev : 'pin_entry'
    );
  }, [settings.clipboardProtectionEnabled]);

  const loadScopeContents = useCallback(async (scope: VaultScope) => {
    const [items, albs] = await Promise.all([
      listEncryptedMedia(scope),
      listAlbums(scope),
    ]);
    if (scope === 'normal') {
      setNormalMedia(items);
      setNormalAlbums(albs);
    } else {
      setHiddenMedia(items);
      setHiddenAlbums(albs);
    }
  }, []);

  const setupDemoVault = useCallback(async () => {
    setIsSeedingDemo(true);
    try {
      const normalSalt = generateSalt();
      const normalPin = '2580';
      const [nVerifier, nKey] = await Promise.all([
        derivePinVerifier(normalPin, normalSalt, 'normal'),
        deriveVaultKey(normalPin, normalSalt),
      ]);
      const nConfig: VaultConfigRecord = {
        scope: 'normal',
        saltHex: bytesToHex(normalSalt),
        verifierHex: nVerifier,
        createdAt: Date.now(),
      };
      await saveVaultConfig(nConfig);
      await seedInitialVaultMedia('normal', nKey);

      // Seed default hidden vault too for instant exploration if ?autostart=1
      const hiddenSalt = generateSalt();
      const seqSalt = generateSalt();
      const hiddenPin = '7391';
      const defaultSeq = [0, 1, 4, 8];
      const [hVerifier, hKey, seqVerifier] = await Promise.all([
        derivePinVerifier(hiddenPin, hiddenSalt, 'hidden'),
        deriveVaultKey(hiddenPin, hiddenSalt),
        derivePinVerifier(sequenceToCanonicalString(defaultSeq), seqSalt, 'sequence'),
      ]);
      const hConfig: VaultConfigRecord = {
        scope: 'hidden',
        saltHex: bytesToHex(hiddenSalt),
        verifierHex: hVerifier,
        sequenceSaltHex: bytesToHex(seqSalt),
        sequenceVerifierHex: seqVerifier,
        createdAt: Date.now(),
      };
      await saveVaultConfig(hConfig);
      await seedInitialVaultMedia('hidden', hKey);

      setNormalConfig(nConfig);
      setHiddenConfig(hConfig);
      setNormalKey(nKey);
      await loadScopeContents('normal');
      lastActivityRef.current = Date.now();
      setRoute('normal_gallery');
    } finally {
      setIsSeedingDemo(false);
    }
  }, [loadScopeContents]);

  useEffect(() => {
    const init = async () => {
      const [nConf, hConf, savedSettings, nLimit, hLimit] = await Promise.all([
        getVaultConfig('normal'),
        getVaultConfig('hidden'),
        getSecuritySettings(),
        getRateLimitState('normal'),
        getRateLimitState('hidden'),
      ]);
      setNormalConfig(nConf);
      setHiddenConfig(hConf);
      setSettings(savedSettings);
      setNormalRateLimit(nLimit);
      setHiddenRateLimit(hLimit);

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        if (!nConf) {
          await setupDemoVault();
          return;
        }
      }

      setRoute(nConf ? 'pin_entry' : 'welcome');
    };
    init();
  }, [setupDemoVault]);

  // Activity tracking & auto-lock timers
  useEffect(() => {
    const isUnlocked = route !== 'welcome' && route !== 'pin_setup' && route !== 'pin_entry' && route !== 'recovery_locked' && route !== 'loading';
    if (!isUnlocked) {
      setRemainingIdleSeconds(null);
      return;
    }

    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const intervalId = window.setInterval(() => {
      if (settings.inactivityTimeoutMinutes <= 0) {
        setRemainingIdleSeconds(null);
        return;
      }
      const timeoutMs = settings.inactivityTimeoutMinutes * 60_000;
      const elapsed = Date.now() - lastActivityRef.current;
      const remSec = Math.max(0, Math.ceil((timeoutMs - elapsed) / 1000));
      setRemainingIdleSeconds(remSec);
      if (elapsed >= timeoutMs) {
        lockVault();
      }
    }, 1000);

    const handleVisibility = () => {
      if (document.hidden && settings.autoLockOnBlur) {
        lockVault();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [route, settings.inactivityTimeoutMinutes, settings.autoLockOnBlur, lockVault]);

  const handleCompletePinSetup = async (pin: string) => {
    const salt = generateSalt();
    const [verifier, key] = await Promise.all([
      derivePinVerifier(pin, salt, 'normal'),
      deriveVaultKey(pin, salt),
    ]);
    const config: VaultConfigRecord = {
      scope: 'normal',
      saltHex: bytesToHex(salt),
      verifierHex: verifier,
      createdAt: Date.now(),
    };
    await saveVaultConfig(config);
    await seedInitialVaultMedia('normal', key);
    setNormalConfig(config);
    setNormalKey(key);
    await loadScopeContents('normal');
    lastActivityRef.current = Date.now();
    setRoute('normal_gallery');
  };

  const handleAttemptNormalPin = async (
    pin: string
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!normalConfig) return { ok: false, message: 'Vault not initialized' };
    const now = Date.now();
    const block = getAuthBlockStatus(normalRateLimit, now);
    if (block.blocked) {
      return { ok: false, message: 'Rate limit active.' };
    }

    const salt = hexToBytes(normalConfig.saltHex);
    const candidateVerifier = await derivePinVerifier(pin, salt, 'normal');
    if (constantTimeEqual(candidateVerifier, normalConfig.verifierHex)) {
      const key = await deriveVaultKey(pin, salt);
      const reset = recordAuthSuccess('normal');
      await saveRateLimitState(reset);
      setNormalRateLimit(reset);
      setNormalKey(key);
      if (settings.biometricEnabled) {
        await saveBiometricKey(key);
      }
      await loadScopeContents('normal');
      lastActivityRef.current = Date.now();
      setRoute('normal_gallery');
      return { ok: true };
    }

    const nextRateLimit = recordAuthFailure(normalRateLimit, now);
    await saveRateLimitState(nextRateLimit);
    setNormalRateLimit(nextRateLimit);
    if (nextRateLimit.lockedOutUntil !== null) {
      await clearBiometricKey();
    }
    if (settings.clipboardProtectionEnabled) {
      await clearClipboardSafely();
    }
    return {
      ok: false,
      message: `Incorrect PIN (${nextRateLimit.failureCount} of 5 attempts).`,
    };
  };

  const handleBiometricUnlock = async (): Promise<{ ok: boolean; message?: string }> => {
    if (!normalConfig || !settings.biometricEnabled) {
      return { ok: false, message: 'Biometric unlock is not enabled.' };
    }
    const block = getAuthBlockStatus(normalRateLimit, Date.now());
    if (block.blocked) {
      return { ok: false, message: 'Rate limit active.' };
    }

    const bioKey = await getBiometricKey();
    if (!bioKey) {
      return {
        ok: false,
        message: 'Enter your PIN once to bind biometric quick unlock.',
      };
    }

    const reset = recordAuthSuccess('normal');
    await saveRateLimitState(reset);
    setNormalRateLimit(reset);
    setNormalKey(bioKey);
    await loadScopeContents('normal');
    lastActivityRef.current = Date.now();
    setRoute('normal_gallery');
    return { ok: true };
  };

  const handleSaveHiddenConfig = async (sequence: number[], hiddenPin: string) => {
    const salt = generateSalt();
    const seqSalt = generateSalt();
    const [verifier, key, seqVerifier] = await Promise.all([
      derivePinVerifier(hiddenPin, salt, 'hidden'),
      deriveVaultKey(hiddenPin, salt),
      derivePinVerifier(sequenceToCanonicalString(sequence), seqSalt, 'sequence'),
    ]);
    const config: VaultConfigRecord = {
      scope: 'hidden',
      saltHex: bytesToHex(salt),
      verifierHex: verifier,
      sequenceSaltHex: bytesToHex(seqSalt),
      sequenceVerifierHex: seqVerifier,
      createdAt: Date.now(),
    };
    await saveVaultConfig(config);
    await seedInitialVaultMedia('hidden', key);
    setHiddenConfig(config);
    setHiddenKey(key);
    await loadScopeContents('hidden');
  };

  const handleVerifyHiddenAccess = async (
    sequence: number[],
    hiddenPin: string
  ): Promise<{ ok: boolean }> => {
    const now = Date.now();
    const block = getAuthBlockStatus(hiddenRateLimit, now);
    if (block.blocked) return { ok: false };

    if (
      !hiddenConfig ||
      !hiddenConfig.sequenceSaltHex ||
      !hiddenConfig.sequenceVerifierHex ||
      !isValidSequence(sequence) ||
      !isValidPin(hiddenPin)
    ) {
      const next = recordAuthFailure(hiddenRateLimit, now);
      await saveRateLimitState(next);
      setHiddenRateLimit(next);
      if (settings.clipboardProtectionEnabled) await clearClipboardSafely();
      return { ok: false };
    }

    const seqSalt = hexToBytes(hiddenConfig.sequenceSaltHex);
    const pinSalt = hexToBytes(hiddenConfig.saltHex);

    const [seqCandidate, pinCandidate] = await Promise.all([
      derivePinVerifier(sequenceToCanonicalString(sequence), seqSalt, 'sequence'),
      derivePinVerifier(hiddenPin, pinSalt, 'hidden'),
    ]);

    const seqOk = constantTimeEqual(seqCandidate, hiddenConfig.sequenceVerifierHex);
    const pinOk = constantTimeEqual(pinCandidate, hiddenConfig.verifierHex);

    // Evaluate both together; never reveal partial correctness
    if (seqOk && pinOk) {
      const key = await deriveVaultKey(hiddenPin, pinSalt);
      const reset = recordAuthSuccess('hidden');
      await saveRateLimitState(reset);
      setHiddenRateLimit(reset);
      setHiddenKey(key);
      await loadScopeContents('hidden');
      setHiddenAuthOpen(false);
      setRoute('hidden_gallery');
      return { ok: true };
    }

    const next = recordAuthFailure(hiddenRateLimit, now);
    await saveRateLimitState(next);
    setHiddenRateLimit(next);
    if (settings.clipboardProtectionEnabled) await clearClipboardSafely();
    return { ok: false };
  };

  const handleUpdateSettings = async (patch: Partial<SecuritySettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveSecuritySettings(next);
    if (patch.biometricEnabled === true && normalKey) {
      await saveBiometricKey(normalKey);
    } else if (patch.biometricEnabled === false) {
      await clearBiometricKey();
    }
  };

  const handleWipeAndReset = async () => {
    await wipeAllVaultData();
    setNormalConfig(null);
    setHiddenConfig(null);
    setNormalKey(null);
    setHiddenKey(null);
    setNormalMedia([]);
    setNormalAlbums([]);
    setHiddenMedia([]);
    setHiddenAlbums([]);
    setSettings(DEFAULT_SECURITY_SETTINGS);
    setNormalRateLimit(createInitialRateLimitState('normal'));
    setHiddenRateLimit(createInitialRateLimitState('hidden'));
    setRoute('welcome');
  };

  const activeScope: VaultScope = route === 'hidden_gallery' ? 'hidden' : 'normal';
  const activeKey = activeScope === 'hidden' ? hiddenKey : normalKey;
  const activeMedia = activeScope === 'hidden' ? hiddenMedia : normalMedia;
  const activeAlbums = activeScope === 'hidden' ? hiddenAlbums : normalAlbums;

  const existingHashes = useMemo(
    () => new Set(activeMedia.filter((m) => !m.isTrashed).map((m) => m.sha256)),
    [activeMedia]
  );

  const handleCreateAlbum = async (name: string) => {
    const album: AlbumRecord = {
      id: `alb_${activeScope}_${crypto.randomUUID().slice(0, 8)}`,
      scope: activeScope,
      name,
      coverMediaId: null,
      createdAt: Date.now(),
    };
    await saveAlbum(album);
    await loadScopeContents(activeScope);
  };

  const handleToggleFavorite = async (id: string) => {
    const existing = await getEncryptedMediaById(id);
    if (!existing) return;
    await saveEncryptedMedia({ ...existing, isFavorite: !existing.isFavorite });
    await loadScopeContents(existing.scope);
  };

  const handleMoveToAlbum = async (ids: string[], albumId: string | null) => {
    for (const id of ids) {
      const existing = await getEncryptedMediaById(id);
      if (existing) {
        await saveEncryptedMedia({ ...existing, albumId });
      }
    }
    await loadScopeContents(activeScope);
  };

  const handleTrashOrRestore = async (ids: string[], trash: boolean) => {
    for (const id of ids) {
      const existing = await getEncryptedMediaById(id);
      if (existing) {
        await saveEncryptedMedia({
          ...existing,
          isTrashed: trash,
          trashedAt: trash ? Date.now() : null,
        });
      }
    }
    await loadScopeContents(activeScope);
  };

  const handlePermanentWipe = async (ids: string[]) => {
    for (const id of ids) {
      await overwriteAndDeleteMedia(id);
    }
    await loadScopeContents(activeScope);
  };

  if (route === 'loading') {
    return (
      <div className="min-h-screen bg-[#0B0D10] flex items-center justify-center">
        <div className="w-7 h-7 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (route === 'welcome') {
    return (
      <WelcomeScreen
        onStartSetup={() => setRoute('pin_setup')}
        onQuickDemoSetup={setupDemoVault}
        isSeedingDemo={isSeedingDemo}
      />
    );
  }

  if (route === 'pin_setup') {
    return (
      <PinSetupScreen
        onBack={() => setRoute('welcome')}
        onCompleteSetup={handleCompletePinSetup}
      />
    );
  }

  if (route === 'pin_entry') {
    return (
      <PinEntryScreen
        rateLimit={normalRateLimit}
        biometricEnabled={settings.biometricEnabled}
        decoyModeEnabled={settings.decoyModeEnabled}
        onAttemptPin={handleAttemptNormalPin}
        onBiometricUnlock={handleBiometricUnlock}
        onOpenRecovery={() => setRoute('recovery_locked')}
      />
    );
  }

  if (route === 'recovery_locked') {
    return (
      <main className="min-h-screen bg-[#0B0D10] text-slate-100">
        <RecoverySettingsView
          isUnlocked={false}
          onWipeAndReset={handleWipeAndReset}
          onBackToUnlock={() => setRoute('pin_entry')}
        />
      </main>
    );
  }

  // Authenticated Workspace Shell (Follows 3-Zone Top Bar Contract strictly)
  const navItems = [
    {
      id: 'gallery',
      label: 'Gallery',
      active: route === 'normal_gallery' || route === 'hidden_gallery',
      onClick: () =>
        setRoute(hiddenKey && route === 'hidden_gallery' ? 'hidden_gallery' : 'normal_gallery'),
    },
    {
      id: 'security_settings',
      label: 'Security',
      active: route === 'security_settings' || route === 'sequence_config',
      onClick: () => setRoute('security_settings'),
    },
    {
      id: 'biometric_settings',
      label: 'Biometrics',
      active: route === 'biometric_settings',
      onClick: () => setRoute('biometric_settings'),
    },
    {
      id: 'recovery_settings',
      label: 'Recovery',
      active: route === 'recovery_settings',
      onClick: () => setRoute('recovery_settings'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#0B0D10]/90 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() =>
              setRoute(hiddenKey && route === 'hidden_gallery' ? 'hidden_gallery' : 'normal_gallery')
            }
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Private Vault
          </button>

          {/* Zone 2: Concise single-line navigation links (Desktop) */}
          <nav
            aria-label="Vault navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={link.onClick}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  link.active
                    ? 'text-white border-blue-500'
                    : 'text-slate-400 hover:text-white border-transparent'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={lockVault}
            className="h-9 px-3.5 rounded-xl bg-[#161A22] hover:bg-[#1E2430] border border-white/[0.08] text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Vault
          </button>
        </div>
      </header>

      <main className="flex-1 pb-16 md:pb-0">
        {(route === 'normal_gallery' || route === 'hidden_gallery') && activeKey && (
          <VaultGallery
            key={activeScope}
            scope={activeScope}
            vaultKey={activeKey}
            media={activeMedia}
            albums={activeAlbums}
            privacyScreenEnabled={settings.privacyScreenEnabled}
            exportWarningEnabled={settings.exportWarningEnabled}
            onTogglePrivacyScreen={() =>
              handleUpdateSettings({ privacyScreenEnabled: !settings.privacyScreenEnabled })
            }
            onOpenImport={() => setImportOpen(true)}
            onCreateAlbum={handleCreateAlbum}
            onToggleFavorite={handleToggleFavorite}
            onMoveToAlbum={handleMoveToAlbum}
            onTrashOrRestore={handleTrashOrRestore}
            onPermanentWipe={handlePermanentWipe}
            onTriggerHiddenSequenceAuth={(ids) => {
              setHiddenTriggerSelection(ids);
              setHiddenAuthOpen(true);
            }}
            onExitHiddenVault={() => {
              setHiddenKey(null);
              setHiddenMedia([]);
              setRoute('normal_gallery');
            }}
          />
        )}

        {route === 'sequence_config' && (
          <SequenceConfigView
            hasHiddenVaultConfigured={hiddenConfig !== null}
            onBack={() => setRoute('security_settings')}
            onSaveHiddenConfig={handleSaveHiddenConfig}
          />
        )}

        {route === 'security_settings' && (
          <SecuritySettingsView
            settings={settings}
            normalRateLimit={normalRateLimit}
            hiddenRateLimit={hiddenRateLimit}
            hasHiddenVaultConfigured={hiddenConfig !== null}
            remainingIdleSeconds={remainingIdleSeconds}
            onUpdateSettings={handleUpdateSettings}
            onOpenSequenceConfig={() => setRoute('sequence_config')}
            onOpenBiometrics={() => setRoute('biometric_settings')}
          />
        )}

        {route === 'biometric_settings' && (
          <BiometricSettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {route === 'recovery_settings' && (
          <RecoverySettingsView
            isUnlocked={true}
            onWipeAndReset={handleWipeAndReset}
          />
        )}
      </main>

      {/* Mobile compact bottom tab navigation (<= 15% aggregate sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#0B0D10]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4"
      >
        {navItems.map((link) => (
          <button
            key={link.id}
            type="button"
            onClick={link.onClick}
            className={`flex items-center justify-center text-xs font-medium whitespace-nowrap transition-colors ${
              link.active ? 'text-blue-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            {link.label}
          </button>
        ))}
      </nav>

      {activeKey && (
        <ImportModal
          isOpen={importOpen}
          scope={activeScope}
          vaultKey={activeKey}
          albums={activeAlbums}
          existingHashes={existingHashes}
          onClose={() => setImportOpen(false)}
          onImported={() => loadScopeContents(activeScope)}
        />
      )}

      <HiddenAuthModal
        isOpen={hiddenAuthOpen}
        selectedPhotoCount={hiddenTriggerSelection.length}
        rateLimit={hiddenRateLimit}
        onClose={() => setHiddenAuthOpen(false)}
        onVerifyHiddenAccess={handleVerifyHiddenAccess}
      />

      <OfflineIndicator />
    </div>
  );
}
