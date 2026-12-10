import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  FolderPlus,
  Star,
  Trash2,
  EyeOff,
  Eye,
  CheckSquare,
  Square,
  RotateCcw,
  KeyRound,
  Image as ImageIcon,
  Download,
  CopyCheck,
} from 'lucide-react';
import {
  AlbumRecord,
  SortOrder,
  VaultScope,
  computeVaultStats,
  filterAndSortMedia,
  formatBytes,
} from '../vault/vaultLogic';
import { EncryptedMediaRecord } from '../storage/vaultDb';
import { decryptThumbnailToObjectUrl, exportDecryptedMediaFile } from '../vault/mediaEngine';
import { MediaLightbox } from './MediaLightbox';

interface VaultGalleryProps {
  scope: VaultScope;
  vaultKey: CryptoKey;
  media: EncryptedMediaRecord[];
  albums: AlbumRecord[];
  privacyScreenEnabled: boolean;
  exportWarningEnabled: boolean;
  onTogglePrivacyScreen: () => void;
  onOpenImport: () => void;
  onCreateAlbum: (name: string) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onMoveToAlbum: (ids: string[], albumId: string | null) => Promise<void>;
  onTrashOrRestore: (ids: string[], trash: boolean) => Promise<void>;
  onPermanentWipe: (ids: string[]) => Promise<void>;
  onTriggerHiddenSequenceAuth?: (selectedIds: string[]) => void;
  onExitHiddenVault?: () => void;
}

const EncryptedThumb: React.FC<{
  record: EncryptedMediaRecord;
  vaultKey: CryptoKey;
  obscured: boolean;
}> = ({ record, vaultKey, obscured }) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let url: string | null = null;
    decryptThumbnailToObjectUrl(record, vaultKey)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u);
          return;
        }
        url = u;
        setThumbUrl(u);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [record.id, vaultKey]);

  if (obscured) {
    return (
      <div className="w-full h-full bg-[#131720] flex flex-col items-center justify-center text-slate-500 p-4">
        <EyeOff className="w-6 h-6 mb-2 text-slate-400" />
        <span className="text-[11px] font-mono truncate max-w-full">{record.name}</span>
      </div>
    );
  }

  if (failed || !thumbUrl) {
    return (
      <div className="w-full h-full bg-[#151922] flex flex-col items-center justify-center text-slate-500">
        <ImageIcon className="w-6 h-6 mb-1.5 opacity-60" />
        <span className="text-[11px]">{failed ? 'Integrity error' : 'Decrypting...'}</span>
      </div>
    );
  }

  return (
    <img
      src={thumbUrl}
      alt={record.name}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
};

