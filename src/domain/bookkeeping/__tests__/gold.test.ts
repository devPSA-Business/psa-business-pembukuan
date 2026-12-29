import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../../../data/seedData';
import { BookkeepingState } from '../../../types/bookkeeping';
import { getAccountBalance, getMonthlySummary, getNetWorth } from '../../../utils/analytics';
import { getHeldGoldValue, resolveGold } from '../gold';
import { mergeBackups } from '../merge';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';
import { applyBookkeepingAction, BookkeepingAction } from '../reducer';
import { applyGoldAction } from '../goldActions';

const run = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback).toMatchObject({ ok: true });
  return res.state;
};
const reject = (state: BookkeepingState, action: BookkeepingAction) => {
  const res = applyBookkeepingAction(state, action);
  expect(res.feedback.ok).toBe(false);
  expect(res.state).toBe(state);
};

const base = () => {
  const state = createEmptyState();
  state.accounts[0].openingBalance = 5_000_000;
  return state;
};
const bought = () =>
  run(base(), {
    type: 'gold/buy',
    input: {
      date: '2026-12-10',
      accountId: 'acc_tunai',
      items: [500_000, 700_000, 800_000].map((cost, i) => ({ description: `Barang ${i + 1}`, cost })),
    },
  });
const ids = (s: BookkeepingState) => [...s.goldItems].sort((a, b) => a.cost - b.cost).map((i) => i.id);
const sellAction = (itemIds: string[], amount = 1_450_000, date = '2026-12-11'): BookkeepingAction => ({
  type: 'gold/sell',
  input: { date, accountId: 'acc_tunai', itemIds, amount },
});
const cash = (s: BookkeepingState) => getAccountBalance(s, 'acc_tunai');

