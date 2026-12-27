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
import { useBookkeepingDerived } from '../context/BookkeepingContext';
import { useLock } from '../context/LockContext';
import { ViewTab } from '../types/bookkeeping';

interface MenuViewProps {
  onNavigate: (tab: ViewTab) => void;
  onOpenSettings: () => void;
}

export function MenuView({ onNavigate, onOpenSettings }: MenuViewProps) {
  const derived = useBookkeepingDerived();
  const { pinEnabled, lockNow } = useLock();

  const groups: {
    title: string;
    items: {
      id: string;
      label: string;
      desc: string;
      icon: typeof Receipt;
      badge?: number;
      onClick: () => void;
    }[];
  }[] = [
    {
      title: 'Toko',
      items: [
        {
          id: 'emas',
          label: 'Buyback Emas',
          desc: 'Beli dari konsumen, simpan, jual ke pengepul',
          icon: Coins,
          onClick: () => onNavigate('emas'),
        },
        {
          id: 'tagihan',
          label: 'Tagihan (Piutang & Hutang)',
          desc: 'Uang pelanggan yang belum dibayar dan tagihan supplier',
          icon: Receipt,
          badge: derived.dueDebtsCount,
          onClick: () => onNavigate('tagihan'),
        },
        {
          id: 'kontak',
          label: 'Pelanggan & Supplier',
          desc: 'Buku kontak untuk saran otomatis saat mencatat',
          icon: Users,
          onClick: () => onNavigate('kontak'),
        },
      ],
    },
    {
      title: 'Keuangan',
      items: [
        {
          id: 'laporan',
          label: 'Laporan',
          desc: 'Ringkasan bulanan, margin, cocokkan kas, tutup buku',
          icon: FileBarChart2,
          onClick: () => onNavigate('laporan'),
        },
        {
          id: 'kas',
          label: 'Kas & Rekening',
          desc: 'Laci tunai, rekening bank, dan saldo QRIS / e-wallet',
          icon: Wallet,
          onClick: () => onNavigate('kas'),
        },
        {
          id: 'peralatan',
          label: 'Peralatan Usaha',
          desc: 'Alat kerja dan nilai perolehannya',
          icon: Wrench,
          onClick: () => onNavigate('peralatan'),
        },
      ],
    },
    {
      title: 'Sistem',
      items: [
        {
          id: 'pengaturan',
          label: 'Pengaturan & Cadangan',
          desc: 'Nama usaha, cadangan data, PIN, reset buku',
          icon: Settings,
          onClick: onOpenSettings,
        },
        ...(pinEnabled
          ? [
              {
                id: 'kunci',
                label: 'Kunci Aplikasi Sekarang',
                desc: 'Minta PIN lagi sebelum aplikasi bisa dibuka',
                icon: Lock,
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
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#5A6169]">{group.title}</h2>
          <ul className="mt-2 divide-y divide-[#E4E2DA] overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-[#FAF9F6]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EDF5F3] text-[#0F5C4D]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#14171A]">{item.label}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-[#5A6169]">{item.desc}</span>
                    </span>
                    {item.badge ? (
                      <span className="num-tabular rounded-full bg-[#FEF6E7] px-2 py-0.5 text-xs font-semibold text-[#92400E]">
                        {item.badge}
                      </span>
                    ) : null}
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#5A6169]" />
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
