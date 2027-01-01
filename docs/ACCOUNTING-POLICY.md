# Kebijakan Angka dan Pengakuan PSA Business

Status: **Berlaku sebagai ringkasan kebijakan yang tercatat pada 31 Desember 2026**. Dokumen ini menjelaskan kebijakan operasional aplikasi, bukan pernyataan bahwa laporan telah memenuhi standar akuntansi atau perpajakan tertentu. Untuk kebutuhan laporan formal, kebijakan perlu ditinjau oleh akuntan yang memahami usaha dan ketentuan yang berlaku.

Sumber utama: `ATURAN-BISNIS.md`. Bila implementasi berbeda, catat sebagai cacat; jangan mengubah kebijakan secara diam-diam.

## 1. Pisahkan tiga sudut pandang

1. **Arus kas**: uang yang benar-benar masuk/keluar akun.
2. **Posisi usaha**: kas, persediaan, piutang, utang, emas yang dimiliki, dan peralatan.
3. **Kinerja usaha**: omzet, HPP, laba kotor estimasi, biaya, dan hasil buyback emas.

Angka dari satu sudut pandang tidak boleh diberi nama seolah-olah mewakili sudut pandang lain.

## 2. Definisi angka yang berlaku

| Nama di aplikasi/dokumen | Makna dan batas |
|---|---|
| Saldo akun | Saldo awal + transaksi masuk + modal - transaksi keluar - prive +/- transfer +/- dampak kas emas. |
| Selisih Kas | Masuk usaha - keluar usaha pada bulan itu. Tidak memasukkan modal, prive, transfer, emas, dan penyesuaian kas. **Bukan laba.** |
| Laba kotor estimasi | Penjualan yang tertaut ke stok dikurangi modal snapshot barang pada transaksi. |
| Modal barang | Rata-rata tertimbang dari `baseCost` dan pembelian yang ditandai `affectsCost`, sesuai aturan domain saat ini. |
| Hasil emas | Uang penjualan ke pengepul dikurangi harga beli item yang terjual; diakui pada bulan penjualan. |
| Kekayaan bersih (estimasi) | Kas + stok pada harga modal + emas yang masih disimpan + piutang + peralatan - utang. Nilai aset peralatan mengikuti nilai pembelian tercatat; bukan valuasi pasar atau penyusutan. |

Nama properti internal tidak selalu sama dengan arti bisnis. Contoh: bila kode lama memakai nama `netProfit` untuk selisih kas, jangan menafsirkan nama itu sebagai laba bersih. Verifikasi rumus dan pemakaian sebelum mengubahnya.

## 3. Penjualan dan piutang barang

Kebijakan tercatat:
- Stok barang keluar saat piutang barang dicatat/diserahkan.
- Pendapatan dan modal diakui sebanding dengan uang pembayaran yang diterima.
- Pembatalan piutang barang mengembalikan stok hanya bila belum ada pembayaran aktif.
- Pembayaran tagihan tidak boleh bertanggal sebelum tanggal tagihan.
- Pembayaran yang dikoreksi tidak boleh mengubah jenis dan kategori.

Skenario yang belum boleh ditebak oleh agen:
- Retur barang setelah pembayaran sebagian.
- Pengembalian uang setelah tagihan lunas.
- Pembatalan pembayaran yang sebelumnya memicu pengakuan pendapatan/HPP.
- Perubahan kuantitas setelah ada cicilan.
Untuk skenario tersebut, ikuti perilaku teruji yang ada dan minta keputusan pemilik sebelum mengubah kebijakan.

## 4. Retur

Keputusan pemilik yang tercatat pada 31 Desember 2026:
- Retur mengurangi omzet dan modal pada bulan terjadinya retur, bukan memundurkan laporan bulan penjualan.
- Bulan retur dapat menunjukkan nilai negatif.
- Persentase margin disembunyikan bila modal bulan retur negatif.

Jangan mengubah periode pengakuan retur sebagai bagian dari refaktor teknis.

## 5. Jasa dan DP

- DP pesanan diakui saat uang diterima.
- Jasa melalui Tagihan/DP masih ditandai **Usulan / cacat A4** pada dokumen aturan: klasifikasi dan field jenis tagihan perlu diselesaikan melalui rencana migrasi skema 6 → 7.
- Jangan menyimpulkan jenis tagihan lama dari judul atau catatan bebas.
- Tagihan lama tanpa klasifikasi eksplisit harus tetap mengikuti perlakuan kompatibilitas yang disetujui; jangan mengarang klasifikasi historis.

