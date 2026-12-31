import {
  ChevronRight,
  Coins,
  FileBarChart2,
  Lock,
  Receipt,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { useLock } from '../context/LockContext';
import { ViewTab } from '../types/bookkeeping';
import { daysFromToday, formatDateID, formatTimeID, toDateInputValue } from '../utils/format';
import { needsBackupReminder } from '../utils/analytics';

interface MenuViewProps {
  onNavigate: (tab: ViewTab) => void;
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

  const groups: {
    title: string;
    items: {
      id: string;
      label: string;
      icon: typeof Receipt;
      badge?: number;
      description?: string;
      status?: string;
      statusWarn?: boolean;
      onClick: () => void;
    }[];
  }[] = [
    {
      title: 'Front Line / Area Kerja',
      items: [
        {
          id: 'emas',
          label: 'Beli Emas',
          icon: Coins,
          description: 'Catat pembelian emas dari konsumen',
          onClick: () => onNavigate('emas'),
        },
      ],
    },
    {
      title: 'Back Office',
      items: [
        {
          id: 'tagihan',
          label: 'Hutang & Piutang',
          icon: Receipt,
          description: 'Pantau pembayaran pelanggan dan kewajiban ke pemasok',
          badge: derived.dueDebtsCount || undefined,
          onClick: () => onNavigate('tagihan'),
        },
        {
          id: 'kontak',
          label: 'Pelanggan & Pemasok',
          icon: Users,
          description: 'Kelola kontak dan riwayat transaksi',
          onClick: () => onNavigate('kontak'),
        },
        {
          id: 'kas',
          label: 'Kas & Rekening',
          icon: Wallet,
          description: 'Kelola uang tunai, bank, QRIS, dan e-wallet',
          onClick: () => onNavigate('kas'),
        },
        {
          id: 'peralatan',
          label: 'Peralatan Usaha',
          icon: Wrench,
          description: 'Catat alat kerja dan nilai perolehannya',
          onClick: () => onNavigate('peralatan'),
        },
      ],
    },
    {
      title: 'Eksekutif',
      items: [
        {
          id: 'laporan',
          label: 'Laporan',
          icon: FileBarChart2,
          description: 'Tinjau hasil usaha, rekonsiliasi, dan tutup buku',
          onClick: () => onNavigate('laporan'),
        },
      ],
    },
    {
      title: 'Pengaturan & Keamanan',
      items: [
        {
          id: 'pengaturan',
          label: 'Pengaturan & Cadangan',
          icon: Settings,
          description: 'Simpan cadangan, gabungkan data, atau pulihkan buku',
          status: cadanganStatus,
          statusWarn: needsBackup,
          onClick: onOpenSettings,
        },
        ...(pinEnabled
          ? [
              {
                id: 'kunci',
                label: 'Kunci Aplikasi Sekarang',
                icon: Lock,
                description: 'Lindungi data saat perangkat ditinggalkan',
                onClick: lockNow,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.title}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{group.title}</h2>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-surface-muted"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{item.label}</span>
                      {item.description ? <span className="mt-0.5 block text-xs leading-snug text-ink-muted">{item.description}</span> : null}
                      {item.status ? (
                        <span
                          className={`mt-0.5 block text-xs leading-snug ${
                            item.statusWarn ? 'font-medium text-warning' : 'text-ink-muted'
                          }`}
                        >
                          {item.status}
                        </span>
                      ) : null}
                    </span>
                    {item.badge ? (
                      <span className="num-tabular rounded-full bg-[#FEF6E7] px-2 py-0.5 text-xs font-semibold text-[#92400E]">
                        {item.badge}
                      </span>
                    ) : null}
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
