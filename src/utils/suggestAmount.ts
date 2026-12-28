/**
 * Nominal saran saat barang atau jumlah berubah.
 * Nominal hanya dihitung ulang bila kosong atau masih sama dengan saran sebelumnya (`harga × jumlah`),
 * sehingga harga yang diketik sendiri (mis. setelah tawar-menawar) tidak tertimpa.
 * Hasil 0 = saran lama sudah tidak berlaku dan barang baru belum punya harga.
 */
export function suggestAmount(
  current: number,
  prevPrice: number,
  prevQty: number,
  nextPrice: number,
  nextQty: number
): number | null {
  if (!Number.isInteger(nextQty) || nextQty <= 0) return null;
  if (current !== 0 && !(prevPrice > 0 && current === prevPrice * prevQty)) return null;
  if (nextPrice > 0) return nextPrice * nextQty;
  return current === 0 ? null : 0;
}
