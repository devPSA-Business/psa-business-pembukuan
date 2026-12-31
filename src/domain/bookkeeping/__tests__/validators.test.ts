import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';
import {
  validateAccount,
  validateDebtInput,
  validateDebtPayment,
  validateFixedAsset,
  validateInventoryItem,
  validateReconciliation,
  validateTransactionInput,
} from '../validators';
import { toDateInputValue } from '../../../utils/format';
import { MAX_TRANSACTION_AMOUNT } from '../constants';

const today = toDateInputValue();
const state = createEmptyState();
const safeMax = Number.MAX_SAFE_INTEGER;
const txInput = (amount: number) => ({
  date: today,
  kind: 'masuk' as const,
  category: 'Penjualan',
  amount,
  accountId: state.accounts[0].id,
});

describe('validasi nominal rupiah aman', () => {
  it('menerima rupiah bulat dalam rentang aman dan menolak pecahan atau angka tidak aman', () => {
    expect(validateTransactionInput(txInput(1), state).ok).toBe(true);
    expect(validateTransactionInput(txInput(MAX_TRANSACTION_AMOUNT), state).ok).toBe(true);
    expect(validateTransactionInput(txInput(MAX_TRANSACTION_AMOUNT + 1), state)).toMatchObject({
      ok: false,
      error: 'Nominal satu transaksi maksimal Rp 50.000.000.',
    });
    for (const amount of [1.5, safeMax + 1, Infinity, NaN]) {
      expect(validateTransactionInput(txInput(amount), state).ok).toBe(false);
    }
  });

  it('menerapkan batas bilangan bulat aman pada saldo awal, tagihan, dan pembayaran', () => {
    expect(validateAccount({ openingBalance: safeMax }, false).ok).toBe(true);
    expect(validateAccount({ openingBalance: safeMax + 1 }, false).ok).toBe(false);

    const debtInput = {
      direction: 'piutang' as const,
      counterparty: 'Pelanggan',
      title: 'Pesanan',
      totalAmount: safeMax + 1,
      createdDate: today,
      dueDate: today,
    };
    expect(validateDebtInput(debtInput, state).ok).toBe(false);
    expect(validateDebtInput({
      direction: 'piutang',
      counterparty: 'Pelanggan',
      title: 'Pesanan',
      totalAmount: 100_000_000,
      initialPayment: MAX_TRANSACTION_AMOUNT + 1,
      createdDate: today,
      dueDate: today,
    }, state).ok).toBe(false);

    expect(validateDebtInput({
      direction: 'piutang',
      counterparty: 'Pelanggan',
      title: 'Pesanan',
      totalAmount: MAX_TRANSACTION_AMOUNT,
      initialPayment: MAX_TRANSACTION_AMOUNT,
      initialAccountId: state.accounts[0].id,
      createdDate: today,
      dueDate: today,
    }, state).ok).toBe(true);

    const withDebt = {
      ...state,
      debts: [{
        id: 'debt_test',
        direction: 'piutang' as const,
        counterparty: 'Pelanggan',
        title: 'Pesanan',
        totalAmount: 100_000_000,
        createdDate: today,
        dueDate: today,
        payments: [],
      }],
    };
    expect(validateDebtPayment({
      debtId: 'debt_test',
      amount: MAX_TRANSACTION_AMOUNT + 1,
      date: today,
      accountId: state.accounts[0].id,
    }, withDebt).ok).toBe(false);
    expect(validateDebtPayment({
      debtId: 'debt_test',
      amount: MAX_TRANSACTION_AMOUNT,
      date: today,
      accountId: state.accounts[0].id,
    }, withDebt).ok).toBe(true);
  });

  it('menerapkan rupiah bulat aman pada stok bernilai uang, peralatan, dan rekonsiliasi', () => {
    expect(validateInventoryItem({ costPrice: 1.5 }, false).ok).toBe(false);
    expect(validateInventoryItem({ sellPrice: safeMax + 1 }, false).ok).toBe(false);
    expect(validateFixedAsset({ purchasePrice: 1.5 }, false).ok).toBe(false);
    expect(validateReconciliation({
      accountId: state.accounts[0].id,
      actualBalance: safeMax + 1,
      date: today,
      reason: 'Uji',
      createAdjustmentTx: false,
    }, state, 0).ok).toBe(false);
    expect(validateReconciliation({
      accountId: state.accounts[0].id,
      actualBalance: MAX_TRANSACTION_AMOUNT + 1,
      date: today,
      reason: 'Uji',
      createAdjustmentTx: true,
    }, state, 0)).toMatchObject({ ok: false });
  });

  it('menolak cadangan dengan nominal pecahan atau di luar rentang integer aman', () => {
    const fractional = createEmptyState();
    fractional.accounts[0].openingBalance = 10.5;
    expect(parseAndMigrateBookkeepingData(createBackupEnvelope(fractional)).ok).toBe(false);

    const unsafe = createEmptyState();
    unsafe.transactions = [{
      id: 'tx_unsafe',
      date: today,
      kind: 'masuk',
      category: 'Penjualan',
      amount: safeMax + 1,
      accountId: unsafe.accounts[0].id,
      createdAt: new Date().toISOString(),
    }];
    expect(parseAndMigrateBookkeepingData(createBackupEnvelope(unsafe)).ok).toBe(false);
  });
});

describe('batas nominal saat mengoreksi catatan lama', () => {
  const lama = () => {
    const state = createEmptyState();
    state.transactions = [{
      id: 'tx_lama', date: '2026-01-05', kind: 'masuk', category: 'Penjualan Retail Perhiasan',
      amount: 60_000_000, accountId: state.accounts[0].id, createdAt: '2026-01-05T00:00:00.000Z',
    }];
    return state;
  };
  const koreksi = (amount: number) => {
    const state = lama();
    const { id: _id, createdAt: _createdAt, ...input } = state.transactions[0];
    return validateTransactionInput({ ...input, amount, note: 'diperbaiki' }, state, { editingId: 'tx_lama' });
  };

  it('nominal lama di atas batas boleh dipertahankan', () => {
    expect(koreksi(60_000_000).ok).toBe(true);
  });
  it('nominal yang diubah tetap dibatasi', () => {
    expect(koreksi(70_000_000).ok).toBe(false);
  });
  it('catatan baru di atas batas tetap ditolak', () => {
    const state = lama();
    const { id: _id, createdAt: _createdAt, ...input } = state.transactions[0];
    expect(validateTransactionInput(input, state).ok).toBe(false);
  });
});


describe('validasi tanggal peralatan', () => {
  it('menolak tanggal pembelian peralatan di masa depan', () => {
    const result = validateFixedAsset({
      name: 'Mesin',
      purchaseDate: '2099-12-31',
      purchasePrice: 1_000_000,
      category: 'Mesin',
      condition: 'Baik',
    }, true);

    expect(result).toMatchObject({
      ok: false,
      error: 'Tanggal tidak boleh di masa depan. Periksa tanggal isian dan jam HP.',
    });
  });
});
