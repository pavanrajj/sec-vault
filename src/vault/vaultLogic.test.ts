import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MediaItemMeta,
  computeVaultStats,
  filterAndSortMedia,
  formatBytes,
  isValidPin,
  isValidSequence,
} from './vaultLogic';

const sampleMedia: MediaItemMeta[] = [
  {
    id: '1',
    scope: 'normal',
    name: 'alpine_pass.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 2048,
    width: 1200,
    height: 900,
    sha256: 'hash_a',
    nonceHex: '00'.repeat(12),
    albumId: 'alb_travel',
    isFavorite: true,
    isTrashed: false,
    trashedAt: null,
    createdAt: 1000,
  },
  {
    id: '2',
    scope: 'normal',
    name: 'alpine_copy.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 2048,
    width: 1200,
    height: 900,
    sha256: 'hash_a',
    nonceHex: '11'.repeat(12),
    albumId: null,
    isFavorite: false,
    isTrashed: false,
    trashedAt: null,
    createdAt: 2000,
  },
  {
    id: '3',
    scope: 'normal',
    name: 'deleted_note.png',
    mimeType: 'image/png',
    sizeBytes: 512,
    width: 800,
    height: 600,
    sha256: 'hash_b',
    nonceHex: '22'.repeat(12),
    albumId: null,
    isFavorite: false,
    isTrashed: true,
    trashedAt: 2500,
    createdAt: 500,
  },
];

test('PIN and sequence validation enforce security constraints', () => {
  assert.equal(isValidPin('123'), false);
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('123456'), true);
  assert.equal(isValidPin('1234567'), false);
  assert.equal(isValidPin('12a4'), false);

  assert.equal(isValidSequence([0, 1, 2]), false);
  assert.equal(isValidSequence([0, 1, 4, 8]), true);
  assert.equal(isValidSequence([0, 1, 4, 4]), false);
  assert.equal(isValidSequence([0, 9, 4, 2]), false);
});

test('computeVaultStats detects duplicates and excludes trashed items from active counts', () => {
  const stats = computeVaultStats(sampleMedia);
  assert.equal(stats.activeCount, 2);
  assert.equal(stats.favoriteCount, 1);
  assert.equal(stats.trashedCount, 1);
  assert.equal(stats.duplicateCount, 2);
  assert.equal(stats.totalEncryptedBytes, 4608);
});

test('filterAndSortMedia filters by album, favorites, trash, duplicates, and search', () => {
  const favorites = filterAndSortMedia(sampleMedia, {
    albumFilter: 'favorites',
    searchQuery: '',
    sortOrder: 'newest',
  });
  assert.equal(favorites.length, 1);
  assert.equal(favorites[0].id, '1');

  const trash = filterAndSortMedia(sampleMedia, {
    albumFilter: 'trash',
    searchQuery: '',
    sortOrder: 'newest',
  });
  assert.equal(trash.length, 1);
  assert.equal(trash[0].id, '3');

  const search = filterAndSortMedia(sampleMedia, {
    albumFilter: 'all',
    searchQuery: 'copy',
    sortOrder: 'newest',
  });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, '2');
});

test('formatBytes formats byte sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1024 * 1024 * 3.5), '3.5 MB');
});
