import { useState } from 'react';
import { Archive, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { useDebts } from '../context/BookkeepingContext';
import { DebtDirection, DebtItem } from '../types/bookkeeping';
import {
  daysFromToday,
  formatDateID,
  formatRp,
  getDebtPaidAmount,
  isDebtActive,
} from '../utils/format';
import { hasLinkedTransactionsForDebt } from '../domain/bookkeeping/validators';
import { ConfirmDialog } from './ConfirmDialog';
import { DebtFormModal } from './debts/DebtFormModal';
import { DebtPaymentModal } from './debts/DebtPaymentModal';

type DebtTab = 'piutang' | 'hutang' | 'lunas' | 'arsip';

export function DebtsView({ embedded = false }: { embedded?: boolean }) {
  const { debts, accounts, transactions, addDebt, recordDebtPayment, cancelDebt, deleteDebt } =
    useDebts();

  const [tab, setTab] = useState<DebtTab>('piutang');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addDirection, setAddDirection] = useState<DebtDirection>('piutang');
  const [payTarget, setPayTarget] = useState<DebtItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{ debt: DebtItem; mode: 'archive' | 'delete' } | null>(
    null
  );

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name || '-';

  const openPiutang = debts.filter(
    (d) => isDebtActive(d) && d.direction === 'piutang' && d.totalAmount - getDebtPaidAmount(d.payments) > 0
  );
  const openHutang = debts.filter(
    (d) => isDebtActive(d) && d.direction === 'hutang' && d.totalAmount - getDebtPaidAmount(d.payments) > 0
  );
  const settled = debts.filter(
    (d) => isDebtActive(d) && d.totalAmount - getDebtPaidAmount(d.payments) <= 0
  );
  const archived = debts.filter((d) => !isDebtActive(d));

  const totalPiutang = openPiutang.reduce(
    (s, d) => s + (d.totalAmount - getDebtPaidAmount(d.payments)),
    0
  );
  const totalHutang = openHutang.reduce(
    (s, d) => s + (d.totalAmount - getDebtPaidAmount(d.payments)),
    0
  );
  const overdueCount = [...openPiutang, ...openHutang].filter(
    (d) => daysFromToday(d.dueDate) < 0
  ).length;

  const activeList = (
    tab === 'piutang' ? openPiutang : tab === 'hutang' ? openHutang : tab === 'lunas' ? settled : archived
  ).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const hasLinks = (debt: DebtItem) =>
    hasLinkedTransactionsForDebt(debt.id, {
      businessName: '',
      accounts,
      transactions,
      debts,
      inventory: [],
      fixedAssets: [],
      reconciliations: [],
      closedMonths: [],
      contacts: [],
      usingSampleData: false,
    });

  return (
    <div className="space-y-6">
      {!embedded && (
        <section className="overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
          <div className="grid divide-y divide-[#E4E2DA] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs font-medium text-[#5A6169]">Belum Dibayar Pelanggan</p>
              <p className="num-tabular mt-2 text-2xl font-semibold text-[#157347]">
                {formatRp(totalPiutang)}
              </p>
              <p className="mt-1 text-xs text-[#5A6169]">{openPiutang.length} aktif</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#5A6169]">Tagihan Usaha</p>
              <p className="num-tabular mt-2 text-2xl font-semibold text-[#B42318]">
                {formatRp(totalHutang)}
              </p>
              <p className="mt-1 text-xs text-[#5A6169]">{openHutang.length} aktif</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#5A6169]">Lewat Jatuh Tempo</p>
              <p
                className={`num-tabular mt-2 text-2xl font-semibold ${
                  overdueCount > 0 ? 'text-[#B42318]' : 'text-[#14171A]'
                }`}
              >
                {overdueCount}
              </p>
              <p className="mt-1 text-xs text-[#5A6169]">Perlu ditindaklanjuti</p>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="no-scrollbar flex gap-1 overflow-x-auto rounded-lg bg-[#E9E7DF] p-1"
          role="tablist"
          aria-label="Filter daftar hutang dan piutang"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'piutang'}
            onClick={() => setTab('piutang')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'piutang'
                ? 'bg-white text-[#14171A] shadow-sm'
                : 'text-[#5A6169] hover:text-[#14171A]'
            }`}
          >
            Piutang ({openPiutang.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'hutang'}
            onClick={() => setTab('hutang')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'hutang'
                ? 'bg-white text-[#14171A] shadow-sm'
                : 'text-[#5A6169] hover:text-[#14171A]'
            }`}
          >
            Hutang Usaha ({openHutang.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lunas'}
            onClick={() => setTab('lunas')}
            className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'lunas'
                ? 'bg-white text-[#14171A] shadow-sm'
                : 'text-[#5A6169] hover:text-[#14171A]'
            }`}
          >
            Lunas ({settled.length})
          </button>
          {archived.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'arsip'}
              onClick={() => setTab('arsip')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                tab === 'arsip'
                  ? 'bg-white text-[#14171A] shadow-sm'
                  : 'text-[#5A6169] hover:text-[#14171A]'
              }`}
            >
              Arsip ({archived.length})
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setAddDirection(tab === 'hutang' ? 'hutang' : 'piutang');
            setShowAdd(true);
          }}
          className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B473B]"
        >
          <Plus className="h-4 w-4" />
          Catat {tab === 'hutang' ? 'Hutang Usaha' : 'Piutang / Hutang'}
        </button>
      </div>

      <div className="divide-y divide-[#E4E2DA] overflow-hidden rounded-xl border border-[#E4E2DA] bg-white">
        {activeList.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#14171A]">
              {tab === 'piutang'
                ? 'Tidak ada pelanggan yang masih menunggak'
                : tab === 'hutang'
                  ? 'Tidak ada hutang usaha yang belum dibayar'
                  : tab === 'lunas'
                    ? 'Belum ada riwayat tagihan yang lunas'
                    : 'Belum ada catatan yang diarsipkan'}
            </p>
            <p className="mt-1 text-xs text-[#5A6169]">
              Saat Anda mencatat cicilan atau pelunasan di sini, saldo kas &amp; Riwayat akan terisi otomatis.
            </p>
          </div>
        ) : (
          activeList.map((debt) => {
            const paid = getDebtPaidAmount(debt.payments);
            const remaining = Math.max(0, debt.totalAmount - paid);
            const progress =
              debt.totalAmount > 0 ? Math.min(100, Math.round((paid / debt.totalAmount) * 100)) : 100;
            const diff = daysFromToday(debt.dueDate);
            const isArchived = !isDebtActive(debt);
            const isSettled = !isArchived && remaining === 0;
            const expanded = expandedId === debt.id;
            const linked = hasLinks(debt);

            const statusText = isArchived
              ? 'Diarsipkan'
              : isSettled
                ? 'Lunas'
                : diff < 0
                  ? `Lewat ${Math.abs(diff)} hari`
                  : diff === 0
                    ? 'Jatuh tempo hari ini'
                    : `Jatuh tempo ${diff} hari lagi`;
            const statusTone = isArchived
              ? 'text-[#5F6772]'
              : isSettled
                ? 'text-[#157347]'
                : diff < 0
                  ? 'text-[#B42318]'
                  : diff <= 7
                    ? 'text-[#B45309]'
                    : 'text-[#5A6169]';

            return (
              <div key={debt.id} className={`p-5 ${isArchived ? 'opacity-70' : ''}`}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#5A6169]">
                      {debt.direction === 'piutang' ? 'Piutang Pelanggan' : 'Hutang Usaha'} ·{' '}
                      <span className={`font-semibold ${statusTone}`}>{statusText}</span>
                      {debt.reference ? ` · ${debt.reference}` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#14171A]">
                      {debt.counterparty}
                    </h3>
                    <p className="text-sm text-[#5A6169]">{debt.title}</p>
                    {debt.note && <p className="mt-1 text-xs text-[#5F6772]">{debt.note}</p>}
                    {isArchived && debt.cancelReason && (
                      <p className="mt-1 text-xs font-medium text-[#5F6772]">
                        Alasan arsip: {debt.cancelReason}
                      </p>
                    )}

                    <div className="mt-3 max-w-md">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F0EFE9]">
                        <div
                          className={`h-full rounded-full ${
                            isArchived ? 'bg-[#9CA3AF]' : isSettled ? 'bg-[#157347]' : 'bg-[#0F5C4D]'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-[#5A6169]">
                        Sudah dibayar{' '}
                        <span className="num-tabular font-medium text-[#14171A]">
                          {formatRp(paid)}
                        </span>{' '}
                        dari{' '}
                        <span className="num-tabular font-medium text-[#14171A]">
                          {formatRp(debt.totalAmount)}
                        </span>{' '}
                        · Jatuh tempo {formatDateID(debt.dueDate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-[#5A6169]">
                        {isSettled || isArchived ? 'Total Nilai' : 'Sisa Tagihan'}
                      </p>
                      <p className="num-tabular text-lg font-semibold text-[#14171A]">
                        {formatRp(isSettled || isArchived ? debt.totalAmount : remaining)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isSettled && !isArchived && (
                        <button
                          type="button"
                          onClick={() => setPayTarget(debt)}
                          className="whitespace-nowrap rounded-lg bg-[#0F5C4D] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B473B]"
                        >
                          {debt.direction === 'piutang' ? 'Catat Pembayaran' : 'Bayar / Cicil'}
                        </button>
                      )}
                      {debt.payments.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : debt.id)}
                          className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg border border-[#D3D0C5] px-3 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F6F6F3]"
                        >
                          Cicilan ({debt.payments.length})
                          {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionTarget({ debt, mode: linked ? 'archive' : 'delete' })
                          }
                          aria-label={
                            linked
                              ? `Arsipkan catatan ${debt.counterparty}`
                              : `Hapus catatan ${debt.counterparty}`
                          }
                          title={linked ? 'Arsipkan catatan (ada riwayat bayar)' : 'Hapus catatan'}
                          className="rounded-lg p-2 text-[#5F6772] transition-colors hover:bg-[#FEF2F2] hover:text-[#B42318]"
                        >
                          {linked ? <Archive className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {expanded && debt.payments.length > 0 && (
                  <div className="mt-4 border-t border-[#E4E2DA] pt-3">
                    <p className="mb-2 text-xs font-semibold text-[#5A6169]">Riwayat Pembayaran</p>
                    <ul className="divide-y divide-[#F0EFE9] text-xs">
                      {debt.payments.map((p) => (
                        <li
                          key={p.id}
                          className={`flex items-center justify-between gap-4 py-2 ${
                            p.voided ? 'opacity-50 line-through' : ''
                          }`}
                        >
                          <span className="text-[#5A6169]">
                            <span className="num-tabular">{formatDateID(p.date)}</span> ·{' '}
                            {accountName(p.accountId)}
                            {p.note ? ` · ${p.note}` : ''}
                            {p.voided ? ' (Dibatalkan)' : ''}
                          </span>
                          <span className="num-tabular font-semibold text-[#14171A]">
                            {formatRp(p.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <DebtFormModal
        open={showAdd}
        initialDirection={addDirection}
        accounts={accounts}
        onClose={() => setShowAdd(false)}
        onSubmit={addDebt}
      />

      <DebtPaymentModal
        target={payTarget}
        accounts={accounts}
        onClose={() => setPayTarget(null)}
        onSubmit={recordDebtPayment}
      />

      <ConfirmDialog
        open={!!actionTarget}
        title={
          actionTarget?.mode === 'archive'
            ? 'Arsipkan Catatan Tagihan?'
            : 'Hapus Catatan Tagihan?'
        }
        description={
          actionTarget?.mode === 'archive'
            ? `"${actionTarget?.debt.title}" sudah memiliki riwayat pembayaran sehingga akan diarsipkan agar jejak audit dan saldo kas tetap konsisten.`
            : `"${actionTarget?.debt.title}" belum memiliki pembayaran dan akan dihapus dari daftar hutang/piutang.`
        }
        confirmLabel={actionTarget?.mode === 'archive' ? 'Arsipkan' : 'Hapus Catatan'}
        destructive={actionTarget?.mode === 'delete'}
        onConfirm={() => {
          if (actionTarget) {
            if (actionTarget.mode === 'archive') {
              cancelDebt(actionTarget.debt.id, 'Diarsipkan dari daftar hutang/piutang');
            } else {
              deleteDebt(actionTarget.debt.id);
            }
          }
          setActionTarget(null);
        }}
        onCancel={() => setActionTarget(null)}
      />
    </div>
  );
}
