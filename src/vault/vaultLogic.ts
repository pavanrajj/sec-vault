export type VaultScope = 'normal' | 'hidden';

export type SortOrder = 'newest' | 'oldest' | 'name' | 'largest';

export type SystemAlbumId = 'all' | 'favorites' | 'recent' | 'trash';

export interface MediaItemMeta {
  id: string;
  scope: VaultScope;
  name: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  sha256: string;
  nonceHex: string;
  albumId: string | null;
  isFavorite: boolean;
  isTrashed: boolean;
  trashedAt: number | null;
  createdAt: number;
}

export interface AlbumRecord {
  id: string;
  scope: VaultScope;
  name: string;
  coverMediaId: string | null;
  createdAt: number;
}

export interface SecuritySettings {
  inactivityTimeoutMinutes: number; // 0 means never, default 30
  autoLockOnBlur: boolean;
  privacyScreenEnabled: boolean;
  clipboardProtectionEnabled: boolean;
  exportWarningEnabled: boolean;
  decoyModeEnabled: boolean;
  biometricEnabled: boolean;
  biometricCredentialId: string | null;
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  inactivityTimeoutMinutes: 30,
  autoLockOnBlur: true,
  privacyScreenEnabled: false,
  clipboardProtectionEnabled: true,
  exportWarningEnabled: true,
  decoyModeEnabled: false,
  biometricEnabled: false,
  biometricCredentialId: null,
};

export interface VaultStats {
  activeCount: number;
  favoriteCount: number;
  trashedCount: number;
  duplicateCount: number;
  totalEncryptedBytes: number;
  duplicateIds: Set<string>;
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function isValidSequence(nodes: number[]): boolean {
  if (nodes.length < 4 || nodes.length > 9) return false;
  const unique = new Set(nodes);
  if (unique.size !== nodes.length) return false;
  return nodes.every((n) => Number.isInteger(n) && n >= 0 && n <= 8);
}

export function sequenceToCanonicalString(nodes: number[]): string {
  return nodes.join('-');
}

export function computeVaultStats(items: MediaItemMeta[]): VaultStats {
  const hashCounts = new Map<string, number>();
  let activeCount = 0;
  let favoriteCount = 0;
  let trashedCount = 0;
  let totalEncryptedBytes = 0;

  for (const item of items) {
    totalEncryptedBytes += item.sizeBytes;
    if (item.isTrashed) {
      trashedCount++;
    } else {
      activeCount++;
      if (item.isFavorite) favoriteCount++;
      hashCounts.set(item.sha256, (hashCounts.get(item.sha256) ?? 0) + 1);
    }
  }

  const duplicateIds = new Set<string>();
  for (const item of items) {
    if (!item.isTrashed && (hashCounts.get(item.sha256) ?? 0) > 1) {
      duplicateIds.add(item.id);
    }
  }

  return {
    activeCount,
    favoriteCount,
    trashedCount,
    duplicateCount: duplicateIds.size,
    totalEncryptedBytes,
    duplicateIds,
  };
}

export function filterAndSortMedia<T extends MediaItemMeta>(
  items: T[],
  options: {
    albumFilter: string; // SystemAlbumId or custom album id
    searchQuery: string;
    sortOrder: SortOrder;
    onlyDuplicates?: boolean;
    now?: number;
  }
): T[] {
  const now = options.now ?? Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const query = options.searchQuery.trim().toLowerCase();
  const stats = computeVaultStats(items);

  const filtered = items.filter((item) => {
    if (options.albumFilter === 'trash') {
      if (!item.isTrashed) return false;
    } else {
      if (item.isTrashed) return false;
      if (options.albumFilter === 'favorites' && !item.isFavorite) return false;
      if (options.albumFilter === 'recent' && now - item.createdAt > sevenDaysMs) return false;
      if (
        options.albumFilter !== 'all' &&
        options.albumFilter !== 'favorites' &&
        options.albumFilter !== 'recent' &&
        item.albumId !== options.albumFilter
      ) {
        return false;
      }
    }

    if (options.onlyDuplicates && !stats.duplicateIds.has(item.id)) {
      return false;
    }

    if (query.length > 0) {
      const matchesName = item.name.toLowerCase().includes(query);
      const matchesHash = item.sha256.toLowerCase().includes(query);
      const matchesMime = item.mimeType.toLowerCase().includes(query);
      if (!matchesName && !matchesHash && !matchesMime) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (options.sortOrder) {
      case 'newest':
        return b.createdAt - a.createdAt;
      case 'oldest':
        return a.createdAt - b.createdAt;
      case 'name':
        return a.name.localeCompare(b.name);
      case 'largest':
        return b.sizeBytes - a.sizeBytes;
    }
  });
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, exp);
  return `${value >= 10 || exp === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exp]}`;
}
