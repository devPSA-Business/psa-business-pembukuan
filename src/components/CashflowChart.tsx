import { useState } from 'react';
import { MonthlyCashflowPoint } from '../utils/analytics';
import { formatMonthID, formatMonthShortID, formatRp, formatRpCompact } from '../utils/format';

interface CashflowChartProps {
  data: MonthlyCashflowPoint[];
}

export function CashflowChart({ data }: CashflowChartProps) {
  const [activeIdx, setActiveIdx] = useState<number>(data.length - 1);
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense])
  );

  const selected = data[Math.min(activeIdx, data.length - 1)];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E4E2DA] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[#14171A]">
            Perbandingan Uang Masuk &amp; Keluar
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6169]">
            Ketuk batang bulan untuk rincian. Belum termasuk Beli/Jual Emas.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#5A6169]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#0F5C4D]" aria-hidden="true" />
            Uang Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#C7C2B5]" aria-hidden="true" />
            Uang Keluar
          </span>
        </div>
      </div>

      {/* Selected month readout */}
      {selected && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F6F6F3] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#14171A]">
            {formatMonthID(selected.monthKey)}
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="text-[#5A6169]">
              Masuk:{' '}
              <strong className="num-tabular font-semibold text-[#157347]">
                {formatRp(selected.income)}
              </strong>
            </span>
            <span className="text-[#5A6169]">
              Keluar:{' '}
              <strong className="num-tabular font-semibold text-[#14171A]">
                {formatRp(selected.expense)}
              </strong>
            </span>
            <span className="text-[#5A6169]">
              Selisih Kas:{' '}
              <strong
                className={`num-tabular font-semibold ${
                  selected.net >= 0 ? 'text-[#0F5C4D]' : 'text-[#B42318]'
                }`}
              >
                {formatRp(selected.net)}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Clean SVG / Flex Bars */}
      <p className="num-tabular mt-4 border-b border-dashed border-line-strong pb-1 text-xs text-ink-muted">
        Batang tertinggi: {formatRpCompact(Math.max(0, ...data.flatMap((d) => [d.income, d.expense])))}
      </p>
      <div className="mt-2 grid grid-cols-6 items-end gap-2 sm:gap-4" role="group" aria-label="Grafik arus kas 6 bulan">
        {data.map((point, idx) => {
          const incomePct = Math.round((point.income / maxVal) * 100);
          const expensePct = Math.round((point.expense / maxVal) * 100);
          const isSelected = idx === activeIdx;

          return (
            <button
              key={point.monthKey}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className={`group flex flex-col items-center rounded-lg px-1 py-2 transition-colors ${
                isSelected ? 'bg-[#F0EFE9]/75' : 'hover:bg-[#F6F6F3]'
              }`}
              aria-label={`${formatMonthID(point.monthKey)}: Masuk ${formatRp(point.income)}, Keluar ${formatRp(point.expense)}`}
            >
              <span className="num-tabular mb-2 hidden text-xs text-[#5F6772] sm:block">
                {point.income > 0 ? formatRpCompact(point.income) : '—'}
              </span>
              <div className="flex h-36 w-full max-w-[54px] items-end justify-center gap-1.5 sm:h-40">
                <div
                  className={`batang-tumbuh w-1/2 origin-bottom rounded-t-[3px] transition-opacity ${
                    isSelected ? 'bg-[#0F5C4D]' : 'bg-[#0F5C4D]/70 group-hover:bg-[#0F5C4D]'
                  }`}
                  style={{ height: `${point.income > 0 ? Math.max(4, incomePct) : 2}%` }}
                />
                <div
                  className={`batang-tumbuh w-1/2 origin-bottom rounded-t-[3px] transition-opacity ${
                    isSelected ? 'bg-[#9E998B]' : 'bg-[#D3D0C5] group-hover:bg-[#9E998B]'
                  }`}
                  style={{ height: `${point.expense > 0 ? Math.max(4, expensePct) : 2}%` }}
                />
              </div>
              <span
                className={`mt-2.5 text-xs ${
                  isSelected ? 'font-semibold text-[#14171A]' : 'text-[#5A6169]'
                }`}
              >
                {formatMonthShortID(point.monthKey)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
