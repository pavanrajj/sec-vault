import {
  bytesToHex,
  decryptBytes,
  encryptBytes,
  secureZero,
  sha256Hex,
} from '../crypto/vaultCrypto';
import {
  EncryptedMediaRecord,
  listAlbums,
  listEncryptedMedia,
  saveAlbum,
  saveEncryptedMedia,
} from '../storage/vaultDb';
import { AlbumRecord, VaultScope } from './vaultLogic';

export const NORMAL_SEED_ASSETS = [
  {
    url: '/src/assets/images/vault_alpine_pass_1796896123979.jpg',
    name: 'Alpine_Pass_Dawn.jpg',
    albumKey: 'field',
    isFavorite: true,
    daysAgo: 1,
  },
  {
    url: '/src/assets/images/vault_architecture_courtyard_1796896124380.jpg',
    name: 'Brutalist_Courtyard.jpg',
    albumKey: 'arch',
    isFavorite: false,
    daysAgo: 3,
  },
  {
    url: '/src/assets/images/vault_studio_notebook_1796896124913.jpg',
    name: 'Studio_Sketchbook.jpg',
    albumKey: 'field',
    isFavorite: true,
    daysAgo: 5,
  },
  {
    url: '/src/assets/images/vault_coastal_dusk_1796896124902.jpg',
    name: 'Coastal_Cliff_Twilight.jpg',
    albumKey: 'field',
    isFavorite: false,
    daysAgo: 10,
  },
];

export const HIDDEN_SEED_ASSETS = [
  {
    url: '/src/assets/images/vault_blueprint_archive_1796896125292.jpg',
    name: 'Archival_Case_4812B.jpg',
    albumKey: 'conf',
    isFavorite: true,
    daysAgo: 2,
  },
  {
    url: '/src/assets/images/vault_night_train_1796896126731.jpg',
    name: 'Night_Train_Wien.jpg',
    albumKey: 'conf',
    isFavorite: false,
    daysAgo: 4,
  },
];

function createThumbnailAndDimensions(
  blob: Blob,
  mimeType: string
): Promise<{ thumbBytes: Uint8Array; width: number; height: number }> {
  return new Promise((resolve) => {
    if (!mimeType.startsWith('image/')) {
      resolve({
        thumbBytes: new Uint8Array(0),
        width: 1920,
        height: 1080,
      });
      return;
    }

    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 1200;
      const height = img.naturalHeight || 900;
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const tw = Math.max(1, Math.round(width * scale));
      const th = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve({ thumbBytes: new Uint8Array(0), width, height });
        return;
      }
      ctx.drawImage(img, 0, 0, tw, th);
      canvas.toBlob(
        async (thumbBlob) => {
          URL.revokeObjectURL(url);
          if (!thumbBlob) {
            resolve({ thumbBytes: new Uint8Array(0), width, height });
            return;
          }
          const buf = await thumbBlob.arrayBuffer();
          resolve({ thumbBytes: new Uint8Array(buf), width, height });
        },
        'image/jpeg',
        0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ thumbBytes: new Uint8Array(0), width: 1200, height: 900 });
    };
    img.src = url;
  });
}

export async function importAndEncryptBlob(params: {
  blob: Blob;
  name: string;
  mimeType: string;
  scope: VaultScope;
  key: CryptoKey;
  albumId: string | null;
  isFavorite?: boolean;
  createdAt?: number;
  signal?: AbortSignal;
}): Promise<EncryptedMediaRecord> {
  if (params.signal?.aborted) {
    throw new DOMException('Import cancelled', 'AbortError');
  }

  const rawBuffer = await params.blob.arrayBuffer();
  if (params.signal?.aborted) {
    throw new DOMException('Import cancelled', 'AbortError');
  }

  const plaintext = new Uint8Array(rawBuffer);
  let thumbPlaintext: Uint8Array = new Uint8Array(0);

  try {
    const sha256 = await sha256Hex(plaintext);
    const { thumbBytes, width, height } = await createThumbnailAndDimensions(
      params.blob,
      params.mimeType
    );
    thumbPlaintext = thumbBytes.byteLength > 0 ? thumbBytes : plaintext.slice();

    if (params.signal?.aborted) {
      throw new DOMException('Import cancelled', 'AbortError');
    }

    const encryptedFull = await encryptBytes(plaintext, params.key);
    const encryptedThumb = await encryptBytes(thumbPlaintext, params.key);

    const record: EncryptedMediaRecord = {
      id: `${params.scope}_${crypto.randomUUID()}`,
      scope: params.scope,
      name: params.name,
      mimeType: params.mimeType || 'image/jpeg',
      sizeBytes: plaintext.byteLength,
      width,
      height,
      sha256,
      nonceHex: bytesToHex(encryptedFull.nonce),
      albumId: params.albumId,
      isFavorite: params.isFavorite ?? false,
      isTrashed: false,
      trashedAt: null,
      createdAt: params.createdAt ?? Date.now(),
      nonce: encryptedFull.nonce,
      ciphertext: encryptedFull.ciphertext,
      thumbNonce: encryptedThumb.nonce,
      thumbCiphertext: encryptedThumb.ciphertext,
    };

    await saveEncryptedMedia(record);
    return record;
  } finally {
    secureZero(plaintext);
    if (thumbPlaintext.byteLength > 0) {
      secureZero(thumbPlaintext);
    }
  }
}

