import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NONCE_BYTES,
  bytesToHex,
  constantTimeEqual,
  decryptBytes,
  derivePinVerifier,
  deriveVaultKey,
  encryptBytes,
  generateNonce,
  generateSalt,
  secureZero,
  sha256Hex,
} from './vaultCrypto';

test('AES-256-GCM encryption round-trip restores exact plaintext', async () => {
  const salt = generateSalt();
  const key = await deriveVaultKey('2580', salt, 1000);
  const original = new TextEncoder().encode('confidential-vault-image-bytes-0123456789');

  const { ciphertext, nonce } = await encryptBytes(original, key);
  assert.equal(nonce.byteLength, NONCE_BYTES);
  assert.notEqual(bytesToHex(ciphertext), bytesToHex(original));

  const decrypted = await decryptBytes(ciphertext, nonce, key);
  assert.deepEqual(decrypted, original);
});

test('Same plaintext produces distinct ciphertexts via unique random 12-byte nonces', async () => {
  const salt = generateSalt();
  const key = await deriveVaultKey('4411', salt, 1000);
  const payload = new Uint8Array([10, 20, 30, 40, 50]);

  const first = await encryptBytes(payload, key);
  const second = await encryptBytes(payload, key);

  assert.equal(first.nonce.byteLength, 12);
  assert.equal(second.nonce.byteLength, 12);
  assert.notEqual(bytesToHex(first.nonce), bytesToHex(second.nonce));
  assert.notEqual(bytesToHex(first.ciphertext), bytesToHex(second.ciphertext));
});

test('Tampered ciphertext fails GCM integrity authentication', async () => {
  const salt = generateSalt();
  const key = await deriveVaultKey('9090', salt, 1000);
  const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

  const { ciphertext, nonce } = await encryptBytes(payload, key);
  const tampered = new Uint8Array(ciphertext);
  tampered[0] ^= 0xff;

  await assert.rejects(async () => {
    await decryptBytes(tampered, nonce, key);
  });
});

test('Key isolation: different salts produce completely different vault keys even for identical PIN', async () => {
  const normalSalt = generateSalt();
  const hiddenSalt = generateSalt();
  const normalKey = await deriveVaultKey('1234', normalSalt, 1000);
  const hiddenKey = await deriveVaultKey('1234', hiddenSalt, 1000);

  const payload = new TextEncoder().encode('isolated-media-payload');
  const { ciphertext, nonce } = await encryptBytes(payload, normalKey);

  await assert.rejects(async () => {
    await decryptBytes(ciphertext, nonce, hiddenKey);
  });

  const normalVerifier = await derivePinVerifier('1234', normalSalt, 'normal', 1000);
  const hiddenVerifier = await derivePinVerifier('1234', hiddenSalt, 'hidden', 1000);
  assert.notEqual(normalVerifier, hiddenVerifier);
});

test('Constant-time comparison and SHA-256 hash properties', async () => {
  assert.equal(constantTimeEqual('abc123', 'abc123'), true);
  assert.equal(constantTimeEqual('abc123', 'abc124'), false);
  assert.equal(constantTimeEqual('abc123', 'abc1234'), false);

  const hash = await sha256Hex(new TextEncoder().encode('private-vault-photo'));
  assert.equal(hash.length, 64);
  assert.match(hash, /^[0-9a-f]{64}$/);
});

test('secureZero overwrites small and >64KB buffers to all zeros', () => {
  const sensitive = new Uint8Array([72, 101, 108, 108, 111]);
  secureZero(sensitive);
  assert.deepEqual(sensitive, new Uint8Array([0, 0, 0, 0, 0]));

  const large = new Uint8Array(200_000);
  large.fill(0xab);
  secureZero(large);
  assert.equal(large.every((b) => b === 0), true);
});
