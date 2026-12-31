# Register Keputusan Teknis (ADR)

Architecture Decision Record (ADR) mencatat keputusan teknis yang berdampak panjang, alasan pemilihan, dan konsekuensinya. ADR tidak menggantikan keputusan bisnis di `ATURAN-BISNIS.md`.

## Register awal

| ID | Topik | Status dokumentasi |
|---|---|---|
| ADR-001 | Offline-first dan tanpa server operasional | Kebijakan produk tercatat; perlu ADR rinci |
| ADR-002 | Penyimpanan lokal dan backup file | Implementasi ada; perlu ADR rinci |
| ADR-003 | Void, bukan hapus transaksi | Invarian bisnis tercatat; perlu ADR rinci |
| ADR-004 | Ledger mutasi stok | Model data tercatat; perlu ADR rinci |
| ADR-005 | Modal rata-rata tertimbang dan snapshot HPP | Kebijakan tercatat; perlu ADR rinci |
| ADR-006 | Pengakuan kas, piutang barang, dan DP | Kebijakan berjalan; sebagian klasifikasi jasa masih usulan/cacat |
| ADR-007 | Merge dua perangkat | Implementasi kompleks; kebijakan konflik perlu diverifikasi per entitas |
| ADR-008 | Penguncian bulan | Invarian tercatat; matriks operasi perlu dilengkapi |

Status "perlu ADR rinci" berarti register ini mengakui adanya keputusan/implementasi, bukan menyatakan seluruh detail teknis sudah diaudit atau final. Jangan membuat detail yang tidak ditemukan.

## Template ADR

Buat satu berkas `ADR-NNN-judul.md` dengan bagian:

1. **Status**: Proposed / Accepted / Deprecated / Superseded.
2. **Tanggal**: tanggal keputusan sebenarnya; jangan mengarang.
3. **Pemilik keputusan**: siapa yang menyetujui.
4. **Konteks**: masalah dan batasan.
5. **Pilihan**: alternatif yang benar-benar dipertimbangkan.
6. **Keputusan**: pilihan yang disetujui.
7. **Alasan**: mengapa pilihan tersebut dipilih.
8. **Konsekuensi**: manfaat, biaya, risiko, dan dampak data.
9. **Bukti implementasi**: file dan tes yang relevan.
10. **Cara meninjau ulang**: kondisi yang membenarkan perubahan.

## Aturan

- Jangan menulis ADR Accepted sebelum pemilik menyetujui atau bukti keputusan eksplisit tersedia.
- Rekomendasi AI tetap Proposed sampai disetujui.
- Bila keputusan diganti, tandai ADR lama Superseded dan tautkan ADR pengganti.
- Perubahan kebijakan akuntansi tetap memerlukan pembaruan `ATURAN-BISNIS.md` dan `ACCOUNTING-POLICY.md`.
