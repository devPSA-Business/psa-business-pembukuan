# Aturan kerja untuk asisten AI

Proyek: PSA-Business, pembukuan toko perhiasan imitasi (2 pemilik, tanpa tim IT). Bahasa antarmuka dan laporan: Indonesia.

Sebelum mengubah angka, data, atau laporan, baca `docs/ATURAN-BISNIS.md`. Status pekerjaan dan rencana: `docs/SERAH-TERIMA.md`. Skill `psa-it-team` tidak berlaku untuk repo ini (stack dan model usahanya berbeda).

## Alur wajib
1. Kerjakan di branch `preview`, disinkronkan dulu dengan `main`. Jangan push ke `main`.
2. Sebelum push: `npm run lint && npm test && npm run build`.
3. Pemilik menguji di alamat `/preview/`.
4. Buat pull request `preview` -> `main`. **Pemilik yang menggabungkan.**

## Batasan
- Jangan ubah struktur data tanpa migrasi dan tes.
- Semua kunci penyimpanan memakai `storageKey()` di `src/utils/namespace.ts`.
- Tanpa server, akun, atau layanan berbayar. Pustaka baru perlu alasan tertulis.
- Transaksi dibatalkan (void), bukan dihapus. Stok tidak boleh minus.
- Jangan simpan token, kata sandi, atau file cadangan usaha di repo (repo ini publik).
- Satu perbaikan satu commit, pesan dalam bahasa Indonesia.
- Pesan commit dan laporan hanya menyebut yang benar-benar ada di diff. Cocokkan dengan `git diff --stat` sebelum commit.

## Aturan uang dan tampilan
- Buyback Emas tidak masuk `transactions`. Setiap tampilan, ringkasan, atau ekspor uang baru wajib menghitung emas, atau menulis jelas bahwa emas belum termasuk.
- Teks bebas pada ekspor CSV wajib lewat `csvText()` di `src/utils/csv.ts`.
- Aksi yang memindahkan uang emas (jual, beli-langsung-jual, batal) wajib dikonfirmasi dengan dialog yang menyebut angkanya.
- Perubahan tampilan diuji pada lebar 360 px: header, navigasi bawah, dialog, dan notifikasi tidak saling menutupi.
- "Lulus" hanya untuk yang benar-benar dijalankan. Selain itu tulis "Perlu verifikasi".

## Sebelum rilis yang menaikkan versi data
- Pemilik mencadangkan data kedua HP ke luar HP, lalu memperbarui kedua HP pada hari yang sama.
- Bila rilis bermasalah, perbaiki maju. Kode lama menolak data versi baru: data tidak diubah, tetapi aplikasi terkunci di layar pemulihan. Jangan pilih mulai buku baru di layar itu.

## Istilah dan desain
- Panduan tampilan ada di `DESIGN.md` (token warna, ukuran ketukan, lapisan, istilah).
- Teks antarmuka memakai istilah baku: "Tagihan" (menu), "Piutang" (pelanggan berutang), "Utang" (toko berutang). Tulis "utang", bukan "hutang".
- Nilai yang tersimpan di data (mis. `direction: 'hutang'`, nama kategori "Hutang & Pengeluaran Lain") jangan diganti tanpa migrasi dan tes.
- Jangan menambah warna heksa baru di komponen; pakai token di `src/index.css`.

## Laporan akhir
Sebutkan yang selesai, cara mengujinya, yang belum diuji, dan risikonya.
