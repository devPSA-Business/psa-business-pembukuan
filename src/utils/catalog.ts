import { InventoryItem } from '../types/bookkeeping';

/** Cek Barang di Area Kerja: hanya barang dagangan yang belum dihapus, cocok nama atau kode. */
export function findCatalogItems(inventory: InventoryItem[], query: string): InventoryItem[] {
  const keyword = query.trim().toLowerCase();
  if (!keyword) return [];
  return inventory.filter(
    (item) =>
      !item.deletedAt &&
      item.group === 'barang_dagangan' &&
      `${item.name} ${item.sku ?? ''}`.toLowerCase().includes(keyword)
  );
}
