export const NONCE_BYTES = 12;
export const SALT_BYTES = 16;
export const PBKDF2_ITERATIONS = 10_000;

const subtle = (): SubtleCrypto => globalThis.crypto.subtle;

export function generateSalt(bytes = SALT_BYTES): Uint8Array {
  const salt = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(salt);
  return salt;
}

export function generateNonce(): Uint8Array {
  const nonce = new Uint8Array(NONCE_BYTES);
  globalThis.crypto.getRandomValues(nonce);
  return nonce;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error('Invalid hex string length');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqual(a: string | Uint8Array, b: string | Uint8Array): boolean {
  const encoder = new TextEncoder();
  const bufA = typeof a === 'string' ? encoder.encode(a) : a;
  const bufB = typeof b === 'string' ? encoder.encode(b) : b;

  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    const byteA = i < bufA.length ? bufA[i] : 0;
    const byteB = i < bufB.length ? bufB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0;
}

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy.buffer;
}

export async function deriveVaultKey(
  secret: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS,
  extractable = false
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await subtle().importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle().deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt']
  );
}

export async function derivePinVerifier(
  secret: string,
  salt: Uint8Array,
  scopeDomain: 'normal' | 'hidden' | 'sequence',
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const encoder = new TextEncoder();
  const domainSecret = `${scopeDomain}:${secret}`;
  const baseKey = await subtle().importKey(
    'raw',
    encoder.encode(domainSecret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await subtle().deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function encryptBytes(
  plaintext: Uint8Array,
  key: CryptoKey,
  explicitNonce?: Uint8Array
): Promise<{ ciphertext: Uint8Array; nonce: Uint8Array }> {
  const nonce = explicitNonce ?? generateNonce();
  if (nonce.byteLength !== NONCE_BYTES) {
    throw new Error(`AES-GCM nonce must be exactly ${NONCE_BYTES} bytes`);
  }

  const encrypted = await subtle().encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(nonce),
      tagLength: 128,
    },
    key,
    toArrayBuffer(plaintext)
  );

  return {
    ciphertext: new Uint8Array(encrypted),
    nonce,
  };
}

export async function decryptBytes(
  ciphertext: Uint8Array,
  nonce: Uint8Array,
  key: CryptoKey
): Promise<Uint8Array> {
  if (nonce.byteLength !== NONCE_BYTES) {
    throw new Error(`AES-GCM nonce must be exactly ${NONCE_BYTES} bytes`);
  }

  const decrypted = await subtle().decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(nonce),
      tagLength: 128,
    },
    key,
    toArrayBuffer(ciphertext)
  );

  return new Uint8Array(decrypted);
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = await subtle().digest('SHA-256', toArrayBuffer(data));
  return bytesToHex(new Uint8Array(digest));
}

export function secureZero(buffer: Uint8Array): void {
  const CHUNK = 65_536;
  const randomMask = new Uint8Array(Math.min(buffer.byteLength, CHUNK));
  for (let offset = 0; offset < buffer.byteLength; offset += CHUNK) {
    const len = Math.min(CHUNK, buffer.byteLength - offset);
    const slice = len === randomMask.byteLength ? randomMask : randomMask.subarray(0, len);
    globalThis.crypto.getRandomValues(slice);
    buffer.set(slice, offset);
  }
  buffer.fill(0);
}
