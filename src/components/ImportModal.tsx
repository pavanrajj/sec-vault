import React, { useRef, useState } from 'react';
import { X, Upload, CheckCircle2, AlertCircle, FileImage } from 'lucide-react';
import { AlbumRecord, VaultScope, formatBytes } from '../vault/vaultLogic';
import { EncryptedMediaRecord } from '../storage/vaultDb';
import { importAndEncryptBlob } from '../vault/mediaEngine';
import { sha256Hex } from '../crypto/vaultCrypto';

interface ImportModalProps {
  isOpen: boolean;
  scope: VaultScope;
  vaultKey: CryptoKey;
  albums: AlbumRecord[];
  existingHashes: Set<string>;
  onClose: () => void;
  onImported: (records: EncryptedMediaRecord[]) => void;
}

interface PendingFileItem {
  file: File;
  isDuplicate: boolean;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  scope,
  vaultKey,
  albums,
  existingHashes,
  onClose,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<PendingFileItem[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, fileName: '' });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setStatusMessage(null);
    const items: PendingFileItem[] = [];
    for (const file of Array.from(fileList)) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const hash = await sha256Hex(buf);
      items.push({
        file,
        isDuplicate: existingHashes.has(hash),
      });
    }
    setPending((prev) => [...prev, ...items]);
  };

  const handleStartImport = async () => {
    const queue = pending.filter((p) => !(skipDuplicates && p.isDuplicate));
    if (queue.length === 0) {
      setStatusMessage('No non-duplicate files selected to import.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsEncrypting(true);
    setStatusMessage(null);

    const imported: EncryptedMediaRecord[] = [];
    try {
      for (let i = 0; i < queue.length; i++) {
        if (controller.signal.aborted) break;
        const item = queue[i];
        setProgress({ current: i + 1, total: queue.length, fileName: item.file.name });
        const record = await importAndEncryptBlob({
          blob: item.file,
          name: item.file.name,
          mimeType: item.file.type || 'image/jpeg',
          scope,
          key: vaultKey,
          albumId: selectedAlbumId || null,
          signal: controller.signal,
        });
        imported.push(record);
      }

      if (imported.length > 0) {
        onImported(imported);
      }
      setPending([]);
      onClose();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (imported.length > 0) onImported(imported);
        setStatusMessage('Import cancelled. Partial temporary buffers cleared.');
      } else {
        setStatusMessage('Encryption failed for one or more files.');
      }
    } finally {
      setIsEncrypting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (isEncrypting && abortRef.current) {
      abortRef.current.abort();
      return;
    }
    setPending([]);
    setStatusMessage(null);
    onClose();
  };

  const duplicateCount = pending.filter((p) => p.isDuplicate).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#12151B] border border-white/[0.1] rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 id="import-modal-title" className="text-lg font-semibold text-white">
              Import &amp; Encrypt Media
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Encrypted immediately with AES-256-GCM before storing in IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close import modal"
            className="w-10 h-10 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />

        <button
          type="button"
          disabled={isEncrypting}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          className="w-full border border-dashed border-white/[0.16] hover:border-blue-400/60 bg-[#0D1015] rounded-2xl p-6 flex flex-col items-center justify-center text-center transition-colors disabled:opacity-50"
        >
          <Upload className="w-6 h-6 text-blue-400 mb-2.5" />
          <span className="text-sm font-medium text-slate-100">
            Select photos or videos from device
          </span>
          <span className="text-xs text-slate-400 mt-1">
            JPEG, PNG, WEBP, HEIC, or MP4 · Drag &amp; drop supported
          </span>
        </button>

        {pending.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="tabular-nums">
                {pending.length} file{pending.length === 1 ? '' : 's'} queued
              </span>
              {duplicateCount > 0 && (
                <label className="inline-flex items-center gap-2 text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-800"
                  />
                  Skip {duplicateCount} SHA-256 duplicate{duplicateCount === 1 ? '' : 's'}
                </label>
              )}
            </div>

            <div className="max-h-40 overflow-y-auto divide-y divide-white/[0.06] bg-[#0D1015] rounded-xl border border-white/[0.06]">
              {pending.map((item, idx) => (
                <div
                  key={`${item.file.name}-${idx}`}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileImage className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate text-slate-200">{item.file.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-slate-400 font-mono tabular-nums">
                    {item.isDuplicate && (
                      <span className="text-amber-400 inline-flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Duplicate
                      </span>
                    )}
                    <span>{formatBytes(item.file.size)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label
                htmlFor="import-album-select"
                className="block text-xs text-slate-400 mb-1.5"
              >
                Destination Album
              </label>
              <select
                id="import-album-select"
                value={selectedAlbumId}
                onChange={(e) => setSelectedAlbumId(e.target.value)}
                disabled={isEncrypting}
                className="w-full h-10 px-3 rounded-xl bg-[#0D1015] border border-white/[0.08] text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <option value="">All Photos (No specific album)</option>
                {albums.map((alb) => (
                  <option key={alb.id} value={alb.id}>
                    {alb.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {isEncrypting && (
          <div className="mt-5 p-3.5 rounded-xl bg-[#0D1015] border border-white/[0.08]">
            <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
              <span className="truncate pr-3">Encrypting {progress.fileName}</span>
              <span className="font-mono tabular-nums shrink-0">
                {progress.current} / {progress.total}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-200"
                style={{
                  width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {statusMessage && (
          <p className="mt-4 text-xs text-amber-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {statusMessage}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCancel}
            className="h-10 px-4 rounded-xl bg-[#191E28] hover:bg-[#222836] text-xs font-medium text-slate-200 transition-colors"
          >
            {isEncrypting ? 'Abort & Clean Up' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={pending.length === 0 || isEncrypting}
            onClick={handleStartImport}
            className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4" />
            Encrypt &amp; Import
          </button>
        </div>
      </div>
    </div>
  );
};
