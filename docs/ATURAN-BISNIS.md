# Aturan Bisnis dan Peta Sistem PSA-Business

Acuan wajib sebelum mengubah angka, data, atau laporan. Status: **Berlaku** (kebijakan diputuskan; bukti implementasi harus diperiksa terpisah), **Cacat** (perilaku kode yang salah, jangan ditiru), **Usulan** (menunggu keputusan pemilik), **Perlu verifikasi** (bukti belum cukup).

Dokumen pendamping:
- `ACCOUNTING-POLICY.md`: definisi angka dan pengakuan.
- `DOMAIN-MODEL.md`: entitas dan invarian.
- `DATA-DICTIONARY.md`: field dan format.
- `ARCHITECTURE.md`: peta tanggung jawab kode.
- `TEST-STRATEGY.md`: cara membuktikan perubahan.
- `DECISIONS/README.md`: register keputusan teknis.

## 1. Usaha
- Toko perhiasan imitasi dengan jasa (perawatan, sepuh, patri, reparasi, pesanan) dan buyback emas. 2 pemilik, tanpa tim IT, HP Android.
- Buyback: beli dari konsumen, jual ke pengepul. **Toko tidak menjual emas ke konsumen dan tidak menyimpan stok emas dagangan.**
- Tanpa server dan layanan berbayar.

## 2. Istilah angka (Berlaku)
| Istilah | Arti |
|---|---|
| Saldo akun | Saldo awal + masuk + modal - keluar - prive +/- transfer +/- uang emas |
| Selisih Kas | Masuk - keluar usaha bulan itu. Tanpa modal, prive, transfer, emas, penyesuaian kas. **Bukan laba.** |
| Laba kotor estimasi | Hanya penjualan yang tertaut stok, dikurangi modal saat transaksi |
| Modal barang | Rata-rata tertimbang dari `baseCost` + belanja bertanda `affectsCost` |
| Hasil emas | Uang jual - harga beli, diakui pada bulan jual |
| Kekayaan bersih | Kas + stok (harga modal) + emas disimpan + piutang + peralatan - utang |

