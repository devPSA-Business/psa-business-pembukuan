import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useModalA11y } from '../hooks/useModalA11y';

interface MenuDrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Menu geser dari kiri untuk HP; isinya sama dengan sidebar desktop. */
export function MenuDrawer({ open, title, onClose, children }: MenuDrawerProps) {
  const ref = useModalA11y(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="laci-latar absolute inset-0 bg-ink/50" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Semua menu"
        tabIndex={-1}
        className="laci-panel absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
          <p className="truncate font-display text-base font-bold text-ink">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
