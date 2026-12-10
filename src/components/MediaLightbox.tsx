import React, { useEffect, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
  Star,
  Download,
  Trash2,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { EncryptedMediaRecord } from '../storage/vaultDb';
import {
  decryptFullMediaToObjectUrl,
  exportDecryptedMediaFile,
} from '../vault/mediaEngine';
import { formatBytes } from '../vault/vaultLogic';

interface MediaLightboxProps {
  items: EncryptedMediaRecord[];
  activeId: string | null;
  vaultKey: CryptoKey;
  exportWarningEnabled: boolean;
  onClose: () => void;
  onSelectId: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onTrashOrWipe: (id: string, permanent: boolean) => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  items,
  activeId,
  vaultKey,
  exportWarningEnabled,
  onClose,
  onSelectId,
  onToggleFavorite,
  onTrashOrWipe,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [slideshow, setSlideshow] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [confirmExport, setConfirmExport] = useState(false);

  const activeIndex = items.findIndex((i) => i.id === activeId);
  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;

  useEffect(() => {
    if (!activeItem) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setDecryptError(null);
    setZoom(1);

    decryptFullMediaToObjectUrl(activeItem, vaultKey)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setObjectUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setDecryptError('GCM integrity verification failed or wrong vault key.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      setObjectUrl(null);
    };
  }, [activeItem?.id, vaultKey]);

  useEffect(() => {
    if (!activeItem || !slideshow || items.length <= 1) return;
    const timer = window.setInterval(() => {
      const next = items[(activeIndex + 1) % items.length];
      if (next) onSelectId(next.id);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [slideshow, activeIndex, items, activeItem, onSelectId]);

  useEffect(() => {
    if (!activeItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        onSelectId(items[(activeIndex + 1) % items.length].id);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        onSelectId(items[(activeIndex - 1 + items.length) % items.length].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeItem, activeIndex, items, onClose, onSelectId]);

  if (!activeItem) return null;

  const isVideo = activeItem.mimeType.startsWith('video/');

  const handleExport = async () => {
    if (exportWarningEnabled && !confirmExport) {
      setConfirmExport(true);
      return;
    }
    setConfirmExport(false);
    await exportDecryptedMediaFile(activeItem, vaultKey);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${activeItem.name}`}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col"
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/[0.08] bg-[#0B0D10]/90">
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{activeItem.name}</p>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {activeItem.width}×{activeItem.height} · {formatBytes(activeItem.sizeBytes)} ·
            AES-256-GCM
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isVideo && (
            <button
              type="button"
              onClick={() => setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1))}
              aria-label={zoom === 2 ? 'Reset zoom' : 'Zoom in'}
              className="h-9 px-3 rounded-lg hover:bg-white/[0.08] text-slate-300 hover:text-white inline-flex items-center gap-1.5 text-xs transition-colors"
            >
              {zoom === 2 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              <span className="tabular-nums">{zoom}x</span>
            </button>
          )}

          {items.length > 1 && (
            <button
              type="button"
              onClick={() => setSlideshow((s) => !s)}
              aria-label={slideshow ? 'Pause slideshow' : 'Play slideshow'}
              className="h-9 px-3 rounded-lg hover:bg-white/[0.08] text-slate-300 hover:text-white inline-flex items-center gap-1.5 text-xs transition-colors"
            >
              {slideshow ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="hidden sm:inline">{slideshow ? 'Pause' : 'Slideshow'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleFavorite(activeItem.id)}
            aria-label={activeItem.isFavorite ? 'Remove favorite' : 'Mark favorite'}
            className={`w-9 h-9 rounded-lg hover:bg-white/[0.08] flex items-center justify-center transition-colors ${
              activeItem.isFavorite ? 'text-amber-400' : 'text-slate-300'
            }`}
          >
            <Star className={`w-4 h-4 ${activeItem.isFavorite ? 'fill-amber-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((d) => !d)}
            aria-label="Toggle cryptographic details"
            className={`w-9 h-9 rounded-lg hover:bg-white/[0.08] flex items-center justify-center transition-colors ${
              showDetails ? 'text-blue-400 bg-white/[0.06]' : 'text-slate-300'
            }`}
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleExport}
            aria-label="Export decrypted file"
            className="w-9 h-9 rounded-lg hover:bg-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              onTrashOrWipe(activeItem.id, activeItem.isTrashed);
              onClose();
            }}
            aria-label={activeItem.isTrashed ? 'Wipe permanently' : 'Move to trash'}
            className="w-9 h-9 rounded-lg hover:bg-red-500/20 text-slate-300 hover:text-red-300 flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="w-9 h-9 rounded-lg hover:bg-white/[0.08] text-slate-300 hover:text-white flex items-center justify-center transition-colors ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Export Warning Dialog Bar */}
      {confirmExport && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Exporting writes an unencrypted copy of <strong>{activeItem.name}</strong> to your
              device downloads folder.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmExport(false)}
              className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white hover:bg-white/15"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-xs font-medium text-slate-950 hover:bg-amber-400"
            >
              Confirm Export
            </button>
          </div>
        </div>
      )}

      {/* Viewport stage */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden p-4">
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onSelectId(items[(activeIndex - 1 + items.length) % items.length].id)}
            aria-label="Previous item"
            className="absolute left-4 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/10 text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {loading && (
          <div className="text-center">
            <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-400">Decrypting and verifying GCM tag...</p>
          </div>
        )}

        {decryptError && (
          <div className="max-w-sm text-center p-6 rounded-2xl bg-[#12151B] border border-red-500/30">
            <p className="text-sm font-medium text-red-300">{decryptError}</p>
          </div>
        )}

        {!loading && !decryptError && objectUrl && (
          isVideo ? (
            <video
              src={objectUrl}
              controls
              className="max-h-full max-w-full rounded-xl"
            />
          ) : (
            <img
              src={objectUrl}
              alt={activeItem.name}
              referrerPolicy="no-referrer"
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full max-w-full object-contain transition-transform duration-200 select-none"
            />
          )
        )}

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onSelectId(items[(activeIndex + 1) % items.length].id)}
            aria-label="Next item"
            className="absolute right-4 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/10 text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {showDetails && (
          <aside className="absolute right-4 top-4 w-80 bg-[#12151B]/95 backdrop-blur-md border border-white/[0.1] rounded-2xl p-5 text-xs space-y-3 z-20">
            <h3 className="text-sm font-semibold text-white">Encrypted Media Metadata</h3>
            <div className="space-y-2 text-slate-300">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Cipher</span>
                <span className="font-mono">AES-256-GCM (128-bit tag)</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Vault Scope</span>
                <span className="capitalize">{activeItem.scope} Vault</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Added</span>
                <span className="tabular-nums">
                  {new Date(activeItem.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">96-bit Nonce (IV)</span>
                <span className="font-mono text-[11px] text-slate-200 break-all">
                  {activeItem.nonceHex}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">SHA-256 Digest</span>
                <span className="font-mono text-[11px] text-slate-200 break-all">
                  {activeItem.sha256}
                </span>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
