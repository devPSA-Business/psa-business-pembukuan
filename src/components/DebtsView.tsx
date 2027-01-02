import { useState } from 'react';
import { Archive, ChevronDown, ChevronUp, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useBookkeeping, useBookkeepingDerived, useDebts } from '../context/BookkeepingContext';
import { getContactSuggestions } from '../utils/contacts';
import { DebtDirection, DebtItem } from '../types/bookkeeping';
import {
  daysFromToday,
  formatDateID,
  formatRp,
  getDebtPaidAmount,
  isDebtActive,
} from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { DebtFormModal } from './debts/DebtFormModal';
import { DebtCorrectionModal } from './debts/DebtCorrectionModal';
import { DebtPaymentModal } from './debts/DebtPaymentModal';

type DebtTab = 'piutang' | 'hutang' | 'lunas' | 'arsip';

export function DebtsView({ embedded = false }: { embedded?: boolean }) {
  const { debts, accounts, transactions, addDebt, recordDebtPayment, correctDebt, cancelDebt, deleteDebt } =
    useDebts();

  const [tab, setTab] = useState<DebtTab>('piutang');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addDirection, setAddDirection] = useState<DebtDirection>('piutang');
  const [payTarget, setPayTarget] = useState<DebtItem | null>(null);
  const [editTarget, setEditTarget] = useState<DebtItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{ debt: DebtItem; mode: 'archive' | 'delete' } | null>(
    null
  );

  const { state } = useBookkeeping();
  const { accountBalances } = useBookkeepingDerived();
  const contactSuggestions = getContactSuggestions(state);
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
  const archived = debts.filter((d) => !d.deletedAt && !isDebtActive(d));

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
    debt.payments.length > 0 || transactions.some((t) => t.debtId === debt.id);

  return (
    <div className="space-y-6">
      {!embedded && (
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="grid grid-cols-2 divide-x divide-line sm:grid-cols-3">
            <div className="min-w-0 p-3.5 sm:p-5">
              <p className="text-xs font-medium text-ink-muted">Piutang ({openPiutang.length})</p>
              <p className="num-tabular mt-1 break-words text-lg font-semibold text-positive sm:text-2xl">
                {formatRp(totalPiutang)}
              </p>
            </div>
            <div className="min-w-0 p-3.5 sm:p-5">
              <p className="text-xs font-medium text-ink-muted">Utang ({openHutang.length})</p>
              <p className="num-tabular mt-1 break-words text-lg font-semibold text-negative sm:text-2xl">
                {formatRp(totalHutang)}
              </p>
            </div>
            <div className="col-span-2 flex items-center justify-between border-t border-line px-3.5 py-2.5 text-xs sm:col-span-1 sm:block sm:border-t-0 sm:p-5">
              <span className="font-medium text-ink-muted">
                Lunas: <strong className="num-tabular text-ink">{settled.length}</strong>
              </span>
              <span
                className={`num-tabular font-semibold sm:mt-1.5 sm:block sm:text-base ${
                  overdueCount > 0 ? 'text-negative' : 'text-ink-muted'
                }`}
              >
                {overdueCount > 0 ? `${overdueCount} lewat tempo` : 'Tidak ada yang telat'}
              </span>
            </div>
          </div>
        </section>
      )}

      <div className="sm:flex sm:justify-end">
        <button
          type="button"
          onClick={() => {
            setAddDirection(tab === 'hutang' ? 'hutang' : 'piutang');
            setShowAdd(true);
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          Catat {tab === 'hutang' ? 'Utang' : 'Piutang / Utang'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-muted p-1 sm:w-auto"
          role="tablist"
          aria-label="Filter daftar tagihan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'piutang'}
            onClick={() => setTab('piutang')}
            className={`rounded-md px-1.5 py-2 text-xs font-medium transition-colors ${
              tab === 'piutang'
                ? 'bg-white text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Piutang ({openPiutang.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'hutang'}
            onClick={() => setTab('hutang')}
            className={`rounded-md px-1.5 py-2 text-xs font-medium transition-colors ${
              tab === 'hutang'
                ? 'bg-white text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Utang ({openHutang.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lunas'}
            onClick={() => setTab('lunas')}
            className={`rounded-md px-1.5 py-2 text-xs font-medium transition-colors ${
              tab === 'lunas'
                ? 'bg-white text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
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
              className={`rounded-md px-1.5 py-2 text-xs font-medium transition-colors ${
                tab === 'arsip'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Arsip ({archived.length})
            </button>
          )}
        </div>

      </div>

      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {activeList.length === 0 ? (
          <EmptyState
            icon={NotebookPen}
            title={
              tab === 'piutang'
                ? 'Tidak ada pelanggan yang masih menunggak'
                : tab === 'hutang'
                  ? 'Tidak ada utang yang belum dibayar'
                  : tab === 'lunas'
                    ? 'Belum ada riwayat tagihan yang lunas'
                    : 'Belum ada catatan yang diarsipkan'
            }
            hint="Saat Anda mencatat cicilan atau pelunasan di sini, saldo kas & Riwayat akan terisi otomatis."
            action={
              tab === 'piutang' || tab === 'hutang'
                ? {
                    label: tab === 'hutang' ? 'Tambah Utang' : 'Tambah Piutang',
                    onClick: () => {
                      setAddDirection(tab);
                      setShowAdd(true);
                    },
                  }
                : undefined
            }
          />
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
                ? 'text-positive'
                : diff < 0
                  ? 'text-negative'
                  : diff <= 7
                    ? 'text-warning'
                    : 'text-ink-muted';

            return (
              <div key={debt.id} className={`p-5 ${isArchived ? 'opacity-70' : ''}`}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink-muted">
                      {debt.direction === 'piutang' ? 'Piutang Pelanggan' : 'Utang'} ·{' '}
                      <span className={`font-semibold ${statusTone}`}>{statusText}</span>
                      {debt.reference ? ` · ${debt.reference}` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-ink">
                      {debt.counterparty}
                    </h3>
                    <p className="text-sm text-ink-muted">{debt.title}</p>
                    {debt.note && <p className="mt-1 text-xs text-[#5F6772]">{debt.note}</p>}
                    {isArchived && debt.cancelReason && (
                      <p className="mt-1 text-xs font-medium text-[#5F6772]">
                        Alasan arsip: {debt.cancelReason}
                      </p>
                    )}

                    <div className="mt-3 max-w-md">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            isArchived ? 'bg-[#9CA3AF]' : isSettled ? 'bg-positive' : 'bg-accent'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-ink-muted">
                        Sudah dibayar{' '}
                        <span className="num-tabular font-medium text-ink">
                          {formatRp(paid)}
                        </span>{' '}
                        dari{' '}
                        <span className="num-tabular font-medium text-ink">
                          {formatRp(debt.totalAmount)}
                        </span>{' '}
                        · Jatuh tempo {formatDateID(debt.dueDate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
                    <div className="sm:text-right">
                      <p className="text-xs text-ink-muted">
                        {isSettled || isArchived ? 'Total Nilai' : 'Sisa Tagihan'}
                      </p>
                      <p className="num-tabular text-lg font-semibold text-ink">
                        {formatRp(isSettled || isArchived ? debt.totalAmount : remaining)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isSettled && !isArchived && (
                        <button
                          type="button"
                          onClick={() => setPayTarget(debt)}
                          className="whitespace-nowrap rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
                        >
                          {debt.direction === 'piutang' ? 'Catat Pembayaran' : 'Bayar / Cicil'}
                        </button>
                      )}
                      {debt.payments.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : debt.id)}
                          className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg border border-line-strong px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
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
                          onClick={() => setEditTarget(debt)}
                          className="rounded-lg border border-line-strong px-3 py-2 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          Koreksi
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
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-[#FEF2F2] hover:text-negative"
                        >
                          {linked ? <Archive className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                          {linked ? 'Arsip' : 'Hapus'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {expanded && debt.payments.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="mb-2 text-xs font-semibold text-ink-muted">Riwayat Pembayaran</p>
                    <ul className="divide-y divide-surface-muted text-xs">
                      {debt.payments.map((p) => (
                        <li
                          key={p.id}
                          className={`flex items-center justify-between gap-4 py-2 ${
                            p.voided ? 'opacity-50 line-through' : ''
                          }`}
                        >
                          <span className="text-ink-muted">
                            <span className="num-tabular">{formatDateID(p.date)}</span> ·{' '}
                            {accountName(p.accountId)}
                            {p.note ? ` · ${p.note}` : ''}
                            {p.voided ? ' (Dibatalkan)' : ''}
                          </span>
                          <span className="num-tabular font-semibold text-ink">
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
        balances={accountBalances}
        items={state.inventory.filter((i) => !i.deletedAt && i.group === 'barang_dagangan')}
        contactSuggestions={contactSuggestions}
        onClose={() => setShowAdd(false)}
        onSubmit={(input) => addDebt(input, { silentError: true })}
      />

      {editTarget && (
        <DebtCorrectionModal
          debt={editTarget}
          onClose={() => setEditTarget(null)}
          onSubmit={(input) => correctDebt(editTarget.id, input)}
        />
      )}

      <DebtPaymentModal
        target={payTarget}
        accounts={accounts}
        balances={accountBalances}
        onClose={() => setPayTarget(null)}
        onSubmit={(input) => recordDebtPayment(input, { silentError: true })}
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
            : `"${actionTarget?.debt.title}" belum memiliki pembayaran dan akan dihapus dari daftar tagihan.`
        }
        confirmLabel={actionTarget?.mode === 'archive' ? 'Arsipkan' : 'Hapus Catatan'}
        destructive={actionTarget?.mode === 'delete'}
        onConfirm={() => {
          if (actionTarget) {
            if (actionTarget.mode === 'archive') {
              cancelDebt(actionTarget.debt.id, 'Diarsipkan dari daftar utang/piutang');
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