export const VaultGallery: React.FC<VaultGalleryProps> = ({
  scope,
  vaultKey,
  media,
  albums,
  privacyScreenEnabled,
  exportWarningEnabled,
  onTogglePrivacyScreen,
  onOpenImport,
  onCreateAlbum,
  onToggleFavorite,
  onMoveToAlbum,
  onTrashOrRestore,
  onPermanentWipe,
  onTriggerHiddenSequenceAuth,
  onExitHiddenVault,
}) => {
  const [albumFilter, setAlbumFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [confirmBulkExport, setConfirmBulkExport] = useState(false);

  useEffect(() => {
    setAlbumFilter('all');
    setSearchQuery('');
    setOnlyDuplicates(false);
    setSelectionMode(false);
    setSelectedIds(new Set());
    setLightboxId(null);
    setConfirmBulkExport(false);
  }, [scope]);

  const stats = useMemo(() => computeVaultStats(media), [media]);
  const visibleMedia = useMemo(
    () =>
      filterAndSortMedia(media, {
        albumFilter,
        searchQuery,
        sortOrder,
        onlyDuplicates,
      }),
    [media, albumFilter, searchQuery, sortOrder, onlyDuplicates]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCardClick = (item: EncryptedMediaRecord) => {
    if (selectionMode) {
      toggleSelect(item.id);
    } else {
      setLightboxId(item.id);
    }
  };

  const handleCreateAlbumSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAlbumName.trim();
    if (!trimmed) return;
    await onCreateAlbum(trimmed);
    setNewAlbumName('');
    setCreatingAlbum(false);
  };

  const handleBulkExport = async () => {
    if (exportWarningEnabled && !confirmBulkExport) {
      setConfirmBulkExport(true);
      return;
    }
    setConfirmBulkExport(false);
    const chosen = media.filter((m) => selectedIds.has(m.id));
    for (const item of chosen) {
      await exportDecryptedMediaFile(item, vaultKey);
    }
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  const isHidden = scope === 'hidden';
  const selectedArray = Array.from(selectedIds);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
      {/* Environment Banner & Stats Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/[0.07]">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {isHidden ? 'Hidden Vault' : 'Locked Photo Folder'}
            </h1>
            {isHidden && (
              <span className="text-xs font-medium text-amber-400">
                · Isolated Key Environment
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {stats.activeCount} encrypted item{stats.activeCount === 1 ? '' : 's'} ·{' '}
            {formatBytes(stats.totalEncryptedBytes)} stored · {stats.favoriteCount} favorites ·{' '}
            {stats.trashedCount} in trash
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isHidden && onExitHiddenVault && (
            <button
              type="button"
              onClick={onExitHiddenVault}
              className="h-10 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              Return to Normal Folder
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePrivacyScreen}
            aria-pressed={privacyScreenEnabled}
            className={`h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              privacyScreenEnabled
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-200'
                : 'bg-[#141820] border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            {privacyScreenEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {privacyScreenEnabled ? 'Reveal Previews' : 'Privacy Screen'}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectionMode((s) => !s);
              setSelectedIds(new Set());
              setConfirmBulkExport(false);
            }}
            aria-pressed={selectionMode}
            className={`h-10 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              selectionMode
                ? 'bg-white text-slate-950 border-white'
                : 'bg-[#141820] border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            {selectionMode ? 'Cancel Select' : 'Select Photos'}
          </button>

          <button
            type="button"
            onClick={onOpenImport}
            className={`h-10 px-4 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isHidden
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            <Plus className="w-4 h-4" />
            Import Photos
          </button>
        </div>
      </div>

      {/* Main Workspace Grid: Left Albums Sidebar + Right Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
        <aside className="lg:col-span-3 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold tracking-wide text-slate-400">
                Library &amp; Albums
              </h2>
              <button
                type="button"
                onClick={() => setCreatingAlbum((c) => !c)}
                aria-label="Create new album"
                className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                New
              </button>
            </div>

            {creatingAlbum && (
              <form onSubmit={handleCreateAlbumSubmit} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="Album name"
                  aria-label="New album name"
                  className="flex-1 h-9 px-3 rounded-lg bg-[#12151B] border border-white/[0.1] text-xs text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-lg bg-blue-600 text-xs font-medium text-white"
                >
                  Add
                </button>
              </form>
            )}

            <nav aria-label="Vault albums" className="flex flex-wrap lg:flex-col gap-1.5 lg:space-y-1">
              {[
                { id: 'all', label: 'All Photos', count: stats.activeCount },
                { id: 'favorites', label: 'Favorites', count: stats.favoriteCount },
                { id: 'recent', label: 'Recently Added', count: null },
                { id: 'trash', label: 'Secure Trash', count: stats.trashedCount },
              ].map((tab) => {
                const active = albumFilter === tab.id && !onlyDuplicates;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setAlbumFilter(tab.id);
                      setOnlyDuplicates(false);
                    }}
                    className={`lg:w-full h-9 lg:h-10 px-3 rounded-xl flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#1A202C] text-white font-medium'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    {tab.count !== null && (
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}

              {albums.length > 0 && (
                <div className="contents lg:block lg:pt-3 lg:mt-3 lg:border-t lg:border-white/[0.06] lg:space-y-1">
                  {albums.map((alb) => {
                    const count = media.filter((m) => !m.isTrashed && m.albumId === alb.id).length;
                    const active = albumFilter === alb.id && !onlyDuplicates;
                    return (
                      <button
                        key={alb.id}
                        type="button"
                        onClick={() => {
                          setAlbumFilter(alb.id);
                          setOnlyDuplicates(false);
                        }}
                        className={`lg:w-full h-9 lg:h-10 px-3 rounded-xl flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1A202C] text-white font-medium'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{alb.name}</span>
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </nav>
          </div>

          {stats.duplicateCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyDuplicates((d) => !d)}
              className={`w-full p-3.5 rounded-xl border text-left transition-colors ${
                onlyDuplicates
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  : 'bg-[#12151B] border-white/[0.08] text-slate-300 hover:border-white/[0.16]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                <CopyCheck className="w-4 h-4 text-amber-400" />
                <span className="tabular-nums">
                  {stats.duplicateCount} SHA-256 Duplicate{stats.duplicateCount === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {onlyDuplicates ? 'Showing duplicates only' : 'Click to inspect matching hashes'}
              </p>
            </button>
          )}
        </aside>

        {/* Right Gallery Workspace */}
        <div className="lg:col-span-9 space-y-5">
          {/* Search & Sort Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search encrypted media by filename or SHA-256..."
                aria-label="Search encrypted media"
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#12151B] border border-white/[0.08] text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              />
            </div>

            <select
              aria-label="Sort media"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="h-10 px-3.5 rounded-xl bg-[#12151B] border border-white/[0.08] text-xs font-medium text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Filename (A-Z)</option>
              <option value="largest">Largest Size</option>
            </select>
          </div>

          {/* Multi-Select Contextual Action Bar */}
          {selectionMode && (
            <div className="p-3.5 rounded-2xl bg-[#131822] border border-blue-500/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-white tabular-nums">
                  {selectedIds.size} selected
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.size === visibleMedia.length
                        ? new Set()
                        : new Set(visibleMedia.map((m) => m.id))
                    )
                  }
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  {selectedIds.size === visibleMedia.length ? 'Clear All' : 'Select All'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.size > 0 && (
                  <>
                    {albums.length > 0 && albumFilter !== 'trash' && (
                      <select
                        aria-label="Move selected to album"
                        defaultValue=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          onMoveToAlbum(
                            selectedArray,
                            e.target.value === '__none__' ? null : e.target.value
                          );
                          e.target.value = '';
                        }}
                        className="h-9 px-2.5 rounded-lg bg-[#0B0D10] border border-white/[0.1] text-xs text-slate-200"
                      >
                        <option value="" disabled>
                          Move to Album...
                        </option>
                        <option value="__none__">Unassigned</option>
                        {albums.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={handleBulkExport}
                      className="h-9 px-3 rounded-lg bg-[#1A202C] hover:bg-[#232B3B] text-xs text-slate-100 inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {confirmBulkExport ? 'Confirm Export' : 'Export'}
                    </button>

                    {albumFilter === 'trash' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onTrashOrRestore(selectedArray, false);
                            setSelectedIds(new Set());
                          }}
                          className="h-9 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-xs text-emerald-200 inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onPermanentWipe(selectedArray);
                            setSelectedIds(new Set());
                          }}
                          className="h-9 px-3 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-xs text-red-200 inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Overwrite &amp; Wipe
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onTrashOrRestore(selectedArray, true);
                          setSelectedIds(new Set());
                        }}
                        className="h-9 px-3 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-xs text-red-200 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Trash
                      </button>
                    )}

                    {/* Required Flow: Sequence trigger only available after selecting photos in Normal Vault */}
                    {scope === 'normal' && onTriggerHiddenSequenceAuth && (
                      <button
                        type="button"
                        onClick={() => onTriggerHiddenSequenceAuth(selectedArray)}
                        className="h-9 px-3 rounded-lg bg-[#1D2432] hover:bg-[#273042] border border-white/[0.1] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Sequence
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Media Grid / Empty State */}
          {visibleMedia.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-[#101319] py-16 px-6 text-center">
              <ImageIcon className="w-9 h-9 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-medium text-slate-200">
                {albumFilter === 'trash'
                  ? 'Secure Trash is empty'
                  : 'No encrypted media matches this filter'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {albumFilter === 'trash'
                  ? 'Deleted items remain recoverable here until overwritten and wiped.'
                  : 'Import photos or clear your search filter to view encrypted vault items.'}
              </p>
              {albumFilter !== 'trash' && (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="mt-5 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Import Encrypted Photos
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleMedia.map((item) => {
                const isSelected = selectedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`group relative rounded-2xl overflow-hidden bg-[#12151B] border transition-colors ${
                      isSelected
                        ? 'border-blue-500 ring-2 ring-blue-500/40'
                        : 'border-white/[0.08] hover:border-white/[0.18]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCardClick(item)}
                      aria-label={
                        selectionMode
                          ? `${isSelected ? 'Deselect' : 'Select'} ${item.name}`
                          : `Open ${item.name}`
                      }
                      className="block w-full aspect-[4/3] overflow-hidden focus-visible:outline-none"
                    >
                      <EncryptedThumb
                        record={item}
                        vaultKey={vaultKey}
                        obscured={privacyScreenEnabled}
                      />
                    </button>

                    {selectionMode && (
                      <div className="absolute top-2.5 left-2.5 pointer-events-none">
                        <div
                          className={`w-6 h-6 rounded-md flex items-center justify-center ${
                            isSelected ? 'bg-blue-600 text-white' : 'bg-black/60 text-slate-300'
                          }`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </div>
                      </div>
                    )}

                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-100 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {formatBytes(item.sizeBytes)} · GCM
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        aria-label={`${item.isFavorite ? 'Unfavorite' : 'Favorite'} ${item.name}`}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          item.isFavorite
                            ? 'text-amber-400 hover:bg-amber-500/10'
                            : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-amber-400' : ''}`} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <MediaLightbox
        items={visibleMedia}
        activeId={lightboxId}
        vaultKey={vaultKey}
        exportWarningEnabled={exportWarningEnabled}
        onClose={() => setLightboxId(null)}
        onSelectId={setLightboxId}
        onToggleFavorite={(id) => onToggleFavorite(id)}
        onTrashOrWipe={(id, permanent) =>
          permanent ? onPermanentWipe([id]) : onTrashOrRestore([id], true)
        }
      />
    </div>
  );
};
