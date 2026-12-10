import { RateLimitState, createInitialRateLimitState } from '../security/rateLimiter';
import {
  AlbumRecord,
  DEFAULT_SECURITY_SETTINGS,
  MediaItemMeta,
  SecuritySettings,
  VaultScope,
} from '../vault/vaultLogic';

const DB_NAME = 'PrivateVaultDB';
const DB_VERSION = 1;

export interface VaultConfigRecord {
  scope: VaultScope;
  saltHex: string;
  verifierHex: string;
  sequenceSaltHex?: string;
  sequenceVerifierHex?: string;
  createdAt: number;
}

export interface EncryptedMediaRecord extends MediaItemMeta {
  nonce: Uint8Array;
  ciphertext: Uint8Array;
  thumbNonce: Uint8Array;
  thumbCiphertext: Uint8Array;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('vaultConfig')) {
        db.createObjectStore('vaultConfig', { keyPath: 'scope' });
      }
      if (!db.objectStoreNames.contains('media')) {
        const store = db.createObjectStore('media', { keyPath: 'id' });
        store.createIndex('scope', 'scope', { unique: false });
      }
      if (!db.objectStoreNames.contains('albums')) {
        const store = db.createObjectStore('albums', { keyPath: 'id' });
        store.createIndex('scope', 'scope', { unique: false });
      }
      if (!db.objectStoreNames.contains('rateLimits')) {
        db.createObjectStore('rateLimits', { keyPath: 'scope' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function getVaultConfig(scope: VaultScope): Promise<VaultConfigRecord | null> {
  const res = await withStore<VaultConfigRecord | undefined>('vaultConfig', 'readonly', (s) =>
    s.get(scope)
  );
  return res ?? null;
}

export async function saveVaultConfig(config: VaultConfigRecord): Promise<void> {
  await withStore('vaultConfig', 'readwrite', (s) => s.put(config));
}

export async function getRateLimitState(scope: VaultScope): Promise<RateLimitState> {
  const res = await withStore<RateLimitState | undefined>('rateLimits', 'readonly', (s) =>
    s.get(scope)
  );
  return res ?? createInitialRateLimitState(scope);
}

export async function saveRateLimitState(state: RateLimitState): Promise<void> {
  await withStore('rateLimits', 'readwrite', (s) => s.put(state));
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const res = await withStore<(SecuritySettings & { id: string }) | undefined>(
    'settings',
    'readonly',
    (s) => s.get('app')
  );
  if (!res) return { ...DEFAULT_SECURITY_SETTINGS };
  const { id: _ignored, ...settings } = res;
  return { ...DEFAULT_SECURITY_SETTINGS, ...settings };
}

export async function saveSecuritySettings(settings: SecuritySettings): Promise<void> {
  await withStore('settings', 'readwrite', (s) => s.put({ id: 'app', ...settings }));
}

export async function saveBiometricKey(key: CryptoKey): Promise<void> {
  await withStore('settings', 'readwrite', (s) => s.put({ id: 'biometric_key', key }));
}

export async function getBiometricKey(): Promise<CryptoKey | null> {
  const res = await withStore<{ id: string; key?: CryptoKey } | undefined>(
    'settings',
    'readonly',
    (s) => s.get('biometric_key')
  );
  return res?.key ?? null;
}

export async function clearBiometricKey(): Promise<void> {
  await withStore('settings', 'readwrite', (s) => s.delete('biometric_key'));
}

export async function listEncryptedMedia(scope: VaultScope): Promise<EncryptedMediaRecord[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('media', 'readonly');
    const index = tx.objectStore('media').index('scope');
    const req = index.getAll(scope);
    req.onsuccess = () => resolve((req.result as EncryptedMediaRecord[]) ?? []);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveEncryptedMedia(record: EncryptedMediaRecord): Promise<void> {
  await withStore('media', 'readwrite', (s) => s.put(record));
}

export async function getEncryptedMediaById(id: string): Promise<EncryptedMediaRecord | null> {
  const res = await withStore<EncryptedMediaRecord | undefined>('media', 'readonly', (s) =>
    s.get(id)
  );
  return res ?? null;
}

export async function overwriteAndDeleteMedia(id: string): Promise<void> {
  const existing = await getEncryptedMediaById(id);
  if (existing) {
    // Overwrite encrypted buffers with zeros before deleting record
    existing.ciphertext.fill(0);
    existing.thumbCiphertext.fill(0);
    existing.nonce.fill(0);
    existing.thumbNonce.fill(0);
    await withStore('media', 'readwrite', (s) => s.put(existing));
  }
  await withStore('media', 'readwrite', (s) => s.delete(id));
}

export async function listAlbums(scope: VaultScope): Promise<AlbumRecord[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('albums', 'readonly');
    const index = tx.objectStore('albums').index('scope');
    const req = index.getAll(scope);
    req.onsuccess = () => resolve((req.result as AlbumRecord[]) ?? []);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveAlbum(album: AlbumRecord): Promise<void> {
  await withStore('albums', 'readwrite', (s) => s.put(album));
}

export async function deleteAlbum(id: string): Promise<void> {
  await withStore('albums', 'readwrite', (s) => s.delete(id));
}

export async function wipeAllVaultData(): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      ['vaultConfig', 'media', 'albums', 'rateLimits', 'settings'],
      'readwrite'
    );
    tx.objectStore('vaultConfig').clear();
    tx.objectStore('media').clear();
    tx.objectStore('albums').clear();
    tx.objectStore('rateLimits').clear();
    tx.objectStore('settings').clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}
