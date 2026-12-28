import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { formatRp, isActiveRecord } from '../utils/format';
import { AppSubTab, ViewTab } from '../types/bookkeeping';
import { DebtsView } from './DebtsView';
import { InfoHint } from './InfoHint';
import { InventorySection } from './assets/InventorySection';
import { FixedAssetsSection } from './assets/FixedAssetsSection';
import { AccountsSection } from './assets/AccountsSection';
import { ContactsSection } from './assets/ContactsSection';

export type AssetTab = 'stok' | 'peralatan' | 'hutang' | 'kontak' | 'akun';

interface AssetsViewProps {
  /** Bagian yang ditampilkan. Dulu berupa sub-tab, kini tiap bagian punya menu sendiri. */
  section: AssetTab;
  onNavigate: (tab: ViewTab, subTab?: AppSubTab) => void;
}

const ADD_LABEL: Record<Exclude<AssetTab, 'hutang'>, string> = {
  stok: 'Tambah Stok',
  peralatan: 'Tambah Peralatan',
  kontak: 'Tambah Pelanggan / Pemasok',
  akun: 'Tambah Kas / Rekening',
};

function Stat({
  label,
  value,
  note,
  hint,
}: {
  label: string;
  value: string;
  note?: string;
  hint?: { title: string; description: string };
}) {
  return (
    <div className="min-w-0 p-3.5 sm:p-5">
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-medium text-[#5A6169]">{label}</span>
        {hint && <InfoHint title={hint.title} description={hint.description} />}
      </div>
      <p className="num-tabular mt-1 break-words text-lg font-semibold text-ink sm:text-xl">{value}</p>
      {note && <p className="mt-1 text-xs text-[#5A6169]">{note}</p>}
    </div>
  );
}

export function AssetsView({ section, onNavigate }: AssetsViewProps) {
  const { state } = useBookkeeping();
  const derived = useBookkeepingDerived();

  const [invAddTrigger, setInvAddTrigger] = useState(0);
  const [assetAddTrigger, setAssetAddTrigger] = useState(0);
  const [contactAddTrigger, setContactAddTrigger] = useState(0);
  const [accAddTrigger, setAccAddTrigger] = useState(0);

  const handleAdd = () => {
    if (section === 'stok') setInvAddTrigger((n) => n + 1);
    else if (section === 'peralatan') setAssetAddTrigger((n) => n + 1);
    else if (section === 'kontak') setContactAddTrigger((n) => n + 1);
    else if (section === 'akun') setAccAddTrigger((n) => n + 1);
  };

  return (
    <div className="space-y-5">
      {section !== 'kontak' && section !== 'hutang' && (
        <section className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
          <div className={`grid divide-x divide-line ${section === 'akun' ? 'sm:grid-cols-2' : 'grid-cols-2'}`}>
            {section === 'stok' && (
              <>
                <Stat
                  label="Stok (Harga Modal)"
                  value={formatRp(derived.totalInventoryValue)}
                  note={`${state.inventory.filter(isActiveRecord).length} jenis`}
                  hint={{
                    title: 'Stok Barang & Bahan',
                    description: 'Dihitung berdasarkan harga modal beli agar nilai kekayaan usaha tetap jujur.',
                  }}
                />
                <Stat
                  label="Perlu Diisi Ulang"
                  value={`${derived.lowStockCount} item`}
                  note={derived.lowStockCount > 0 ? 'Stok sudah di batas minimum' : 'Semua stok aman'}
                />
              </>
            )}
            {section === 'peralatan' && (
              <>
                <Stat
                  label="Peralatan (Nilai Perolehan)"
                  value={formatRp(derived.totalFixedAssetsValue)}
                  note={`${state.fixedAssets.filter((a) => isActiveRecord(a) && a.condition !== 'Tidak Aktif').length} alat aktif`}
                />
                <Stat
                  label="Perlu Servis"
                  value={`${state.fixedAssets.filter((a) => isActiveRecord(a) && a.condition === 'Perlu Servis').length} alat`}
                />
              </>
            )}
            {section === 'akun' && (
              <>
                <Stat
                  label="Uang Siap Pakai"
                  value={formatRp(derived.totalCash)}
                  note={`${state.accounts.length} kas / rekening`}
                  hint={{
                    title: 'Uang Siap Pakai',
                    description: 'Saldo gabungan kas tunai, rekening bank, dan e-wallet.',
                  }}
                />
              </>
            )}
          </div>
        </section>
      )}

      {section !== 'hutang' && (
        <div className="sm:flex sm:justify-end">
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            {ADD_LABEL[section]}
          </button>
        </div>
      )}

      {section === 'hutang' && <DebtsView />}
      {section === 'stok' && <InventorySection addTrigger={invAddTrigger} />}
      {section === 'peralatan' && <FixedAssetsSection addTrigger={assetAddTrigger} />}
      {section === 'kontak' && <ContactsSection addTrigger={contactAddTrigger} onOpenDebts={() => onNavigate('tagihan')} />}
      {section === 'akun' && <AccountsSection addTrigger={accAddTrigger} onReconcile={() => onNavigate('laporan', 'rekonsiliasi')} />}
    </div>
  );
}
