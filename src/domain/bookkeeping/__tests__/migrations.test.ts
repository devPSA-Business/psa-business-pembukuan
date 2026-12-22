import { describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION } from '../../../types/bookkeeping';
import { createEmptyState } from '../../../data/seedData';
import { createBackupEnvelope, parseAndMigrateBookkeepingData } from '../migrations';

describe('schema validation & migrations', () => {
  it('accepts valid v2 envelope round-trip', () => {
    const state = createEmptyState();
    const envelope = createBackupEnvelope(state);
    expect(envelope.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

    const parsed = parseAndMigrateBookkeepingData(envelope);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.migratedFrom).toBeUndefined();
      expect(parsed.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
      expect(parsed.data.state.accounts.length).toBe(state.accounts.length);
    }
  });

  it('migrates legacy unversioned v1 state to v2', () => {
    const v1State = {
      businessName: 'Toko Lama',
      accounts: [{ id: 'acc_1', name: 'Kas', type: 'tunai', openingBalance: 500_000 }],
      transactions: [
        {
          id: 'tx_1',
          date: '2026-10-01',
          kind: 'masuk',
          category: 'Penjualan Retail Perhiasan',
          amount: 150_000,
          accountId: 'acc_1',
          createdAt: '2026-10-01T10:00:00.000Z',
        },
      ],
      debts: [
        {
          id: 'd_1',
          direction: 'piutang',
          counterparty: 'Ani',
          title: 'Cuci cincin',
          totalAmount: 100_000,
          createdDate: '2026-10-01',
          dueDate: '2026-10-15',
          payments: [
            { id: 'p_1', date: '2026-10-02', amount: 50_000, accountId: 'acc_1' },
          ],
        },
      ],
      inventory: [],
      fixedAssets: [],
      reconciliations: [],
      closedMonths: [],
      usingSampleData: false,
    };

    const result = parseAndMigrateBookkeepingData(v1State);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.migratedFrom).toBe(1);
      expect(result.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
      expect(result.data.state.debts[0].status).toBe('aktif');
      expect(result.data.state.debts[0].payments[0].voided).toBe(false);
      expect(result.data.state.contacts).toEqual([]);
    }
  });

  it('migrates v2 envelope to v3 adding empty contacts array', () => {
    const v2Envelope = {
      schemaVersion: 2,
      savedAt: '2026-12-01T00:00:00.000Z',
      state: {
        businessName: 'Toko v2',
        accounts: [{ id: 'acc_1', name: 'Kas', type: 'tunai', openingBalance: 0 }],
        transactions: [],
        debts: [],
        inventory: [],
        fixedAssets: [],
        reconciliations: [],
        closedMonths: [],
        usingSampleData: false,
      },
    };
    const result = parseAndMigrateBookkeepingData(v2Envelope);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.migratedFrom).toBe(2);
      expect(result.data.schemaVersion).toBe(3);
      expect(result.data.state.contacts).toEqual([]);
    }
  });

  it('rejects corrupt payloads, negative amounts, invalid calendar dates, duplicate IDs, and dangling account refs', () => {
    expect(parseAndMigrateBookkeepingData(null).ok).toBe(false);
    expect(parseAndMigrateBookkeepingData([]).ok).toBe(false);

    const badDate = {
      ...createEmptyState(),
      transactions: [
        {
          id: 'tx_bad_date',
          date: '2026-02-31',
          kind: 'masuk',
          category: 'Jasa',
          amount: 1000,
          accountId: 'acc_tunai',
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
    };
    expect(parseAndMigrateBookkeepingData(badDate).ok).toBe(false);

    const negAmt = {
      ...createEmptyState(),
      transactions: [
        {
          id: 'tx_neg',
          date: '2026-12-01',
          kind: 'masuk',
          category: 'Jasa',
          amount: -5000,
          accountId: 'acc_tunai',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    };
    expect(parseAndMigrateBookkeepingData(negAmt).ok).toBe(false);

    const danglingAcc = {
      ...createEmptyState(),
      transactions: [
        {
          id: 'tx_dangling',
          date: '2026-12-01',
          kind: 'masuk',
          category: 'Jasa',
          amount: 5000,
          accountId: 'acc_tidak_ada',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
    };
    expect(parseAndMigrateBookkeepingData(danglingAcc).ok).toBe(false);

    const dupIds = createEmptyState();
    dupIds.accounts.push({ ...dupIds.accounts[0] });
    expect(parseAndMigrateBookkeepingData(createBackupEnvelope(dupIds)).ok).toBe(false);
  });

  it('rejects backups created with a newer unknown schema version', () => {
    const future = {
      schemaVersion: 99,
      savedAt: '2029-01-01T00:00:00Z',
      state: createEmptyState(),
    };
    expect(parseAndMigrateBookkeepingData(future).ok).toBe(false);
  });
});
