import React, { useEffect, useState } from 'react';
import { Download, GitMerge, RotateCcw, Share2, Upload, X } from 'lucide-react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { useModalA11y } from '../hooks/useModalA11y';
import { canShareFiles, downloadFile, formatDateID, formatDateTimeID, toDateInputValue } from '../utils/format';
import { dismissStrayCopy, readStrayCopy } from '../domain/bookkeeping/bookStore';
import { readBookSizeKB } from '../domain/bookkeeping/storage';
import { PinSettings } from './PinSettings';
import { ConfirmDialog } from './ConfirmDialog';
import { useRestorePicker } from './useRestorePicker';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenStock?: () => void;
}

export function SettingsModal({ open, onClose, onOpenStock }: SettingsModalProps) {
  const {
    state,
    lastBackupAt,
    lastMergeAt,
    updateBusinessName,
    exportBackupJSON,
    shareBackupJSON,
    preRestoreAt,
    undoRestore,
    exportTransactionsCSV,
    loadSampleData,
    resetToEmpty,
  } = useBookkeeping();

  const [nameInput, setNameInput] = useState(state.businessName);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showSampleConfirm, setShowSampleConfirm] = useState(false);
  const [showUndoConfirm, setShowUndoConfirm] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const mergePicker = useRestorePicker(onClose, { mode: 'merge', onOpenStock });
  const restore = useRestorePicker(onClose, { mode: 'replace' });
  const bookKB = readBookSizeKB();
  const [stray, setStray] = useState(readStrayCopy);
  const [strayDownloaded, setStrayDownloaded] = useState(false);
  const panelRef = useModalA11y(
    open &&
      !showResetConfirm &&
      !showSampleConfirm &&
      !showUndoConfirm &&
      !restore.confirming &&
      !mergePicker.confirming,
    onClose
  );

  useEffect(() => {
    if (open) setNameInput(state.businessName);
  }, [open, state.businessName]);

  if (!open) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    updateBusinessName(nameInput);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171A]/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E4E2DA] bg-white shadow-2xl outline-none sm:rounded-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-4">
          <div>
            <h2 id="settings-title" className="text-lg font-semibold text-[#14171A]">
              Pengaturan Bisnis &amp; Sistem
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              Identitas toko, cadangan data, dan pengelolaan buku kas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="rounded-lg p-1.5 text-[#5A6169] hover:bg-[#F0EFE9] hover:text-[#14171A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="divide-y divide-[#E4E2DA] px-6">
          {/* Business Identity */}
          <form onSubmit={handleSaveName} className="py-5">
            <label htmlFor="biz-name" className="block text-sm font-semibold text-[#14171A]">
              Nama Usaha
            </label>
            <div className="mt-2 flex gap-2.5">
              <input
                id="biz-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="flex-1 rounded-lg border border-[#D3D0C5] px-3 py-2 text-sm text-[#14171A]"
              />
              <button
                type="submit"
                disabled={!nameInput.trim() || nameInput.trim() === state.businessName}
                className="whitespace-nowrap rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                Simpan
              </button>
            </div>
            <p className="mt-2 text-xs text-[#5F6772]">
              Bidang usaha bawaan: Retail &amp; Jasa Perawatan / Peremajaan Perhiasan.
            </p>
          </form>

          {/* Local storage backup */}
          <div className="py-5">
            <h3 className="text-sm font-semibold text-[#14171A]">Cadangan Data</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6169]">
              Catatan Anda <strong>hanya tersimpan di HP ini</strong>. Jika data browser terhapus atau HP hilang, buku
              ikut hilang. Buat cadangan rutin lalu kirim ke WhatsApp sendiri atau Google Drive.
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#5A6169]">
              {lastBackupAt
                ? `Cadangan terakhir: ${formatDateTimeID(lastBackupAt)}`
                : 'Belum pernah membuat cadangan di perangkat ini.'}
              {lastMergeAt &&
                ` · Terakhir digabung: ${formatDateID(toDateInputValue(new Date(lastMergeAt)))}`}
            </p>
            {bookKB !== null && (
              <p className="mt-1 text-xs font-medium text-[#5A6169]">Ukuran buku: sekitar {bookKB} KB</p>
            )}
            {stray && (
              <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                <p>
                  Ada catatan dari versi lama yang belum masuk ke buku ini. Unduh, lalu masukkan lewat{' '}
                  <strong>Gabungkan Cadangan</strong>.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadFile(stray, 'psa-business-catatan-versi-lama.json', 'application/json');
                      setStrayDownloaded(true);
                    }}
                    className="min-h-11 rounded-lg bg-[#0F5C4D] px-4 font-semibold text-white"
                  >
                    Unduh catatan lama
                  </button>
                  <button
                    type="button"
                    disabled={!strayDownloaded}
                    onClick={() => {
                      dismissStrayCopy();
                      setStray(null);
                      setStrayDownloaded(false);
                    }}
                    className="min-h-11 rounded-lg border border-[#D3D0C5] bg-white px-4 text-[#14171A] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Sudah digabung
                  </button>
                </div>
              </div>
            )}
            <h4 className="mt-4 text-xs font-semibold text-ink">Cadangkan &amp; gabungkan (aman)</h4>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {canShareFiles() && (
                <button
                  type="button"
                  onClick={shareBackupJSON}
                  className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B473B]"
                >
                  <Share2 className="h-4 w-4" />
                  Bagikan Cadangan
                </button>
              )}
              <button
                type="button"
                onClick={exportBackupJSON}
                className={`inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium ${
                  canShareFiles()
                    ? 'border border-[#D3D0C5] bg-white text-[#14171A] hover:bg-[#F6F6F3]'
                    : 'bg-[#0F5C4D] font-semibold text-white hover:bg-[#0B473B]'
                }`}
              >
                <Download className="h-4 w-4" />
                File Cadangan (JSON)
              </button>
              <button
                type="button"
                onClick={mergePicker.openPicker}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#0F5C4D] bg-[#EDF5F3] px-4 py-2.5 text-sm font-semibold text-[#0F5C4D] hover:bg-[#DCECE8]"
              >
                <GitMerge className="h-4 w-4" />
                Gabungkan Cadangan
              </button>
              <button
                type="button"
                onClick={() => exportTransactionsCSV()}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#D3D0C5] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] hover:bg-[#F6F6F3]"
              >
                <Download className="h-4 w-4" />
                File Tabel Excel (CSV)
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              JSON adalah file cadangan untuk pemulihan atau penggabungan. CSV berisi tabel transaksi untuk dibuka di aplikasi spreadsheet, bukan file .xlsx.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Sinkronisasi 2 HP: gunakan <strong>Gabungkan Cadangan</strong> agar catatan dari kedua
              pemilik digabung aman tanpa saling menimpa.
            </p>

            <div className="mt-4 rounded-lg border border-negative-line p-3">
              <h4 className="text-xs font-semibold text-negative">Pindah HP / darurat</h4>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Mengganti seluruh isi buku di HP ini dengan isi file cadangan.
              </p>
              <button
                type="button"
                onClick={restore.openPicker}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-negative-line bg-surface px-3 text-sm font-semibold text-negative"
              >
                <Upload className="h-4 w-4" />
                Pulihkan &amp; Timpa Total
              </button>
              {preRestoreAt && (
                <button
                  type="button"
                  onClick={() => setShowUndoConfirm(true)}
                  className="mt-2 block text-xs font-semibold text-accent underline underline-offset-2"
                >
                  Kembalikan data sebelumnya
                </button>
              )}
            </div>
          </div>

          <PinSettings />

          {/* Data Reset */}
          <div className="py-5">
            <h3 className="text-sm font-semibold text-[#14171A]">Uji Coba &amp; Reset Buku</h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setShowSampleConfirm(true)}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#D3D0C5] bg-white px-3.5 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F6F6F3]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Muat Data Contoh
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg border border-negative-line bg-white px-3.5 py-2 text-xs font-medium text-[#B42318] hover:bg-[#FEF2F2]"
              >
                Mulai Buku Kosong
              </button>
            </div>
          </div>
          <p className="py-4 text-center text-xs text-ink-muted">Versi aplikasi: {__COMMIT__}</p>
        </div>
      </div>

      {mergePicker.picker}
      {restore.picker}

      <ConfirmDialog
        open={showUndoConfirm}
        title="Kembalikan data sebelumnya?"
        description="Catatan yang dibuat setelah buku diganti akan hilang. Cadangkan dulu jika ada yang penting."
        confirmLabel="Ya, Kembalikan"
        destructive
        busy={undoing}
        onConfirm={() => {
          setUndoing(true);
          void undoRestore()
            .then((res) => {
              if (res.ok) {
                setShowUndoConfirm(false);
                onClose();
              }
            })
            .finally(() => setUndoing(false));
        }}
        onCancel={() => setShowUndoConfirm(false)}
      />

      <ConfirmDialog
        open={showResetConfirm}
        title="Mulai Buku Kosong?"
        description="Seluruh transaksi, utang, stok, dan peralatan akan dikosongkan. Data sekarang bisa dikembalikan lewat Pengaturan, tetapi tetap unduh cadangan JSON dulu."
        confirmLabel="Ya, Kosongkan"
        destructive
        onConfirm={() => {
          resetToEmpty();
          setShowResetConfirm(false);
          onClose();
        }}
        onCancel={() => setShowResetConfirm(false)}
      />

      <ConfirmDialog
        open={showSampleConfirm}
        title="Muat Ulang Data Contoh?"
        description="Data saat ini diganti contoh usaha perhiasan. Data sekarang bisa dikembalikan lewat Pengaturan."
        confirmLabel="Muat Contoh"
        onConfirm={() => {
          loadSampleData();
          setShowSampleConfirm(false);
          onClose();
        }}
        onCancel={() => setShowSampleConfirm(false)}
      />
    </div>
  );
}