describe('buyback emas', () => {
  it('beli mengurangi kas tanpa menjadi biaya', () => {
    const s = bought();
    expect(cash(s)).toBe(3_000_000);
    expect(getHeldGoldValue(s)).toBe(2_000_000);
    expect(getNetWorth(s)).toBe(5_000_000);
    expect(getMonthlySummary(s, '2026-12')).toMatchObject({ expenseTotal: 0, incomeTotal: 0, goldProfit: 0 });
  });

  it('jual sebagian, lalu void mengembalikan semuanya', () => {
    const start = bought();
    const [a, b, c] = ids(start);
    const sold = run(start, sellAction([a, c]));
    expect(cash(sold)).toBe(4_450_000);
    expect(getHeldGoldValue(sold)).toBe(700_000);
    expect(resolveGold(sold).held.map((i) => i.id)).toEqual([b]);
    expect(getMonthlySummary(sold, '2026-12')).toMatchObject({ goldProfit: 150_000, retailIncome: 0 });

    reject(sold, sellAction([a]));
    reject(sold, { type: 'gold/voidItem', id: a });

    const undone = run(sold, { type: 'gold/voidSale', id: sold.goldSales[0].id });
    expect(cash(undone)).toBe(3_000_000);
    expect(getHeldGoldValue(undone)).toBe(2_000_000);
    expect(getMonthlySummary(undone, '2026-12').goldProfit).toBe(0);
  });

  it('beli langsung jual bersifat utuh', () => {
    const input = { date: '2026-12-10', accountId: 'acc_tunai', items: [{ description: 'Cincin', cost: 500_000 }] };
    const ok = run(base(), { type: 'gold/buyAndSell', input, sale: { accountId: 'acc_bank', amount: 550_000 } });
    expect(cash(ok)).toBe(4_500_000);
    expect(getAccountBalance(ok, 'acc_bank')).toBe(550_000);
    reject(base(), { type: 'gold/buyAndSell', input, sale: { accountId: 'acc_bank', amount: 0 } });
  });

  it('membatasi total pembelian dan nominal penjualan emas Rp50 juta per transaksi', () => {
    const atLimit = run(base(), {
      type: 'gold/buy',
      input: {
        date: '2026-12-10',
        accountId: 'acc_tunai',
        items: [
          { description: 'Emas A', cost: 25_000_000 },
          { description: 'Emas B', cost: 25_000_000 },
        ],
      },
    });
    expect(atLimit.goldItems.reduce((sum, item) => sum + item.cost, 0)).toBe(50_000_000);

    reject(base(), {
      type: 'gold/buy',
      input: {
        date: '2026-12-10',
        accountId: 'acc_tunai',
        items: [
          { description: 'Emas A', cost: 25_000_000 },
          { description: 'Emas B', cost: 25_000_001 },
        ],
      },
    });

    const stock = bought();
    const itemId = ids(stock)[0];
    run(stock, sellAction([itemId], 50_000_000));
    reject(stock, sellAction([itemId], 50_000_001));
  });

  it('menolak bulan tertutup dan tanggal jual sebelum beli', () => {
    const s = bought();
    reject(s, sellAction([ids(s)[0]], 600_000, '2026-12-09'));
    const closed = { ...s, closedMonths: [{ monthKey: '2026-12', closedAt: '2026-12-31' }] };
    reject(closed, sellAction([ids(s)[0]]));
    reject(closed, { type: 'gold/voidItem', id: ids(s)[0] });
  });

  it('dua HP menjual barang yang sama: dihitung sekali dan sama dari kedua arah', () => {
    const start = bought();
    const [a, b] = ids(start);
    const phoneA = run(start, sellAction([a], 600_000));
    const phoneB = run(start, sellAction([a, b], 1_300_000));
    const ab = mergeBackups(phoneA, phoneB);
    const ba = mergeBackups(phoneB, phoneA);
    expect(ab.warnings.map((w) => w.code)).toContain('gold_conflict');
    expect(ab.hasErrors).toBe(false);
    expect(cash(ab.mergedState)).toBe(cash(ba.mergedState));
    expect(resolveGold(ab.mergedState).validSales).toHaveLength(1);
    expect(mergeBackups(ab.mergedState, phoneB).summary.newGoldSales).toBe(0);

    const fixed = run(ab.mergedState, { type: 'gold/voidSale', id: resolveGold(ab.mergedState).conflictSales[0].id });
    expect(resolveGold(fixed).conflictSales).toHaveLength(0);
  });

  it('pembatalan pembelian dan penjualan mencatat perangkat yang melakukan koreksi', () => {
    const start = bought();
    const itemId = ids(start)[0];
    const itemVoid = applyGoldAction(
      start,
      { type: 'gold/voidItem', id: itemId },
      '2026-12-12T10:00:00.000Z',
      'dev_phone_b'
    );
    expect(itemVoid.feedback.ok).toBe(true);
    expect(itemVoid.state.goldItems.find((item) => item.id === itemId)).toMatchObject({
      voided: true,
      deviceId: 'dev_phone_b',
    });
    const syncedItemVoid = mergeBackups(start, itemVoid.state).mergedState.goldItems.find((item) => item.id === itemId);
    expect(syncedItemVoid).toMatchObject({ voided: true, deviceId: 'dev_phone_b' });

    const sold = run(start, sellAction([itemId]));
    const saleId = sold.goldSales[0].id;
    const saleVoid = applyGoldAction(
      sold,
      { type: 'gold/voidSale', id: saleId },
      '2026-12-12T10:00:00.000Z',
      'dev_phone_b'
    );
    expect(saleVoid.feedback.ok).toBe(true);
    expect(saleVoid.state.goldSales.find((sale) => sale.id === saleId)).toMatchObject({
      voided: true,
      deviceId: 'dev_phone_b',
    });
    const syncedSaleVoid = mergeBackups(sold, saleVoid.state).mergedState.goldSales.find((sale) => sale.id === saleId);
    expect(syncedSaleVoid).toMatchObject({ voided: true, deviceId: 'dev_phone_b' });
  });

  it('status batal menang saat digabung', () => {
    const start = bought();
    const voided = run(start, { type: 'gold/voidItem', id: ids(start)[0] });
    for (const merged of [mergeBackups(start, voided), mergeBackups(voided, start)]) {
      expect(cash(merged.mergedState)).toBe(3_500_000);
    }
  });

  it('data v4 naik ke v5 tanpa berubah, dan data emas bertahan lewat cadangan', () => {
    const { goldItems: _i, goldSales: _s, ...v4 } = base();
    const old = parseAndMigrateBookkeepingData({ schemaVersion: 4, savedAt: '2026-12-01', state: v4 });
    expect(old.ok && old.data.state).toMatchObject({ ...v4, goldItems: [], goldSales: [] });

    const start = bought();
    const s = run(start, sellAction([ids(start)[0]], 600_000));
    const restored = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(createBackupEnvelope(s))));
    expect(restored.ok && cash(restored.data.state)).toBe(3_600_000);
  });
});
