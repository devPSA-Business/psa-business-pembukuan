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
7. Kunci penyimpanan lewat `storageKey()`; teks CSV lewat `csvText()`.
8. Klasifikasi laporan tidak boleh bergantung pada teks isian pengguna. (A2 sebagian: Penyesuaian Kas masih dikenali lewat nomor nota ditambah teks sistem.)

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

## 5. Peta modul
| Ubah | Berkas | Ikut diperiksa |
|---|---|---|
| Aksi data | `domain/bookkeeping/reducer.ts`, `goldActions.ts`, `validators.ts` | `merge.ts`, tes reducer |
| Angka laporan | `utils/analytics.ts`, `gold.ts` | Beranda, Laporan, CSV di `BookkeepingContext.tsx` |
| Struktur data | `types/bookkeeping.ts`, `migrations.ts` | `merge.ts`, `backupPreview.ts`, data contoh, tes migrasi |
| Penyimpanan | `bookStore.ts`, `storage.ts` | Pemulihan, tes persistensi |
| Kategori | `data/categories.ts` | Daftar belanja stok di `reducer.ts` dan `analytics.ts`, pencocokan teks "jasa"/"penjualan" |

## 6. Cara kerja agen AI
1. Baca `AGENTS.md`, `docs/README.md`, lalu dokumen yang relevan.
2. Bila aturan berstatus Usulan atau tidak tertulis, tanyakan pemilik; jangan menebak.
3. Cacat: tulis tes yang gagal dulu, baru perbaiki.
4. Sebelum push: `npm run lint && npm test && npm run build`.
5. Laporkan yang dijalankan, yang belum, dan risikonya. Perbarui dokumentasi yang terkait dalam PR yang sama.
6. Bedakan keputusan bisnis, fakta implementasi, cacat, dan rekomendasi AI.

## 7. Selesai berarti
Tes lulus; diuji di lebar 360 px; angka layar = CSV; cadangan lama masih bisa dipulihkan; gabung 2 HP dua kali tidak menggandakan data.
