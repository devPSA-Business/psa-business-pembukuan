import { describe, expect, it } from 'vitest';
import { applyOrderAction } from '../orders';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';
import { mergeBackups } from '../merge';
import { createEmptyState } from '../../../data/seedData';

const add = () =>
  applyOrderAction(createEmptyState(), { type: 'order/add', order: { customerName: 'Ani', type: 'sepuh', item: 'Gelang' } }, '2027-01-01T01:00:00.000Z', 'hp1').state;

describe('pesanan jasa', () => {
  it('tidak menambah transaksi dan selamat dari cadangan', () => {
    const state = add();
    expect(state.transactions).toHaveLength(0);
    const parsed = parseAndMigrateBookkeepingData(JSON.parse(JSON.stringify(createBackupEnvelope(state))));
    expect(parsed.ok && parsed.data.state.serviceOrders).toHaveLength(1);
  });

  it('data v6 naik ke v7 dengan daftar kosong', () => {
    const { serviceOrders: _, ...old } = createEmptyState();
    const parsed = parseAndMigrateBookkeepingData({ schemaVersion: 6, savedAt: '2026-12-31T00:00:00.000Z', state: old });
    expect(parsed.ok && parsed.data.state.serviceOrders).toEqual([]);
  });

  it('gabung cadangan memakai perubahan status terbaru', () => {
    const local = add();
    const id = local.serviceOrders![0].id;
    const other = applyOrderAction(local, { type: 'order/status', id, status: 'selesai' }, '2027-01-01T02:00:00.000Z', 'hp2').state;
    expect(mergeBackups(local, other).mergedState.serviceOrders![0].status).toBe('selesai');
    expect(mergeBackups(other, local).mergedState.serviceOrders![0].status).toBe('selesai');
  });
});
