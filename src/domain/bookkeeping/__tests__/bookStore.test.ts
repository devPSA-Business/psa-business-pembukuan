import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let map: Map<string, string>;
let full = false;

beforeEach(() => {
  map = new Map([['buku', 'lama'], ['pra', 'salinan']]);
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full && map.size >= 2) throw new Error('penuh');
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  });
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('BroadcastChannel', undefined);
});
afterEach(() => vi.unstubAllGlobals());

/** Modul baru = aplikasi dibuka ulang. */
async function launch() {
  vi.resetModules();
  const store = await import('../bookStore');
  await store.initBookStore(['buku', 'pra']);
  return store;
}

describe('bookStore', () => {
  it('memindahkan data lama utuh dan bertahan setelah dibuka ulang', async () => {
    const a = await launch();
    expect([a.getItem('buku'), a.getItem('pra')]).toEqual(['lama', 'salinan']);
    a.setItem('buku', 'baru');
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toBe('baru');
  });

  it('tetap pindah saat localStorage penuh', async () => {
    full = true;
    const a = await launch();
    expect(a.getItem('buku')).toBe('lama');
    expect((await launch()).getItem('pra')).toBe('salinan');
  });

  it('menyimpan data jauh di atas batas localStorage', async () => {
    const a = await launch();
    const besar = 'x'.repeat(20_000_000);
    a.setItem('buku', besar);
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toHaveLength(besar.length);
  });

  it('memakai localStorage bila IndexedDB tidak ada', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect((await launch()).getItem('buku')).toBe('lama');
  });

  it('menolak salinan usang bila IndexedDB gagal setelah pindah', async () => {
    await launch();
    vi.stubGlobal('indexedDB', undefined);
    const b = await launch();
    expect(() => b.getItem('buku')).toThrow();
    expect(() => b.setItem('buku', 'x')).toThrow();
  });

  it('melaporkan catatan yang ditulis versi lama setelah pindah', async () => {
    await launch();
    map.set('buku', 'lama+penjualan');
    const b = await launch();
    expect(b.readStrayCopy()).toBe('lama+penjualan');
    expect(b.getItem('buku')).toBe('lama');
    b.dismissStrayCopy();
    expect((await launch()).readStrayCopy()).toBeNull();
  });

  it('tidak melapor bila versi lama hanya menyimpan ulang isi yang sama', async () => {
    map.set('buku', JSON.stringify({ savedAt: '1', state: { a: 1 } }));
    await launch();
    map.set('buku', JSON.stringify({ savedAt: '2', state: { a: 1 } }));
    expect((await launch()).readStrayCopy()).toBeNull();
  });

  it('hapus total juga menghapus di IndexedDB', async () => {
    const a = await launch();
    a.removeItem('buku');
    await a.flushBookStore();
    expect((await launch()).getItem('buku')).toBeNull();
  });
});
