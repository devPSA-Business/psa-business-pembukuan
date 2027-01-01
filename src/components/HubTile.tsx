import type { LucideIcon } from 'lucide-react';

interface HubTileProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  hint?: string;
  hintWarn?: boolean;
  badge?: number;
  /** Ubin aksi utama: latar warna utama. */
  primary?: boolean;
}

export function HubTile({ label, icon: Icon, onClick, hint, hintWarn, badge, primary }: HubTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition-colors ${
        primary
          ? 'border-accent bg-accent text-white hover:bg-accent-hover'
          : 'border-line bg-surface text-ink hover:border-accent'
      }`}
    >
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${
          primary ? 'bg-surface text-accent' : 'bg-accent-soft text-accent'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-sm font-semibold leading-tight">{label}</span>
      {hint ? (
        <span
          className={`text-xs leading-snug ${
            primary ? 'text-white' : hintWarn ? 'font-medium text-warning' : 'text-ink-muted'
          }`}
        >
          {hint}
        </span>
      ) : null}
      {badge ? (
        <span className="num-tabular absolute right-2 top-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning-ink">
          {badge}
        </span>
      ) : null}
    </button>
  );
}
