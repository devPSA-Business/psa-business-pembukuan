import { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface InfoHintProps {
  title: string;
  description: string;
  align?: 'left' | 'right';
}

export function InfoHint({ title, description, align = 'left' }: InfoHintProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative inline-flex items-center" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Penjelasan ${title}`}
        aria-expanded={open}
        className="ketuk-kecil inline-flex h-5 w-5 items-center justify-center rounded text-[#5F6772] transition-colors hover:text-[#14171A]"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Tutup penjelasan"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-[#14171A]/20 sm:hidden"
          />
          <div
            role="dialog"
            aria-label={title}
            className={`fixed inset-x-4 top-1/4 z-50 mx-auto max-w-sm rounded-lg border border-[#E4E2DA] bg-white p-4 text-left shadow-lg sm:absolute sm:inset-auto sm:top-full sm:mt-2 sm:w-64 sm:max-w-none sm:p-3 ${
              align === 'right' ? 'sm:right-0 sm:left-auto' : 'sm:left-0 sm:right-auto'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold text-[#14171A]">{title}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup penjelasan"
                className="ketuk-kecil -mt-1 -mr-1 rounded p-1 text-[#5A6169] hover:text-[#14171A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6169]">{description}</p>
          </div>
        </>
      )}
    </div>
  );
}
