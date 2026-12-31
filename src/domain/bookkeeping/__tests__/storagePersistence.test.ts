import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyState } from '../../../data/seedData';

let local: Map<string, string>;

beforeEach(() => {
  local = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => { local.set(key, value); },
    removeItem: (key: string) => { local.delete(key); },
    clear: () => local.clear(),
  });
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('BroadcastChannel', undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Muat ulang modul penyimpanan seperti aplikasi dibuka kembali, dengan database yang sama. */
async function launch() {
  vi.resetModules();
  const storage = await import('../storage');
  await storage.initStorage();
  return storage;
}

describe('persistensi saveStateToStorage melalui IndexedDB', () => {
  it('baru melaporkan berhasil setelah data dapat dibaca kembali sesudah inisialisasi ulang', async () => {
    const storage = await launch();
    const state = { ...createEmptyState(), businessName: 'Toko Uji Tersimpan' };

    await expect(storage.saveStateToStorage(state)).resolves.toEqual({ ok: true });

    const reopened = await launch();
    expect(reopened.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Toko Uji Tersimpan');
  });

  it('penyimpanan berurutan tidak membiarkan hasil lama menimpa state terbaru', async () => {
    const storage = await launch();
    const older = { ...createEmptyState(), businessName: 'Versi Lama' };
    const newer = { ...createEmptyState(), businessName: 'Versi Terbaru' };

    const results = await Promise.all([
      storage.saveStateToStorage(older),
      storage.saveStateToStorage(newer),
    ]);

    expect(results).toEqual([{ ok: true }, { ok: true }]);
    const reopened = await launch();
    expect(reopened.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Versi Terbaru');
  });

  it('kegagalan transaksi tidak mengganti data lama yang sudah tersimpan', async () => {
    const storage = await launch();
    const original = { ...createEmptyState(), businessName: 'Data Lama Aman' };
    const attempted = { ...createEmptyState(), businessName: 'Data Baru Gagal' };
    expect(await storage.saveStateToStorage(original)).toEqual({ ok: true });

    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey
    ) {
      if (key === storage.STORAGE_KEY) throw new Error('simulasi transaksi gagal');
      return originalPut.call(this, value, key as IDBValidKey);
    } as IDBObjectStore['put']);

    await expect(storage.saveStateToStorage(attempted)).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('Gagal menyimpan'),
    });

    vi.restoreAllMocks();
    const reopened = await launch();
    expect(reopened.loadStateFromStorage(createEmptyState()).state.businessName).toBe('Data Lama Aman');
  });
});
