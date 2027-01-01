import { getDayCash } from '../utils/analytics';
import { formatRp } from '../utils/format';

export function TodayCashLine({ today, className = '' }: { today: ReturnType<typeof getDayCash>; className?: string }) {
  return (
    <p className={`num-tabular text-sm text-ink ${className}`}>
      <span className="font-semibold">Hari ini:</span> masuk {formatRp(today.masuk)} · keluar {formatRp(today.keluar)}
      {today.modal > 0 && ` · modal +${formatRp(today.modal)}`}
      {today.penyesuaian !== 0 && ` · penyesuaian ${today.penyesuaian > 0 ? '+' : '-'}${formatRp(Math.abs(today.penyesuaian))}`}
      {today.prive > 0 && ` · pribadi -${formatRp(today.prive)}`}
      {today.emas !== 0 && ` · emas ${today.emas > 0 ? '+' : '-'}${formatRp(Math.abs(today.emas))}`}
    </p>
  );
}
