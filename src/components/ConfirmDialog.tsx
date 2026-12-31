import { X } from 'lucide-react';
import { useModalA11y } from '../hooks/useModalA11y';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  warning?: string | null;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  warning,
  confirmLabel,
  cancelLabel = 'Batal',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const panelRef = useModalA11y(open, () => {
    if (!busy) onCancel();
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#14171A]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-[#E4E2DA] bg-white p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-title" className="text-base font-semibold text-[#14171A]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup"
            className="rounded-md p-1 text-[#5A6169] transition-colors hover:bg-[#F0EFE9] hover:text-[#14171A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#5A6169]">{description}</p>
        {warning && (
          <p className="mt-3 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
            {warning}
          </p>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="whitespace-nowrap rounded-lg border border-[#D3D0C5] bg-white px-4 py-2 text-sm font-medium text-[#14171A] transition-colors hover:bg-[#F6F6F3] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              destructive
                ? 'bg-[#B42318] hover:bg-[#911C13]'
                : 'bg-[#0F5C4D] hover:bg-[#0B473B]'
            }`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