## 6. Pembelian stok dan HPP

- Pembelian stok yang memengaruhi modal harus ditandai melalui atribut terstruktur `affectsCost`.
- Modal historis transaksi penjualan menggunakan snapshot `unitCost`.
- Harga modal master saat ini tidak boleh dipakai untuk menghitung ulang HPP transaksi lama.
- Bahan perawatan dan kemasan adalah kelompok barang berbeda; jangan menganggap seluruh pembelian sebagai HPP barang dagangan.
- Retur pembelian, kerusakan, kehilangan, dan penyesuaian modal lama memerlukan aturan eksplisit sebelum implementasi.

## 7. Buyback emas

- Emas dibeli dari konsumen dan dijual kepada pengepul.
- Toko tidak menjual emas kepada konsumen dan tidak menyimpan stok emas dagangan.
- Pembelian dan penjualan emas berada di `goldItems` dan `goldSales`, bukan `transactions`.
- Dampak kas pembelian/penjualan emas harus masuk perhitungan saldo akun.
- Hasil emas diakui pada bulan penjualan.
- Setiap ringkasan atau ekspor uang harus memasukkan arus kas emas atau menyebutkan dengan jelas bahwa emas belum termasuk.

## 8. Modal, prive, transfer, dan penyesuaian

- Modal dan prive memengaruhi saldo akun, tetapi bukan pendapatan/biaya usaha untuk Selisih Kas.
- Transfer mengurangi akun asal dan menambah akun tujuan; bukan pendapatan atau biaya usaha.
- Penyesuaian saldo kas harus dapat dibedakan dari transaksi usaha tanpa mengandalkan teks bebas yang dapat diedit. Saat ini A2 masih sebagian; lihat `ATURAN-BISNIS.md` dan rencana migrasi.
- Saldo negatif dapat terjadi dan harus diperingatkan sesuai keputusan produk; jangan menolak atau mengizinkan saldo negatif baru tanpa memeriksa aturan yang berlaku dan cakupan tiap jenis akun.

## 9. Periode terkunci

- Bulan terkunci menolak perubahan uang dan kuantitas stok pada periode terkait.
- Perubahan nama dan harga barang tetap diizinkan sesuai kebijakan yang tercatat.
- Perubahan data master yang dapat mengubah histori perlu diperiksa dampaknya, walaupun bukan perubahan nominal langsung.

### 9.1 Disetujui 1 Januari 2027, belum diimplementasikan

Rincian di `ATURAN-BISNIS.md` bagian 4.3. Angka di aplikasi belum mengikuti aturan ini.

- Beli peralatan dibatalkan: peralatan keluar dari kekayaan bersih.
- Pembayaran utang belanja stok: belanja stok, bukan biaya operasional; stok dan modal naik saat barang diterima.
- Piutang barang dihapus: sisa modal menjadi kerugian pada bulan penghapusan.
- Retur barang: memakai modal penjualan asal.

## 10. Daftar keputusan bisnis yang masih terbuka

Sebelum implementasi, pemilik harus menetapkan hasil yang diharapkan untuk:
1. Retur setelah pembayaran sebagian/lunas dan refund.
2. Retur pembelian ke pemasok.
3. Diskon dan potongan harga: dampaknya pada omzet dan HPP.
4. Kerusakan/kehilangan stok dan penurunan nilai.
5. Alokasi biaya jasa dan bahan perawatan.
6. Biaya atau potongan saat menjual emas ke pengepul.
7. Perlakuan saldo negatif per jenis akun.
8. Perubahan saldo awal ketika sudah ada histori dan rekonsiliasi.
9. Penghapusan/arsip master yang masih direferensikan histori.

Agen AI boleh menyusun opsi dan dampak, tetapi tidak boleh memilih kebijakan akuntansi atas nama pemilik.

## 11. Pemeriksaan sebelum mengubah rumus

- Identifikasi definisi bisnis yang dimaksud.
- Telusuri seluruh pemakai angka (Beranda, Laporan, CSV, kontak, ringkasan, dan ekspor).
- Buat contoh hitung dengan angka konkret dan hasil yang disepakati.
- Tambahkan tes untuk kasus normal, batas, pembatalan, dan data lama.
- Pastikan layar dan CSV memakai sumber hitung yang sama.
- Perbarui dokumen ini bila kebijakan berubah.
