import { DebtItem, Transaction } from '../types/bookkeeping';
import { isCashAdjustment } from './analytics';
import { getDebtPaidAmount, isDebtActive } from './format';

export interface ContactStats {
  txCount: number;
  /** Uang diterima dikurangi refund. */
  moneyIn: number;
  moneyOut: number;
  receivable: number;
  payable: number;
}

export const contactKey = (name: string) => name.trim().toLowerCase();

export function getContactStats(transactions: Transaction[], debts: DebtItem[]): Map<string, ContactStats> {
  const map = new Map<string, ContactStats>();
  const ensure = (name: string) => {
    const key = contactKey(name);
    let entry = map.get(key);
    if (!entry) {
      entry = { txCount: 0, moneyIn: 0, moneyOut: 0, receivable: 0, payable: 0 };
      map.set(key, entry);
    }
    return entry;
  };

  for (const tx of transactions) {
    if (tx.voided || !tx.counterparty || isCashAdjustment(tx)) continue;
    if (tx.kind !== 'masuk' && tx.kind !== 'keluar') continue;
    const entry = ensure(tx.counterparty);
    entry.txCount += 1;
    if (tx.kind === 'masuk') entry.moneyIn += tx.amount;
    else if (tx.isReturn || tx.category === 'Retur & Refund Pelanggan') entry.moneyIn -= tx.amount;
    else entry.moneyOut += tx.amount;
  }

  for (const debt of debts) {
    if (!isDebtActive(debt)) continue;
    const rest = debt.totalAmount - getDebtPaidAmount(debt.payments);
    if (rest <= 0) continue;
    const entry = ensure(debt.counterparty);
    if (debt.direction === 'piutang') entry.receivable += rest;
    else entry.payable += rest;
  }

  return map;
}
