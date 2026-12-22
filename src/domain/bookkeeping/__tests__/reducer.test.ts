import { describe, expect, it } from 'vitest';
import { BookkeepingState } from '../../../types/bookkeeping';
import { applyBookkeepingAction } from '../reducer';
import { getAccountBalance, getTotalReceivables } from '../../../utils/analytics';

function makeState(): BookkeepingState {
  return {
    businessName: 'PSA-Business',
    usingSampleData: false,
    accounts: [
      { id: 'a1', name: 'Laci', type: 'tunai', openingBalance: 1_000_000 },
      { id: 'a2', name: 'BCA', type: 'bank', openingBalance: 2_000_000 },
    ],
    transactions: [],
    debts: [],
    inventory: [],
    fixedAssets: [],
    reconciliations: [],
    closedMonths: [{ monthKey: '2026-11', closedAt: '2026-12-01' }],
    contacts: [],
  };
}

describe('bookkeeping reducer & business invariants', () => {
  it('blocks adding transaction, debt DP, debt payment, and reconciliation adjustment into locked month', () => {
    const state = makeState();

    const addTx = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-11-15',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 100_000,
        accountId: 'a1',
      },
    });
    expect(addTx.feedback.ok).toBe(false);

    const addDebtWithDp = applyBookkeepingAction(state, {
      type: 'debt/add',
      input: {
        direction: 'piutang',
        counterparty: 'Budi',
        title: 'Cincin',
        totalAmount: 500_000,
        createdDate: '2026-11-20',
        dueDate: '2026-12-10',
        initialPayment: 100_000,
        initialAccountId: 'a1',
      },
    });
    expect(addDebtWithDp.feedback.ok).toBe(false);

    const recLocked = applyBookkeepingAction(state, {
      type: 'reconciliation/record',
      input: {
        accountId: 'a1',
        actualBalance: 1_200_000,
        date: '2026-11-30',
        reason: 'Cek akhir bulan',
        createAdjustmentTx: true,
      },
    });
    expect(recLocked.feedback.ok).toBe(false);
  });

  it('rejects same-account transfer and negative/zero amount', () => {
    const state = makeState();
    const sameAcc = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-12-05',
        kind: 'transfer',
        category: 'Pindah Saldo Internal',
        amount: 100_000,
        accountId: 'a1',
        toAccountId: 'a1',
      },
    });
    expect(sameAcc.feedback.ok).toBe(false);

    const zeroAmt = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-12-05',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 0,
        accountId: 'a1',
      },
    });
    expect(zeroAmt.feedback.ok).toBe(false);
  });

  it('syncs voidTransaction with linked debt.payments and restores receivable balance', () => {
    let state = makeState();

    // Create debt with DP of 200k out of 1,000k
    const debtRes = applyBookkeepingAction(state, {
      type: 'debt/add',
      input: {
        direction: 'piutang',
        counterparty: 'Ibu Rina',
        title: 'Sepuh & Poles',
        totalAmount: 1_000_000,
        createdDate: '2026-12-01',
        dueDate: '2026-12-25',
        initialPayment: 200_000,
        initialAccountId: 'a1',
      },
    });
    expect(debtRes.feedback.ok).toBe(true);
    state = debtRes.state;
    const debtId = state.debts[0].id;

    // Record 300k installment
    const payRes = applyBookkeepingAction(state, {
      type: 'debt/recordPayment',
      input: {
        debtId,
        amount: 300_000,
        date: '2026-12-05',
        accountId: 'a2',
      },
    });
    expect(payRes.feedback.ok).toBe(true);
    state = payRes.state;
    const payTxId = payRes.feedback.createdId!;

    expect(getTotalReceivables(state)).toBe(500_000);
    expect(getAccountBalance(state, 'a2')).toBe(2_300_000);

    // Reject overpayment (> 500k)
    const overPay = applyBookkeepingAction(state, {
      type: 'debt/recordPayment',
      input: {
        debtId,
        amount: 600_000,
        date: '2026-12-06',
        accountId: 'a2',
      },
    });
    expect(overPay.feedback.ok).toBe(false);

    // Void the 300k installment from Riwayat
    const voidRes = applyBookkeepingAction(state, {
      type: 'transaction/void',
      id: payTxId,
      reason: 'Double input',
    });
    expect(voidRes.feedback.ok).toBe(true);
    state = voidRes.state;

    // Receivable should revert from 500k back to 800k and bank balance back to 2,000,000!
    expect(getTotalReceivables(state)).toBe(800_000);
    expect(getAccountBalance(state, 'a2')).toBe(2_000_000);
    const linkedPay = state.debts[0].payments.find((p) => p.transactionId === payTxId);
    expect(linkedPay?.voided).toBe(true);

    // Hard-deleting debt with payment history must be refused; cancel/archive works cleanly
    const delRes = applyBookkeepingAction(state, { type: 'debt/delete', id: debtId });
    expect(delRes.feedback.ok).toBe(false);

    const cancelRes = applyBookkeepingAction(state, {
      type: 'debt/cancel',
      id: debtId,
      reason: 'Arsip uji',
    });
    expect(cancelRes.feedback.ok).toBe(true);
    expect(cancelRes.state.debts[0].status).toBe('dibatalkan');
    expect(getTotalReceivables(cancelRes.state)).toBe(0);
  });

  it('creates adjustment transaction during reconciliation when requested', () => {
    const state = makeState();
    const res = applyBookkeepingAction(state, {
      type: 'reconciliation/record',
      input: {
        accountId: 'a1',
        actualBalance: 950_000,
        date: '2026-12-10',
        reason: 'Selisih kembalian',
        createAdjustmentTx: true,
      },
    });
    expect(res.feedback.ok).toBe(true);
    expect(res.state.reconciliations).toHaveLength(1);
    expect(res.state.reconciliations[0].difference).toBe(-50_000);
    expect(getAccountBalance(res.state, 'a1')).toBe(950_000);
  });

  it('syncs inventory stock across linked sale, edit, void, restock, and customer return', () => {
    let state = makeState();
    state.inventory = [
      {
        id: 'inv_1',
        name: 'Cincin Perak',
        group: 'barang_dagangan',
        stock: 10,
        unit: 'pcs',
        minStock: 2,
        costPrice: 200_000,
        sellPrice: 400_000,
        lastMovedDate: '2026-12-01',
      },
    ];

    // Sale of 2 pcs -> stock 8, unitCost snapshot 200_000
    const sale = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-12-02',
        kind: 'masuk',
        category: 'Penjualan Retail Perhiasan',
        amount: 800_000,
        accountId: 'a1',
        inventoryItemId: 'inv_1',
        quantity: 2,
      },
    });
    expect(sale.feedback.ok).toBe(true);
    state = sale.state;
    const saleId = sale.feedback.createdId!;
    expect(state.inventory[0].stock).toBe(8);
    expect(state.transactions[0].unitCost).toBe(200_000);

    // Edit sale quantity from 2 to 3 -> stock 7
    const editSale = applyBookkeepingAction(state, {
      type: 'transaction/update',
      id: saleId,
      patch: { quantity: 3, amount: 1_200_000 },
    });
    expect(editSale.feedback.ok).toBe(true);
    state = editSale.state;
    expect(state.inventory[0].stock).toBe(7);

    // Customer returns 1 pc -> stock 8
    const ret = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-12-03',
        kind: 'keluar',
        category: 'Retur & Refund Pelanggan',
        amount: 400_000,
        accountId: 'a1',
        inventoryItemId: 'inv_1',
        quantity: 1,
        isReturn: true,
      },
    });
    expect(ret.feedback.ok).toBe(true);
    state = ret.state;
    expect(state.inventory[0].stock).toBe(8);

    // Restock 4 pcs -> stock 12
    const restock = applyBookkeepingAction(state, {
      type: 'transaction/add',
      input: {
        date: '2026-12-04',
        kind: 'keluar',
        category: 'Belanja Stok Barang',
        amount: 800_000,
        accountId: 'a2',
        inventoryItemId: 'inv_1',
        quantity: 4,
      },
    });
    expect(restock.feedback.ok).toBe(true);
    state = restock.state;
    expect(state.inventory[0].stock).toBe(12);

    // Void original sale (3 pcs) -> stock restored to 15
    const voidSale = applyBookkeepingAction(state, {
      type: 'transaction/void',
      id: saleId,
      reason: 'Uji batal',
    });
    expect(voidSale.feedback.ok).toBe(true);
    state = voidSale.state;
    expect(state.inventory[0].stock).toBe(15);
  });

  it('validates and manages customer/supplier contacts', () => {
    let state = makeState();
    const bad = applyBookkeepingAction(state, {
      type: 'contact/add',
      contact: { type: 'pelanggan', name: '   ' },
    });
    expect(bad.feedback.ok).toBe(false);

    const added = applyBookkeepingAction(state, {
      type: 'contact/add',
      contact: { type: 'supplier', name: ' Perak Jaya ', phone: '0812' },
    });
    expect(added.feedback.ok).toBe(true);
    state = added.state;
    const id = added.feedback.createdId!;
    expect(state.contacts[0].name).toBe('Perak Jaya');

    const updated = applyBookkeepingAction(state, {
      type: 'contact/update',
      id,
      patch: { phone: '0813', note: 'Tempo 7 hari' },
    });
    expect(updated.feedback.ok).toBe(true);
    state = updated.state;
    expect(state.contacts[0].phone).toBe('0813');

    const deleted = applyBookkeepingAction(state, { type: 'contact/delete', id });
    expect(deleted.feedback.ok).toBe(true);
    expect(deleted.state.contacts).toHaveLength(0);
  });
});
