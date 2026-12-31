# Strategi Pengujian PSA Business

Status: **Standar yang direkomendasikan untuk perubahan berikutnya**. Jumlah tes yang pernah dilaporkan pada serah-terima bukan bukti bahwa semua skenario di dokumen ini sudah diuji.

## 1. Perintah dasar

Sebelum perubahan:
```bash
npm ci
npm run lint
npm test
npm run build
```

Sebelum push ke `preview`, seluruh perintah harus berhasil. Jika lingkungan tidak dapat memasang paket atau perintah tidak dapat dijalankan, laporkan keterbatasan; jangan menyatakan lulus.

## 2. Piramida pengujian

### A. Tes domain/unit

Wajib untuk rumus dan aturan bisnis:
- saldo akun, transfer, modal, prive, dan dampak kas emas;
- klasifikasi transaksi dan kategori;
- HPP snapshot, rata-rata tertimbang, dan retur;
- saldo stok dari baseline dan mutasi;
- sisa tagihan, cicilan, pembatalan dan koreksi;
- kunci periode;
- penanda penyesuaian kas;
- hasil emas.

Setiap aturan penting memiliki kasus normal, batas, negatif/ditolak, dan pembatalan.

Angka acuan lintas layar, CSV, saldo, dan stok ada di `src/domain/bookkeeping/__tests__/skenarioAcuan.test.ts`. Perubahan angka di sana berarti perubahan aturan: minta persetujuan pemilik dulu.

### B. Tes integrasi data

Wajib saat menyentuh penyimpanan, migrasi, backup, atau merge:
- baca data skema lama;
- migrasi ke skema saat ini;
- validasi integritas dan referensi;
- simpan lalu muat ulang;
- backup lalu restore;
- kegagalan tulis tidak merusak buku sebelumnya;
- penggabungan ulang tidak menggandakan dampak;
- konflik edit/void diuji dalam urutan A→B dan B→A;
- data contoh dan buku kosong tidak menimpa salinan buku asli.

### C. Tes UI/alur pengguna

Untuk alur kritis, pastikan pengguna melihat alasan penolakan dan data isian tidak hilang:
- catat dan koreksi transaksi;
- penjualan stok saat stok tidak cukup;
- buat tagihan dan catat pembayaran;
- void transaksi;
- pulihkan dan gabungkan cadangan;
- penguncian bulan;
- pembelian/penjualan/batal emas.

## 3. Skenario pembukuan sebagai fixture

Gunakan fixture kecil dengan angka yang dapat dihitung manual. Setiap skenario harus menuliskan:
- keadaan awal;
- aksi pengguna;
- hasil kas per akun;
- hasil stok;
- sisa piutang/utang;
- nilai HPP/omzet/hasil emas;
- hasil yang diharapkan pada layar dan CSV.

Jangan hanya menguji bahwa fungsi mengembalikan angka tertentu tanpa menjelaskan skenario bisnisnya.

## 4. Pengujian merge dua perangkat

Minimal:
1. Buku A dan B berasal dari snapshot sama.
2. A menambah transaksi, B menambah transaksi berbeda.
3. A mengoreksi entitas, B mengoreksi entitas yang sama.
4. Satu perangkat melakukan void, perangkat lain masih memiliki versi aktif.
5. Pembayaran tagihan berubah di kedua perangkat.
6. Mutasi stok dan transaksi terkait bertemu.
7. Perbedaan jam perangkat.
8. Penggabungan diulang.
9. Urutan penggabungan dibalik.

Kriteria: tidak ada duplikasi dampak uang/stok, void tidak hidup kembali secara tidak sengaja, konflik dapat dijelaskan, dan hasil tidak bergantung pada urutan bila kebijakan menyatakan operasi harus komutatif.

Jangan menjanjikan komutativitas untuk kasus yang kebijakan konflik belum tetapkan; tandai sebagai keputusan terbuka.

## 5. Pengujian antarmuka dan perangkat

- Periksa lebar 360 px: header, navigasi bawah, dialog, toast, dan tombol.
- Periksa ukuran teks besar dan keyboard HP.
- Uji offline setelah service worker siap pada alamat produksi.
- Uji preview dan produksi sebagai lingkungan terpisah.
- Uji pada kedua HP pemilik sebelum rilis yang berisiko terhadap data.

Uji browser otomatis bukan pengganti uji perangkat nyata.

## 6. Gerbang rilis

Perubahan dianggap siap untuk ditinjau bila:
- lint, seluruh tes, dan build lulus;
- tes baru mencakup perilaku yang diubah;
- tidak ada perubahan aturan bisnis tak disetujui;
- data lama tetap dapat dibaca;
- dokumentasi terkait diperbarui;
- PR menjelaskan yang berubah, bukti tes, yang belum diuji, dan risiko.

Hanya pemilik yang menggabungkan PR ke `main`. Sebelum rilis yang menaikkan skema, ikuti prosedur cadangan dan pembaruan dua HP pada `AGENTS.md` serta `SERAH-TERIMA.md`.
