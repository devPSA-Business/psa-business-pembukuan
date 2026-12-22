import { X } from 'lucide-react';
import { QuickEntryPreset } from '../types/bookkeeping';
import { useModalA11y } from '../hooks/useModalA11y';
import { TransactionEntryForm } from './transactions/TransactionEntryForm';

interface TransactionModalProps {
  open: boolean;
  preset?: QuickEntryPreset | null;
  onClose: () => void;
}

export function TransactionModal({ open, preset, onClose }: TransactionModalProps) {
  const panelRef = useModalA11y(open, onClose);

  if (!open) return null;

  const editTx = preset?.editTransaction || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14171A]/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[#E4E2DA] bg-white shadow-2xl outline-none sm:rounded-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E4E2DA] bg-white px-6 py-4">
          <div>
            <h2 id="tx-modal-title" className="text-lg font-semibold text-[#14171A]">
              {editTx ? 'Koreksi Transaksi' : 'Catat Transaksi'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6169]">
              Pilih kategori &amp; sub-kategori agar data tidak salah tempat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-[#5A6169] transition-colors hover:bg-[#F0EFE9] hover:text-[#14171A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          <TransactionEntryForm
            idPrefix="tx-modal"
            preset={preset}
            editTx={editTx}
            active={open}
            compact
            onCancel={onClose}
            onSuccess={onClose}
          />
        </div>
      </div>
    </div>
  );
}
