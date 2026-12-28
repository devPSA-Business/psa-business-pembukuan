/**
 * Nominal saran saat jumlah barang berubah.
 * Nominal hanya dihitung ulang bila kosong atau masih sama dengan `harga × jumlah sebelumnya`,
 * sehingga harga yang diketik sendiri (mis. setelah tawar-menawar) tidak tertimpa.
 */
export function suggestAmount(current: number, unitPrice: number, prevQty: number, nextQty: number): number | null {
  if (unitPrice <= 0 || !Number.isInteger(nextQty) || nextQty <= 0) return null;
  return current === 0 || current === unitPrice * prevQty ? unitPrice * nextQty : null;
}
