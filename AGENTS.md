# Aturan kerja untuk asisten AI

Proyek: PSA-Business, pembukuan toko perhiasan imitasi (2 pemilik, tanpa tim IT). Bahasa antarmuka dan laporan: Indonesia.

## Konteks wajib
Sebelum mengubah angka, data, atau laporan, baca berurutan:
1. `docs/README.md` — indeks dokumentasi dan otoritas sumber.
2. `docs/ATURAN-BISNIS.md` — aturan bisnis, status, dan peta modul.
3. `docs/ACCOUNTING-POLICY.md` — definisi angka dan kebijakan pengakuan.
4. `docs/DOMAIN-MODEL.md` — entitas, hubungan, dan invarian.
5. `docs/ARCHITECTURE.md` — batas tanggung jawab kode.
6. `docs/DATA-DICTIONARY.md` — arti field dan format data.
7. `docs/TEST-STRATEGY.md` — bukti yang diwajibkan.
8. `docs/SERAH-TERIMA.md` — status pekerjaan; cocokkan dengan repo aktual.

Baca `DESIGN.md` bila menyentuh layar dan `UJI-HP.md` sebelum menyatakan pengujian perangkat selesai. Skill `psa-it-team` tidak berlaku untuk repo ini (stack dan model usahanya berbeda).

## Alur wajib
1. Kerjakan di branch `preview`, disinkronkan dulu dengan `main`. Jangan push ke `main`.
2. Sebelum push: `npm run lint && npm test && npm run build`.
3. Pemilik menguji di lingkungan pratinjau.
4. Buat/perbarui pull request `preview` -> `main`. **Pemilik yang menggabungkan.**
5. Sebelum pekerjaan besar, terutama migrasi, periksa PR terbuka dan minta pemilik merilis perubahan sebelumnya bila diperlukan.

## Batasan
- Jangan ubah struktur data tanpa migrasi dan tes.
- Semua kunci penyimpanan memakai `storageKey()` di `src/utils/namespace.ts`.
- Tanpa server, akun, atau layanan berbayar. Pustaka baru perlu alasan tertulis.
- Transaksi dibatalkan (void), bukan dihapus. Stok tidak boleh minus lewat input; hasil merge minus harus diperingatkan sesuai kebijakan.
- Jangan simpan token, kata sandi, atau file cadangan usaha di repo (repo ini publik).
- Satu perbaikan satu commit, pesan dalam bahasa Indonesia.
- Pesan commit dan laporan hanya menyebut yang benar-benar ada di diff. Cocokkan dengan `git diff --stat` sebelum commit.
- Pisahkan fakta kode, kebijakan yang disetujui pemilik, temuan cacat, dan rekomendasi AI. Jangan mengubah usulan menjadi kebijakan tanpa persetujuan.
- Refaktor yang diklaim tidak mengubah perilaku harus mempertahankan hasil domain; jangan menggabungkannya dengan perubahan kebijakan akuntansi.
- Untuk cacat, tulis tes reproduksi yang gagal sebelum memperbaiki implementasi.

## Aturan uang dan tampilan
- Buyback Emas tidak masuk `transactions`. Setiap tampilan, ringkasan, atau ekspor uang baru wajib menghitung emas, atau menulis jelas bahwa emas belum termasuk.
- Teks bebas pada ekspor CSV wajib lewat `csvText()` di `src/utils/csv.ts`.
- Aksi yang memindahkan uang emas (jual, beli-langsung-jual, batal) wajib dikonfirmasi dengan dialog yang menyebut angkanya.
- Perubahan tampilan diuji pada lebar 360 px: header, navigasi bawah, dialog, dan notifikasi tidak saling menutupi.
- Laporan tidak boleh menganggap Selisih Kas sebagai laba.
- Klasifikasi bisnis tidak boleh bergantung pada pencarian kata dalam teks kategori/catatan. Gunakan identitas atau metadata terstruktur yang telah disepakati; bila metadata belum ada, tandai sebagai celah dan jangan menebak.
- Teks antarmuka memakai istilah baku: "Tagihan" (menu), "Piutang" (pelanggan berutang), "Utang" (toko berutang). Tulis "utang", bukan "hutang".
- Nilai yang tersimpan di data (mis. `direction: 'hutang'`, nama kategori "Hutang & Pengeluaran Lain") jangan diganti tanpa migrasi dan tes.
- Jangan menambah warna heksa baru di komponen; pakai token di `src/index.css`.

## Data lama dan rilis
- Jangan menyimpulkan field yang hilang pada data lama dari judul/catatan teks bebas.
- Perubahan skema harus memeriksa migrasi, backup/restore, merge, data contoh, ekspor, dan tes.
- Sebelum rilis yang menaikkan versi data, pemilik mencadangkan data kedua HP ke luar HP, lalu memperbarui kedua HP pada hari yang sama.
- Bila rilis bermasalah, perbaiki maju. Kode lama menolak data versi baru: data tidak diubah, tetapi aplikasi terkunci di layar pemulihan. Jangan pilih mulai buku baru di layar itu.

## Dokumentasi
- Perubahan kebijakan memperbarui `docs/ATURAN-BISNIS.md` dan `docs/ACCOUNTING-POLICY.md`.
- Perubahan struktur data memperbarui `docs/DOMAIN-MODEL.md` dan `docs/DATA-DICTIONARY.md`.
- Perubahan batas modul memperbarui `docs/ARCHITECTURE.md`.
- Perubahan strategi pengujian memperbarui `docs/TEST-STRATEGY.md`.
- Keputusan teknis berdampak panjang dicatat di `docs/DECISIONS/`; jangan menandai ADR Accepted tanpa bukti persetujuan.
- Status pekerjaan dan risiko aktif dicatat di `docs/SERAH-TERIMA.md`.
- Jangan menyatakan lulus untuk hal yang tidak benar-benar dijalankan.

## Laporan akhir
Sebutkan yang selesai, commit/PR terkait, cara mengujinya, yang belum diuji, dan risikonya. Gunakan Bahasa Indonesia.