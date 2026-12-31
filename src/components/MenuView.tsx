import type { ReactNode } from 'react';
import {
  Coins,
  FileBarChart2,
  Lock,
  Package,
  Receipt,
  Scale,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { useLock } from '../context/LockContext';
import { AppSubTab, ViewTab } from '../types/bookkeeping';
import {
  daysFromToday,
  formatDateID,
  formatMonthID,
  formatRp,
  formatTimeID,
  monthKeyOf,
  toDateInputValue,
} from '../utils/format';
import { getMonthlySummary, needsBackupReminder } from '../utils/analytics';
import { HubTile } from './HubTile';
import { getHeldGoldValue } from '../domain/bookkeeping/gold';

interface MenuViewProps {
  onNavigate: (tab: ViewTab, subTab?: AppSubTab) => void;
  onOpenSettings: () => void;
}

function backupStatusLine(lastBackupAt: string | null, needsBackup: boolean): string {
  if (!lastBackupAt) {
    return needsBackup ? 'Belum pernah dicadangkan' : 'Belum ada cadangan';
  }
  // Selisih hari kalender, bukan kelipatan 24 jam: cadangan semalam bukan "hari ini".
  const day = toDateInputValue(new Date(lastBackupAt));
  const days = -daysFromToday(day);
  if (days <= 0) {
    const jam = formatTimeID(lastBackupAt);
    return jam ? `Terakhir: hari ini ${jam}` : 'Terakhir: hari ini';
  }
  if (days < 30) return `Terakhir: ${days} hari lalu`;
  return `Terakhir: ${formatDateID(day)}`;
}

export function MenuView({ onNavigate, onOpenSettings }: MenuViewProps) {
  const derived = useBookkeepingDerived();
  const { lastBackupAt, state } = useBookkeeping();
  const { pinEnabled, lockNow } = useLock();
  const lastBackupDay = lastBackupAt ? toDateInputValue(new Date(lastBackupAt)) : null;
  const needsBackup = needsBackupReminder(state, lastBackupDay);
  const cadanganStatus = backupStatusLine(lastBackupAt, needsBackup);

  const thisMonth = monthKeyOf(toDateInputValue());
  const summary = getMonthlySummary(state, thisMonth);
  const heldGold = getHeldGoldValue(state);

  return (
    <div className="space-y-6">
      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3 sm:p-4">
          <p className="text-xs font-medium text-ink-muted">Uang Siap Pakai</p>
          <p className="num-tabular mt-1 break-words text-lg font-semibold text-ink sm:text-2xl">
            {formatRp(derived.totalCash)}
          </p>
          {heldGold > 0 && (
            <p className="num-tabular mt-0.5 text-xs text-ink-muted">
              Belum termasuk emas disimpan: {formatRp(heldGold)}
            </p>
          )}
        </div>
        <div className="min-w-0 rounded-xl border border-line bg-surface p-3 sm:p-4">
          <p className="text-xs font-medium text-ink-muted">Selisih Kas {formatMonthID(thisMonth).split(' ')[0]}</p>
          <p
            className={`num-tabular mt-1 break-words text-lg font-semibold sm:text-2xl ${
              summary.cashSurplus >= 0 ? 'text-accent' : 'text-negative'
            }`}
          >
            {formatRp(summary.cashSurplus)}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Tidak termasuk Beli/Jual Emas</p>
        </div>
      </section>

      <HubSection title="Barang & Hubungan">
        <HubTile label="Stok" icon={Package} badge={derived.lowStockCount} onClick={() => onNavigate('stok')} />
        <HubTile label="Pelanggan & Pemasok" icon={Users} onClick={() => onNavigate('kontak')} />
        <HubTile label="Peralatan Usaha" icon={Wrench} onClick={() => onNavigate('peralatan')} />
      </HubSection>

      <HubSection title="Keuangan">
        <HubTile label="Kas & Rekening" icon={Wallet} onClick={() => onNavigate('kas')} />
        <HubTile label="Hutang & Piutang" icon={Receipt} badge={derived.dueDebtsCount} onClick={() => onNavigate('tagihan')} />
        <HubTile label="Beli Emas" icon={Coins} onClick={() => onNavigate('emas')} />
        <HubTile label="Cocokkan Kas" icon={Scale} onClick={() => onNavigate('laporan', 'rekonsiliasi')} />
        <HubTile label="Laporan & Tutup Buku" icon={FileBarChart2} onClick={() => onNavigate('laporan')} />
      </HubSection>

      <HubSection title="Pengaturan & Keamanan">
        <HubTile
          label="Pengaturan & Cadangan"
          icon={Settings}
          hint={cadanganStatus}
          hintWarn={needsBackup}
          onClick={onOpenSettings}
        />
        {pinEnabled && <HubTile label="Kunci Aplikasi" icon={Lock} onClick={lockNow} />}
      </HubSection>
    </div>
  );
}

function HubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h2>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">{children}</div>
    </section>
  );
}
