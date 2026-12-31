import { describe, expect, it } from 'vitest';
import { InventoryItem } from '../types/bookkeeping';
import { findCatalogItems } from './catalog';

const item = (over: Partial<InventoryItem>): InventoryItem => ({
  id: 'a',
  name: 'Cincin Xuping',
  sku: 'CN-01',
  group: 'barang_dagangan',
  stock: 2,
  unit: 'pcs',
  minStock: 1,
  costPrice: 1000,
  lastMovedDate: '2027-01-01',
  ...over,
});

describe('findCatalogItems', () => {
  it('mencari lewat nama atau kode tanpa membedakan huruf besar', () => {
    const list = [item({})];
    expect(findCatalogItems(list, ' xuping ')).toHaveLength(1);
    expect(findCatalogItems(list, 'cn-01')).toHaveLength(1);
  });

  it('tidak menampilkan barang terhapus, bahan, atau kemasan', () => {
    const list = [
      item({ id: 'b', deletedAt: '2027-01-01T00:00:00Z' }),
      item({ id: 'c', group: 'kemasan' }),
      item({ id: 'd', group: 'bahan_perawatan' }),
    ];
    expect(findCatalogItems(list, 'cincin')).toEqual([]);
  });

  it('kosong bila kata cari kosong', () => {
    expect(findCatalogItems([item({})], '   ')).toEqual([]);
  });
});
