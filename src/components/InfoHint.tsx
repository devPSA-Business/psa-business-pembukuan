import { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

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
        <div
          role="dialog"
          className={`absolute top-full z-40 mt-2 w-64 rounded-lg border border-[#E4E2DA] bg-white p-3 text-left shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <p className="text-xs font-semibold text-[#14171A]">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5A6169]">{description}</p>
        </div>
      )}
    </div>
  );
}