## 3. Invarian (jangan dilanggar)
1. Uang disimpan sebagai rupiah bulat.
2. Transaksi dan catatan emas dibatalkan (void), tidak dihapus. Void tidak bisa dibalik.
3. Stok = `openingStock` + mutasi. Tidak boleh minus lewat input; gabung 2 HP bisa menghasilkan minus dan harus diperingatkan.
4. Buyback emas tidak masuk `transactions`. Setiap ringkasan atau ekspor uang wajib menghitungnya atau menyatakan belum termasuk.
5. Bulan terkunci menolak perubahan uang dan jumlah stok. Nama dan harga barang tetap bisa diubah.
6. Perubahan struktur data wajib menaikkan skema, punya migrasi, dan tes.
7. Saldo akun boleh menjadi minus sesuai kondisi nyata; alur yang berpotensi membuatnya minus harus memberi peringatan yang jelas, bukan diam-diam mengubah atau menolak pencatatan.
8. Kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`.
10. Klasifikasi retail, jasa, retur, dan belanja stok memakai metadata kategori di `src/domain/accounting/classify.ts`. Penyesuaian Kas masih memakai penanda teks sistem pada skema 6; migrasi A2 skema 7 belum dilakukan.
9. Klasifikasi laporan tidak boleh bergantung pada teks isian pengguna. (A2 sebagian: Penyesuaian Kas masih dikenali lewat nomor nota ditambah teks sistem.)

## 4. Aturan kejadian
| Kejadian | Aturan | Status |
|---|---|---|
| Jual bon | Stok keluar saat piutang dicatat; pendapatan dan modal diakui sebanding uang diterima | Berlaku |
| Batal piutang barang | Stok kembali hanya bila belum ada pembayaran aktif | Berlaku |
| Retur | Mengurangi omzet dan modal pada bulan retur; bulan itu boleh minus, margin % disembunyikan bila modalnya minus | Berlaku (keputusan pemilik, 31 Des 2026) |
| Jasa lewat tagihan/DP | Diklasifikasikan sebagai jasa | Usulan (kode: Cacat A4) |
| Pembayaran tagihan | Tanggal tidak boleh sebelum Tanggal Tagihan; catatan lama tetap bisa dibaca dan dikoreksi selama tanggalnya tidak diubah | Berlaku |
| DP pesanan | Diakui saat uang diterima | Berlaku (label "Pesanan belum selesai": Usulan) |
| Koreksi pembayaran tagihan | Jenis dan kategori tidak bisa diubah | Berlaku |
| Batas nominal | Maksimal Rp 50.000.000 per transaksi | Berlaku |

### 4.1 Matriks piutang berbarang (skema 6)

| Skenario | Dampak stok | Dampak kas/laporan | Status |
|---|---|---|---|
| Piutang barang dibuat tanpa DP | Stok berkurang saat tagihan dicatat | Belum ada kas masuk, omzet, atau HPP yang diakui | Berlaku |
| Piutang barang dibuat dengan DP | Stok berkurang saat tagihan dicatat | DP dicatat sebagai transaksi masuk; omzet dan HPP diakui proporsional terhadap DP | Berlaku |
| Cicilan/pelunasan | Tidak ada mutasi stok tambahan | Kas masuk dan omzet/HPP diakui proporsional terhadap pembayaran | Berlaku |
| Dibatalkan sebelum pembayaran aktif | Stok kembali melalui perhitungan ulang stok tagihan | Riwayat tagihan tetap tercatat sebagai dibatalkan | Berlaku |
| Dibatalkan setelah ada pembayaran aktif | Stok tidak dikembalikan otomatis | Pembayaran/riwayat tetap tersimpan; bila barang benar-benar kembali, pemilik perlu membatalkan pembayaran atau mengoreksi stok secara terpisah | Berlaku |
| Hapus permanen tanpa transaksi pembayaran tertaut | Perhitungan stok tagihan diperbarui; stok kembali bila tagihan aktif sebelumnya mengurangi stok | Catatan tagihan dihapus dari daftar aktif | Berlaku |
| Hapus permanen setelah ada transaksi pembayaran tertaut | Tidak dilakukan | Ditolak; gunakan Batalkan/Arsipkan agar jejak pembayaran tetap utuh | Berlaku |
| Gabung dua HP | Stok dihitung ulang dari baseline, mutasi, dan penyelesaian stok tagihan | Pembayaran disatukan berdasarkan identitas catatan; penggabungan ulang tidak boleh menggandakan dampak | Berlaku; uji skenario khusus tetap wajib |

**Batas keputusan:** retur atas piutang barang yang baru dibayar sebagian/lunas, pengembalian uang, dan pengubahan kuantitas setelah cicilan belum memiliki aturan bisnis yang disetujui. Jangan menambah perilaku baru untuk skenario tersebut tanpa keputusan pemilik.

### 4.2 Matriks izin saat bulan terkunci (skema 6)

| Aksi | Saat bulan terkait terkunci | Catatan |
|---|---|---|
| Tambah transaksi | Ditolak bila tanggal transaksi berada pada bulan terkunci | Berlaku |
| Koreksi transaksi | Ditolak bila bulan tanggal transaksi baru atau bulan transaksi asli terkunci | Berlaku |
| Batalkan transaksi (void) | Ditolak bila bulan transaksi terkunci | Berlaku |
| Catat pembayaran tagihan | Ditolak bila tanggal pembayaran berada pada bulan terkunci | Berlaku |
| Buat/koreksi/batalkan/hapus tagihan | Ditolak bila bulan tanggal tagihan terkunci | Berlaku |
| Ubah jumlah stok / penyesuaian stok | Ditolak untuk perubahan jumlah pada bulan terkunci | Berlaku |
| Ubah nama atau harga barang | Diizinkan | Tidak mengubah jumlah stok |
| Ubah saldo awal akun | Ditolak bila ada bulan terkunci dan nilai saldo awal berubah | Berlaku |
| Tambah peralatan yang dibeli dari akun | Ditolak bila transaksi uang keluarnya bertanggal pada bulan terkunci | Berlaku |
| Tambah peralatan yang sudah dimiliki / ubah data master peralatan | Tidak diblokir oleh kunci bulan saat ini | Tidak membuat transaksi kas baru; validasi tanggal kejadian tetap berlaku |
| Cocokkan kas tanpa transaksi penyesuaian | Riwayat pemeriksaan dapat disimpan | Tidak mengubah saldo akun |
| Cocokkan kas dengan transaksi penyesuaian otomatis | Ditolak bila tanggal penyesuaian berada pada bulan terkunci | Berlaku |

Matriks ini menjelaskan perilaku skema 6 yang terlihat di validator dan reducer. Bila aturan produk hendak diperketat (misalnya mengunci seluruh perubahan peralatan), itu perubahan kebijakan terpisah, bukan bagian refaktor teknis.

### 4.3 Keputusan pemilik 1 Januari 2027

Disetujui pemilik. **Belum diimplementasikan**: kode saat ini masih berperilaku lama, jadi perbedaannya dicatat sebagai Cacat. Pelaksanaannya menyentuh struktur data dan wajib lewat migrasi dan tes.

| Kode | Aturan | Status |
|---|---|---|
| K-1 | Membatalkan transaksi beli peralatan ikut menonaktifkan peralatannya, dengan dialog konfirmasi | Berlaku (kode: Cacat; baru ada peringatan) |
| K-2 | Belanja stok secara utang: tagihan ditautkan ke barang, stok dan modal naik saat barang diterima, pembayarannya dihitung belanja stok (bukan biaya operasional) | Berlaku (kode: Cacat) |
| K-3 | Piutang barang tak tertagih: aksi "Hapus piutang", sisa modal diakui sebagai kerugian pada bulan penghapusan | Berlaku (kode: Cacat) |
| K-4 | Retur barang wajib merujuk penjualan asal; modal memakai `unitCost` asal dan jumlah retur tidak boleh melebihi yang terjual | Berlaku (kode: Cacat) |

## 5. Peta modul
| Ubah | Berkas | Ikut diperiksa |
|---|---|---|
| Aksi data | `domain/bookkeeping/reducer.ts`, `goldActions.ts`, `validators.ts` | `merge.ts`, tes reducer |
| Angka laporan | `utils/analytics.ts`, `gold.ts` | Beranda, Laporan, CSV di `BookkeepingContext.tsx` |
| Struktur data | `types/bookkeeping.ts`, `migrations.ts` | `merge.ts`, `backupPreview.ts`, data contoh, tes migrasi |
| Penyimpanan | `bookStore.ts`, `storage.ts` | Pemulihan, tes persistensi |
| Kategori & klasifikasi | `src/data/categories.ts`, `src/domain/accounting/classify.ts` | Metadata retail/jasa/retur/belanja stok; alias nama lama belanja stok tetap eksplisit |

## 6. Cara kerja agen AI
1. Baca `AGENTS.md`, `docs/README.md`, lalu dokumen yang relevan.
2. Bila aturan berstatus Usulan atau tidak tertulis, tanyakan pemilik; jangan menebak.
3. Cacat: tulis tes yang gagal dulu, baru perbaiki.
4. Sebelum push: `npm run lint && npm test && npm run build`.
5. Laporkan yang dijalankan, yang belum, dan risikonya. Perbarui dokumentasi yang terkait dalam PR yang sama.
6. Bedakan keputusan bisnis, fakta implementasi, cacat, dan rekomendasi AI.

## 7. Selesai berarti
Tes lulus; diuji di lebar 360 px; angka layar = CSV; cadangan lama masih bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan data.
