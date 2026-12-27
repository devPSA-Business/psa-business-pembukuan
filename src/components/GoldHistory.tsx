import { useBookkeeping } from '../context/BookkeepingContext';
import { filterGoldLedger, getGoldLedger, GoldFilter } from '../domain/bookkeeping/gold';
import { formatRp } from '../utils/format';

/** Uang buyback di Riwayat (ikut filter; diubah lewat menu Buyback Emas). */
export function GoldHistory(filter: Omit<GoldFilter, 'accountName'>) {
  const { state } = useBookkeeping();
  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? '';
  const rows = filterGoldLedger(getGoldLedger(state), { ...filter, accountName });
  if (rows.length === 0) return null;
  return (
    <details className="rounded-xl border border-[#E4E2DA] bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Buyback Emas ({rows.length})</summary>
      <ul className="divide-y divide-[#E4E2DA] text-sm">
        {rows.map((r) => (
          <li key={r.id} className="flex justify-between gap-3 py-2">
            <span className="min-w-0 break-words">
              {r.label}: {r.detail}
              <span className="block text-[#5A6169]">{r.date}{r.status !== 'Aktif' && `, ${r.status}`}</span>
            </span>
            <span className={`num-tabular shrink-0 font-semibold ${r.status !== 'Aktif' ? 'line-through' : ''}`}>
              {r.amount < 0 ? '-' : '+'}{formatRp(Math.abs(r.amount))}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