export async function decryptThumbnailToObjectUrl(
  record: EncryptedMediaRecord,
  key: CryptoKey
): Promise<string> {
  const decrypted = await decryptBytes(record.thumbCiphertext, record.thumbNonce, key);
  const copy = new Uint8Array(decrypted.byteLength);
  copy.set(decrypted);
  secureZero(decrypted);
  const blob = new Blob([copy.buffer], {
    type: record.mimeType.startsWith('image/') ? 'image/jpeg' : record.mimeType,
  });
  return URL.createObjectURL(blob);
}

export async function decryptFullMediaToObjectUrl(
  record: EncryptedMediaRecord,
  key: CryptoKey
): Promise<string> {
  const decrypted = await decryptBytes(record.ciphertext, record.nonce, key);
  const copy = new Uint8Array(decrypted.byteLength);
  copy.set(decrypted);
  secureZero(decrypted);
  const blob = new Blob([copy.buffer], { type: record.mimeType });
  return URL.createObjectURL(blob);
}

export async function exportDecryptedMediaFile(
  record: EncryptedMediaRecord,
  key: CryptoKey
): Promise<void> {
  const decrypted = await decryptBytes(record.ciphertext, record.nonce, key);
  const copy = new Uint8Array(decrypted.byteLength);
  copy.set(decrypted);
  secureZero(decrypted);
  const blob = new Blob([copy.buffer], { type: record.mimeType });

  const isCoarsePointer =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (isCoarsePointer && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], record.name, { type: record.mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: record.name });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = record.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function seedInitialVaultMedia(
  scope: VaultScope,
  key: CryptoKey
): Promise<void> {
  const existing = await listEncryptedMedia(scope);
  if (existing.length > 0) return;

  const existingAlbums = await listAlbums(scope);
  const albumIds: Record<string, string> = {};

  if (scope === 'normal') {
    if (existingAlbums.length === 0) {
      const fieldAlbum: AlbumRecord = {
        id: 'alb_normal_field',
        scope: 'normal',
        name: 'Field Notes',
        coverMediaId: null,
        createdAt: Date.now() - 86400_000 * 5,
      };
      const archAlbum: AlbumRecord = {
        id: 'alb_normal_arch',
        scope: 'normal',
        name: 'Architecture',
        coverMediaId: null,
        createdAt: Date.now() - 86400_000 * 3,
      };
      await saveAlbum(fieldAlbum);
      await saveAlbum(archAlbum);
      albumIds.field = fieldAlbum.id;
      albumIds.arch = archAlbum.id;
    }

    for (const seed of NORMAL_SEED_ASSETS) {
      try {
        const res = await fetch(seed.url);
        if (!res.ok) continue;
        const blob = await res.blob();
        await importAndEncryptBlob({
          blob,
          name: seed.name,
          mimeType: 'image/jpeg',
          scope: 'normal',
          key,
          albumId: albumIds[seed.albumKey] ?? null,
          isFavorite: seed.isFavorite,
          createdAt: Date.now() - seed.daysAgo * 86400_000,
        });
      } catch {
        // Ignore seed fetch failure in offline unit environments
      }
    }
  } else {
    if (existingAlbums.length === 0) {
      const confAlbum: AlbumRecord = {
        id: 'alb_hidden_conf',
        scope: 'hidden',
        name: 'Confidential',
        coverMediaId: null,
        createdAt: Date.now() - 86400_000 * 2,
      };
      await saveAlbum(confAlbum);
      albumIds.conf = confAlbum.id;
    }

    for (const seed of HIDDEN_SEED_ASSETS) {
      try {
        const res = await fetch(seed.url);
        if (!res.ok) continue;
        const blob = await res.blob();
        await importAndEncryptBlob({
          blob,
          name: seed.name,
          mimeType: 'image/jpeg',
          scope: 'hidden',
          key,
          albumId: albumIds[seed.albumKey] ?? null,
          isFavorite: seed.isFavorite,
          createdAt: Date.now() - seed.daysAgo * 86400_000,
        });
      } catch {
        // Ignore seed fetch failure
      }
    }
  }
}

export async function clearClipboardSafely(): Promise<void> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText('');
    }
  } catch {
    // Clipboard write requires focus/permission in some browsers; fail silently
  }
}
