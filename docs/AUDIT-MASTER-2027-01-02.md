# Audit Master PSA Business — Revisi Final

**Tanggal dokumen:** 2 Januari 2027  
**Objek:** PSA Business Pembukuan — https://devpsa-business.github.io/psa-business-pembukuan/  
**Repository:** `devPSA-Business/psa-business-pembukuan`  
**Acuan kode:** `main` pada `b2876cfc18f69ddc7fc2aaffd16c99acc3c7aacf` (merge PR #28, sesuai catatan audit awal)  
**Jenis dokumen:** audit risiko dan rencana perbaikan; bukan sertifikasi keamanan, akuntansi, pajak, atau hukum  
**Status:** revisi editorial dan teknis atas audit awal; temuan belum otomatis dianggap selesai

---

## 0. Cara membaca dokumen ini

Dokumen ini memisahkan empat hal yang sebelumnya berisiko tercampur:

1. **Fakta yang diperiksa:** informasi yang terlihat pada file, konfigurasi, riwayat, atau hasil pengujian yang disebutkan.
2. **Temuan audit awal:** hasil yang dilaporkan auditor sebelumnya, tetapi tidak seluruhnya dijalankan ulang dalam revisi ini.
3. **Risiko/interpretasi:** dampak yang mungkin terjadi jika kondisi tertentu terpenuhi.
4. **Rekomendasi:** tindakan yang diusulkan, bukan keputusan bisnis baru.

### Tingkat bukti

| Penanda | Arti |
|---|---|
| **A — diperiksa ulang** | Isi file/dokumen terkait dibaca ulang pada `main` acuan dalam penyusunan revisi ini. |
| **B — dilaporkan audit awal** | Hasil pengujian atau pengamatan audit awal; belum dijalankan ulang pada revisi ini. |
| **C — inferensi risiko** | Penjelasan dampak yang masuk akal berdasarkan kondisi A/B; bukan bukti bahwa insiden pernah terjadi. |
| **D — perlu verifikasi** | Memerlukan pengujian langsung, bukti tambahan, atau pendapat ahli. |

**Batas penting:** revisi ini memeriksa ulang sejumlah dokumen proyek dan workflow, termasuk `AGENTS.md`, `docs/README.md`, `docs/ATURAN-BISNIS.md`, `docs/ACCOUNTING-POLICY.md`, `docs/PRATINJAU-TERPISAH.md`, `.github/workflows/pages.yml`, dan `.github/workflows/ci.yml`. Revisi ini **tidak** mengklaim telah menjalankan ulang lint, test, coverage, build, audit dependensi, browser test, atau uji perangkat. Angka hasil pengujian di bawah tetap merupakan laporan audit awal sampai ada bukti CI/log pengujian terbaru.

---

## Ringkasan satu halaman untuk pemilik

**Keputusan utama:** jangan gunakan preview pada browser/profil yang menyimpan data produksi. Jangan menganggap catatan berhasil tersimpan sebelum commit persisten selesai. Jangan mengubah aturan pembukuan selain keputusan yang sudah disetujui.

### Tiga risiko yang perlu perhatian segera

| Risiko | Mengapa penting | Tindakan |
|---|---|---|
| **SEC-01A — Build** | Kode preview pernah dijalankan dalam job build produksi; kode preview yang tidak tepercaya dapat memengaruhi proses build. | Pisahkan job/workflow. Job build hanya memiliki `contents: read`; izin deploy hanya pada job deploy. |
| **SEC-01B — Runtime** | Selama preview berada di `/preview/` pada origin yang sama, kode preview berpotensi mengakses penyimpanan origin produksi. | Pindahkan preview ke origin berbeda. Sampai itu terbukti, jangan buka preview di profil browser produksi. |
| **T-01 — Commit simpan** | State UI dapat berubah sebelum data persisten berhasil ditulis. Retry naif dapat membuat transaksi ganda. | Jalur simpan khusus: hitung hasil → commit → baru ubah state UI. Kunci mutasi selama commit dan cegah retry duplikat. |

### Urutan kerja

1. **Isolasi preview:** siapkan alamat pada origin berbeda dan uji aksesnya. Setelah alamat baru terbukti, hapus seluruh langkah preview dari workflow Pages produksi. Artefak preview yang disalin ke produksi hanya boleh menjadi mitigasi transisi, bukan desain akhir.
2. **Perbaiki T-01:** gunakan jalur simpan yang menunggu commit, menolak mutasi bersamaan, dan aman terhadap retry/klik ganda.
3. **Implementasikan K-1 sampai K-4:** ikuti keputusan pemilik yang sudah berstatus Berlaku; jangan menganggap A4 sudah disetujui.
4. **Buktikan cadangan/pemulihan dan uji pada dua HP.**

### Status saat ini

Dokumen ini adalah audit dan rencana kerja, bukan bukti bahwa risiko telah ditutup. Pemeriksaan kode, tes penyimpanan gagal, uji origin preview, uji Android, dan penerimaan pemilik tetap harus dibuktikan secara terpisah. PR #29 hanya mengubah dokumentasi dan tidak boleh dianggap sebagai perbaikan teknis.

--- 

## 1. Putusan eksekutif

### Putusan

**Fondasi aplikasi layak dipertahankan dan tidak perlu ditulis ulang. Namun, aplikasi belum layak dinyatakan aman sebagai satu-satunya catatan usaha sampai risiko P0 dan cacat integritas pembukuan/penyimpanan P1 ditangani serta diverifikasi.**

Prioritas tertinggi bukan menambah fitur atau merombak UI. Prioritasnya adalah:

1. Menghentikan jalur eksekusi kode branch `preview` di proses build produksi.
2. Memastikan data hanya dinyatakan tersimpan setelah penulisan persisten berhasil.
3. Menyelesaikan cacat pembukuan yang sudah disetujui pemilik, tanpa mengarang kebijakan baru.
4. Membuktikan cadangan dan pemulihan dapat dilakukan oleh pemilik pada dua HP.
5. Melakukan uji alur nyata pada Android dan bersama dua pemilik.

### Ringkasan area

| Area | Penilaian | Catatan |
|---|---|---|
| Arsitektur | Baik sebagai fondasi | Domain dan UI dipisahkan; pendekatan offline-first sesuai kebutuhan saat ini. |
| Keamanan rilis | **Kritis — P0** | Workflow produksi masih mengambil dan menjalankan kode dari `preview` saat membangun situs utama. |
| Integritas penyimpanan | Tinggi — P1 | Audit awal melaporkan notifikasi sukses mendahului commit IndexedDB; perlu reproduksi dan tes kegagalan. |
| Ketepatan pembukuan | Tinggi — P1 | Empat cacat K-1–K-4 telah dicatat sebagai keputusan pemilik, tetapi implementasi dilaporkan belum mengikuti keputusan tersebut. |
| Ketahanan data | Tinggi — P1 | Data lokal per perangkat; cadangan dan proses penggabungan memerlukan SOP dan uji pemulihan. |
| Perlindungan data | Sedang — P2 | PIN bukan enkripsi data; berkas cadangan memuat informasi usaha dalam bentuk yang dapat dibaca. |
| Pengujian | Perlu penguatan | Cakupan UI/context dilaporkan rendah; perlu tes alur kritis, bukan mengejar angka coverage semata. |
| Aksesibilitas dan UX | Cukup baik, belum tuntas | Audit otomatis awal baik pada enam layar, tetapi uji HP asli dan uji pengguna belum dilakukan. |
| Kepatuhan | Perlu verifikasi ahli | Kewajiban usaha emas, pajak, dan perlindungan data bergantung pada fakta/status usaha serta aturan yang berlaku. |

### Hal yang perlu dipertahankan

- Tidak menulis ulang aplikasi tanpa alasan yang terukur.
- Tidak mengubah aturan akuntansi di dalam refaktor teknis.
- Pemisahan arus kas, estimasi laba kotor, dan posisi usaha.
- Pembatalan transaksi dengan jejak riwayat, bukan penghapusan sembarangan.
- Validasi skema, migrasi, penulisan IndexedDB, serta mekanisme cadangan/pemulihan yang sudah ada.
- Aplikasi offline-first tanpa menambahkan server atau layanan berbayar sebelum kebutuhan terbukti.
- Antarmuka yang tenang dan mudah dipahami oleh dua pemilik non-IT.

---

## 2. Ruang lingkup, metode, dan batas

### Acuan dan standar

ISO/IEC 25010, OWASP ASVS/Top 10, dan WCAG 2.2 AA dipakai sebagai **referensi daftar periksa**, bukan dasar klaim sertifikasi atau kepatuhan penuh.

### Pemeriksaan yang dilaporkan audit awal

Audit awal menyatakan telah:
- Membaca workflow, konfigurasi, dokumentasi, dan modul kritis.
- Menjalankan lint, tes, coverage, build, dan `npm audit`.
- Menguji build lokal pada Chromium dengan lebar 360 px, axe-core, mode offline, dan data sintetis.
- Mengukur performa desktop sampai 30.000 transaksi.

Hasil tersebut perlu dipertahankan bersama log atau artefak CI yang dapat diperiksa. Revisi dokumen ini tidak mengulang pengujian tersebut.

### Batas audit

Belum ada bukti pengujian berikut:
- HP Android fisik, termasuk keyboard virtual dan perpindahan antar-aplikasi.
- Menu Bagikan/unduh pada browser HP.
- Semua alur interaksi pada situs produksi yang sedang tayang.
- Uji penetrasi atau simulasi penyerang yang benar-benar menjalankan eksploit.
- Pemeriksaan semua berkas dan semua jalur kode baris demi baris.
- Validasi akuntansi oleh akuntan dan validasi hukum/pajak oleh profesional terkait.
- Uji penerimaan bersama dua pemilik usaha.

### Skala prioritas

| Prioritas | Makna | Target usulan |
|---|---|---|
| P0 | Dapat memengaruhi keamanan atau integritas produksi secara langsung | Segera, sebelum penggunaan sebagai satu-satunya catatan |
| P1 | Berpotensi membuat data/angka salah atau hilang | Sebelum operasional penuh; target 2 minggu setelah P0 |
| P2 | Penguatan keamanan, ketahanan, dan verifikasi | 1–2 bulan |
| P3 | Pemeliharaan dan optimasi bertahap | Saat modul terkait disentuh |

Target waktu adalah sasaran pengelolaan, bukan janji bahwa semua pekerjaan dapat selesai dalam jangka tersebut.

---

## 3. Daftar temuan dan status

| ID | Temuan | Risiko | Prioritas | Status bukti |
|---|---|---:|---:|---|
| SEC-01A | Kode `preview` dijalankan dalam job build produksi | Kritis | **P0** | A untuk konfigurasi; C untuk dampak eksploit |
| SEC-01B | Preview `/preview/` berbagi origin dengan aplikasi produksi | Kritis | **P0** | A untuk konfigurasi; C untuk dampak akses storage |
| T-01 | Pesan sukses berpotensi muncul sebelum commit penyimpanan selesai | Tinggi | **P1** | B/C; perlu reproduksi |
| T-02 | Implementasi belum mengikuti empat keputusan pembukuan K-1–K-4 | Tinggi | **P1** | A untuk keputusan terdokumentasi; B untuk status implementasi |
| T-03 | Ketahanan data bergantung pada cadangan manual dan pemulihan yang belum dibuktikan rutin | Tinggi | **P1** | B/C |
| T-04 | Identitas penjual pada buyback emas tidak diwajibkan di skema | Tinggi, perlu verifikasi hukum | **P1** | B; perlu pendapat ahli |
| S-01 | Data lokal dan cadangan tidak terenkripsi oleh aplikasi | Sedang | **P2** | B |
| S-02 | Alur lupa PIN dapat menghapus data tanpa bukti cadangan/pemilik yang memadai | Sedang | **P2** | B |
| S-03 | Header keamanan web, pinning Action, dan isolasi cache perlu diperkuat | Sedang | **P2** | B; sebagian konfigurasi perlu dicek ulang |
| D-01 | Konflik gabung menggunakan waktu perangkat sebagai faktor keputusan | Sedang | **P2** | B |
| Q-01 | Tes komponen UI/context masih tipis | Sedang | **P2** | B |
| N-01 | Tata kelola kontribusi, lisensi, dan pengetahuan operasional perlu diperjelas | Sedang | **P2** | B |
| N-02 | Pajak dan perlindungan data pribadi belum memiliki alur produk/SOP memadai | Sedang | **P2** | D |
| P-01 | Seluruh buku diserialisasi/ditulis ulang pada perubahan | Rendah saat ini | **P3** | B |
| P-02 | Salinan darurat menggunakan localStorage dengan batas kuota terbatas | Rendah–Sedang | **P3** | B |
| M-01 | Warna literal tersebar dan sejumlah modul terlalu besar | Rendah | **P3** | B |
| M-02 | Dokumentasi/branch perlu dirapikan secara terkendali | Rendah | **P3** | B |

---

## 4. Temuan rinci dan tindakan yang direkomendasikan

### SEC-01A — Eksekusi kode preview dalam job build produksi

**Prioritas: P0 — Kritis | Status: risiko build terbuka sampai job dipisahkan**

**Bukti konfigurasi yang diperiksa ulang (A):**
- `.github/workflows/pages.yml` dipicu oleh push ke `main`, penyelesaian workflow `Periksa` pada branch `preview`, dan `workflow_dispatch`.
- Job build melakukan checkout `main`, memasang dependensi, menjalankan pemeriksaan/build produksi, lalu checkout branch `preview`, menjalankan `npm ci` dan Vite dari branch itu, kemudian menyalin hasilnya ke `dist/preview`.
- Dengan demikian, kode sumber preview dan skrip/dependensinya dieksekusi dalam job yang sama dengan proses persiapan hasil produksi.

**Jalur risiko:** konfigurasi Vite, skrip package, lifecycle scripts, atau dependensi yang dikendalikan branch preview dapat berjalan di runner yang juga memegang workspace build produksi. Kode tersebut berpotensi membaca/mengubah file workspace atau memanfaatkan kredensial yang tersedia di job. Eksploit dan penyalahgunaan token belum diuji; ini adalah analisis batas kepercayaan, bukan bukti insiden.

**Perbaikan yang diwajibkan:**
1. Jalankan build preview di job/workflow terpisah.
2. Job build preview dan job build produksi hanya diberi `contents: read`; jangan berikan `pages: write` atau `id-token: write` pada tingkat workflow.
3. Pindahkan `pages: write` dan `id-token: write` ke job deploy saja. Job deploy menerima hasil build statis yang diperlukan, bukan checkout atau eksekusi source preview.
4. Pada checkout job build, gunakan `persist-credentials: false` bila kredensial Git tidak diperlukan setelah checkout. Ini lapisan tambahan, bukan pengganti izin minimum.
5. Bila artefak preview masih disalin ke situs produksi selama masa transisi, perlakukan artefak sebagai input tidak tepercaya: validasi asal run, nama, dan path; hanya salin file statis; jangan menjalankan isi artefak.
6. Setelah alamat preview pada origin berbeda terbukti berjalan, **hapus seluruh langkah preview dari `.github/workflows/pages.yml` produksi**, termasuk unduh/ekstrak artefak preview, pemicu terkait, dan penyalinan ke `dist/preview`. Tidak boleh ada ketergantungan preview yang tersisa di workflow Pages produksi.

**Kriteria selesai SEC-01A:**
- Job build produksi tidak checkout, memasang dependensi, atau menjalankan source branch preview.
- Job build (produksi maupun preview) hanya memiliki `contents: read`.
- `pages: write` dan `id-token: write` hanya ada pada job deploy.
- `persist-credentials: false` diterapkan pada checkout yang tidak memerlukan kredensial lanjutan.
- Setelah origin preview baru tervalidasi, workflow produksi tidak lagi memuat langkah preview apa pun.
- Diff dan log Actions menunjukkan pemisahan tersebut.

### SEC-01B — Preview berbagi origin dengan aplikasi produksi

**Prioritas: P0 — Kritis | Status: risiko runtime terbuka selama `/preview/` masih disajikan dari origin produksi**

**Bukti konfigurasi (A):** aplikasi utama dan preview `/preview/` diterbitkan di origin GitHub Pages yang sama. Perbedaan path bukan batas keamanan browser. Kode yang berjalan pada origin sama dapat berinteraksi dengan storage origin yang sama, termasuk IndexedDB, localStorage, dan Cache Storage, sesuai API yang digunakan.

**Dampak potensial:** kode preview dapat membaca, mengubah, atau menghapus data lokal aplikasi produksi. Prefix key seperti `preview_` bukan isolasi keamanan. Tidak ada bukti bahwa penyalahgunaan telah terjadi.

**Rencana transisi dan desain akhir:**
1. Ikuti panduan `docs/PRATINJAU-TERPISAH.md` untuk menerbitkan preview pada **origin berbeda**. Organisasi GitHub terpisah adalah opsi yang disarankan dalam panduan; repo kedua pada akun yang sama tetapi tetap pada origin yang sama tidak menyelesaikan risiko. Yang menentukan adalah origin hasil akhir (skema, host, dan port), bukan nama repo atau organisasi semata.
2. Uji alamat baru pada browser/profil terpisah dengan data sintetis. Verifikasi host, origin, deployment, refresh deep-link, aset, dan tidak adanya akses ke storage produksi.
3. Selama alamat baru belum terbukti berjalan, jangan buka `/preview/` pada browser/profil yang menyimpan data produksi. Profil terpisah adalah mitigasi sementara berbasis prosedur, bukan penyelesaian risiko runtime.
4. **Artefak preview yang disalin ke produksi hanya boleh menjadi jembatan transisi.** Setelah origin baru terverifikasi, hapus seluruh jalur preview dari `pages.yml` produksi dan hentikan publikasi `/preview/` pada origin produksi.
5. Catat URL/origin baru dan hasil verifikasi dalam PR terpisah atau catatan rilis. Jangan menyatakan SEC-01B selesai hanya karena build job sudah dipisah.

**Kriteria selesai SEC-01B:**
- Preview aktif pada origin yang berbeda dari aplikasi produksi.
- URL baru diuji langsung dan hasilnya dicatat.
- Tidak ada lagi halaman atau aset preview yang diterbitkan di origin produksi.
- Pemilik memastikan profil/browser produksi tidak digunakan untuk preview.
- Uji memastikan data lokal produksi tidak dapat diakses dari origin preview.

**Catatan organisasi dan kepemilikan:** organisasi GitHub gratis dapat menjadi cara praktis mengelola repo preview pada host Pages terpisah. Pembuatan organisasi dan konfigurasi DNS/Pages membutuhkan tindakan pemilik. Jangan menyatakan berhasil sebelum URL aktual dapat dibuka dan diuji.

### T-01 — State UI berubah sebelum commit; retry berisiko menggandakan transaksi

**Prioritas: P1 — Tinggi | Status: perlu perbaikan dan reproduksi kegagalan**

Audit kode yang dilaporkan menunjukkan jalur saat ini memanggil `dispatch` sehingga state UI berubah sebelum efek penyimpanan IndexedDB menyelesaikan commit. Notifikasi sukses dapat muncul terlalu awal. **Mempertahankan isian form setelah kegagalan saja tidak cukup:** jika pengguna menekan Simpan lagi dan reducer menghitung/menerapkan transaksi terhadap state yang sudah berubah, transaksi dapat tercatat dua kali.

**Prinsip desain wajib:** untuk aksi simpan yang berasal dari form, jangan ubah state aplikasi optimistis sebelum commit. Urutannya harus:

**validasi dan hitung hasil dari state terkini → commit persisten → baru setState/perbarui UI dan efek sukses.**

**Rancangan perbaikan yang disarankan (tanpa mengubah seluruh `dispatch`):**
1. Buat jalur simpan khusus pada lapisan konteks/penyimpanan yang meniru pola `commitReplacement`: ambil snapshot state terkini, hitung next state/hasil transaksi secara deterministik tanpa menerapkannya ke UI, lalu tunggu operasi commit persisten.
2. Hanya setelah commit berhasil, terapkan next state ke state React/UI. Notifikasi sukses, struk, reset form, dan penutupan dialog hanya boleh berjalan setelah tahap ini.
3. Saat operasi simpan berlangsung, pasang mutex/flag transaksi di lapisan bersama agar **semua mutasi lain** yang dapat mengubah buku ditolak atau ditahan sampai commit selesai. Penguncian tombol Simpan saja tidak cukup bila ada jalur mutasi lain.
4. Kunci tombol Simpan untuk mencegah klik ganda. Gunakan identitas operasi/idempotency key atau pemeriksaan transaksi ekuivalen agar retry setelah timeout/hasil tidak pasti tidak membuat transaksi ganda.
5. Jika commit gagal, jangan terapkan next state ke UI. Pertahankan draft/input form untuk pemulihan, tampilkan kegagalan yang jelas, dan izinkan retry hanya setelah memastikan operasi sebelumnya tidak commit. Bila hasil commit tidak pasti, lakukan rekonsiliasi berdasarkan identitas operasi sebelum mengulang.
6. Pertahankan kontrak `dispatch` lama untuk aksi yang tidak berasal dari form dan migrasikan hanya jalur form yang perlu jaminan commit. Jangan mengubah semua pemanggilan `dispatch` menjadi async secara massal.

**Tes wajib:**
- Commit sukses: state UI berubah satu kali setelah commit; struk/notifikasi/reset terjadi sesudahnya.
- Commit gagal: state buku tidak berubah, draft form tetap ada, tidak ada notifikasi sukses atau struk.
- Klik Simpan berulang saat pending: hanya satu operasi yang diterima.
- Mutasi lain saat pending: ditolak/ditahan sesuai kontrak, tidak ada lost update.
- Retry setelah gagal: tepat satu transaksi tercatat.
- Hasil commit tidak pasti (misalnya timeout setelah transaksi tersimpan): rekonsiliasi idempotensi mencegah duplikasi.
- Dua aksi simpan yang berkompetisi: serialisasi/mutex menjaga urutan dan konsistensi state.

**Kriteria selesai:** bukti tes menunjukkan urutan hitung → commit → setState, tidak ada mutasi bersamaan selama commit, dan retry/klik ganda tidak menghasilkan transaksi ganda.

### T-02 — Empat cacat pembukuan yang telah disetujui pemilik

**Prioritas: P1 — Tinggi**

Dokumen `docs/ATURAN-BISNIS.md` yang diperiksa ulang mencatat keputusan pemilik tanggal 1 Januari 2027 untuk K-1 sampai K-4 sebagai **Berlaku**, tetapi implementasi masih ditandai Cacat. Dengan demikian, ini bukan lagi usulan kebijakan; ini adalah pekerjaan implementasi terhadap keputusan yang sudah dicatat.

| Kode | Keputusan yang berlaku | Dampak bila implementasi belum sesuai |
|---|---|---|
| K-1 | Membatalkan transaksi pembelian peralatan ikut menonaktifkan peralatan, dengan konfirmasi | Nilai peralatan/kekayaan bersih dapat terlalu tinggi |
| K-2 | Belanja stok secara utang ditautkan ke barang; stok dan modal naik saat barang diterima; pembayaran diklasifikasikan sebagai pembayaran belanja stok | Stok, modal, utang, dan biaya dapat salah klasifikasi |
| K-3 | Piutang barang tak tertagih dapat dihapus melalui aksi khusus; sisa modal menjadi kerugian pada bulan penghapusan | Piutang dan kerugian tidak tercermin benar |
| K-4 | Retur wajib merujuk penjualan asal; modal memakai unitCost asal; jumlah retur tidak melebihi jumlah terjual | HPP dan laba kotor dapat keliru |

**A4 — jasa melalui tagihan/DP:** dokumen aturan dan kebijakan akuntansi yang diperiksa ulang masih menyebut klasifikasi jasa lewat Tagihan/DP sebagai Usulan/cacat yang menunggu penyelesaian. Jangan menyatukan A4 dengan K-1–K-4 seolah-olah keputusan bisnisnya sudah disetujui. Pemilik perlu menyetujui aturan dan contoh kasus terlebih dahulu.

**Urutan implementasi yang wajib:**
1. Tulis skenario dan expected result untuk tiap K-1–K-4.
2. Buat tes domain yang gagal pada implementasi lama.
3. Rancang migrasi skema hanya jika perubahan struktur data memang diperlukan.
4. Periksa backup/restore, merge, data contoh, ekspor, laporan, dan kompatibilitas data lama.
5. Cadangkan kedua HP sebelum rilis migrasi.
6. Rilis dan perbarui kedua perangkat pada hari yang sama.
7. Verifikasi hasil angka dari transaksi contoh sebelum dipakai untuk keputusan usaha.

**Batas:** jangan mengubah aturan retur lain, refund, diskon, atau skenario piutang yang belum disetujui. Lihat daftar keputusan terbuka dalam `ACCOUNTING-POLICY.md`.

**Kriteria selesai:** tes per skenario lulus; angka layar dan CSV konsisten; migrasi dan pemulihan data lama lulus; pemilik menyetujui hasil uji bisnis.

### T-03 — Ketahanan data dan cadangan dua perangkat

**Prioritas: P1 — Tinggi**

Aplikasi offline-first menyimpan data pada browser/perangkat. Konsekuensinya, kehilangan perangkat, pembersihan data browser, kerusakan profil browser, atau kegagalan penyimpanan dapat menghilangkan catatan setelah cadangan terakhir.

Audit awal juga melaporkan bahwa tindakan unduh dapat ditandai sukses ketika browser baru memulai unduhan. Pemanggilan API unduh tidak membuktikan pemilik telah menyimpan berkas di lokasi aman.

**Perbaikan:**
- Tampilkan tanggal dan waktu cadangan terakhir yang berhasil diverifikasi.
- Bedakan status “unduhan dimulai” dengan “berkas cadangan diverifikasi”.
- Berikan cara memeriksa cadangan dengan memilih kembali berkas dan memvalidasi isinya.
- Tetapkan satu HP sebagai perangkat induk untuk proses gabung sementara.
- Alur dua arah: perangkat kedua mengirim cadangan, perangkat induk menggabungkan, lalu hasil gabungan dikirim kembali ke perangkat kedua.
- Lakukan latihan pemulihan berkala di profil/perangkat uji, bukan pada satu-satunya salinan aktif.
- Berikan peringatan jelas bila penyimpanan persisten tidak diberikan browser.
- Jangan pernah menghapus atau menimpa data aktif sebelum berkas cadangan lolos validasi.

**SOP minimum yang realistis:**
1. Setelah tutup toko, buat cadangan dari masing-masing HP.
2. Simpan salinan di lokasi di luar perangkat, dengan akses terbatas.
3. Catat tanggal cadangan dan perangkat asal.
4. Secara berkala lakukan uji pemulihan menggunakan profil uji.
5. Setelah penggabungan, periksa jumlah catatan, saldo, stok, dan konflik.

SOP harus sederhana. Jangan membuat alur yang memerlukan banyak istilah teknis atau langkah yang tidak dapat dipahami pemilik.

**Kriteria selesai:** dua pemilik dapat membuat, memindahkan, memverifikasi, menggabungkan, dan memulihkan cadangan mengikuti panduan tanpa bantuan pengembang; uji pemulihan tidak mengubah buku produksi.

### T-04 — Identitas penjual buyback emas

**Prioritas: P1 — Tinggi; dasar hukum perlu diverifikasi**

Audit awal menemukan field `sellerName` opsional. Informasi penjual dan deskripsi barang dapat membantu dokumentasi asal barang dan kehati-hatian transaksi.

Namun, jangan menyimpulkan bahwa satu field aplikasi tertentu diwajibkan oleh pasal hukum tertentu tanpa pendapat profesional. Pasal, ruang lingkup, jenis usaha, perizinan, dan kewajiban pencatatan perlu diperiksa oleh konsultan hukum yang memahami perdagangan emas dan aturan yang berlaku pada tanggal transaksi.

**Rekomendasi produk sementara:**
- Wajibkan nama penjual dan deskripsi barang pada catatan internal buyback, setelah pemilik menyetujui perubahan alur.
- Nomor kontak dapat menjadi data tambahan bila benar-benar diperlukan.
- Sediakan SOP pencatatan bukti kepemilikan/pernyataan penjual di luar aplikasi jika dibutuhkan.
- Jangan mengumpulkan NIK atau foto KTP di aplikasi sebelum dasar kebutuhan, retensi, akses, keamanan, dan penghapusan data ditetapkan.
- Buat SOP menolak/menunda transaksi bila identitas atau asal barang tidak meyakinkan; kriteria harus dikaji dengan ahli.

**Kriteria selesai:** kebutuhan field dan SOP disetujui pemilik; dasar hukum dan kewajiban dokumen diverifikasi profesional; data yang dikumpulkan dibatasi pada yang diperlukan.

### S-01 — Data dan cadangan tidak terenkripsi

**Prioritas: P2 — Sedang**

PIN aplikasi adalah pengunci akses antarmuka, bukan enkripsi otomatis atas seluruh data browser atau file cadangan. Audit awal melaporkan file JSON berisi informasi usaha yang dapat dibaca.

**Rekomendasi:**
- Pertahankan penjelasan yang jujur bahwa PIN bukan enkripsi.
- Pertimbangkan enkripsi cadangan opsional dengan Web Crypto (misalnya AES-GCM) dan derivasi kunci yang dirancang benar.
- Gunakan salt dan IV acak yang unik sesuai persyaratan algoritma.
- Rancang alur frasa sandi, pemulihan, dan verifikasi lintas perangkat sebelum implementasi.
- Sarankan keamanan layar kunci Android dan pembatasan penerima file cadangan.

**Trade-off:** frasa sandi hilang dapat membuat cadangan tidak dapat dipulihkan. Jangan mengimplementasikan enkripsi sebelum ada alur pemulihan yang dapat dipahami dua pemilik.

**Kriteria selesai:** cadangan terenkripsi dapat diuji pada perangkat lain; berkas salah/kunci salah ditolak dengan aman; dokumentasi menjelaskan bahwa kehilangan frasa sandi berarti kehilangan akses.

### S-02 — Penghapusan data setelah lupa PIN

**Prioritas: P2 — Sedang**

Audit awal melaporkan bahwa alur lupa PIN memungkinkan penghapusan data setelah konfirmasi teks tertentu. Perlindungan ini tidak mencegah pemegang perangkat menghapus data melalui pengaturan browser.

**Rekomendasi:**
- Tambahkan peringatan yang menjelaskan konsekuensi permanen.
- Minta pemilik membuat atau memilih cadangan yang valid sebelum penghapusan, bila secara teknis memungkinkan.
- Pertimbangkan masa tunggu yang dapat dibatalkan setelah PIN benar dimasukkan.
- Jangan membuat pemulihan akun palsu jika aplikasi tidak memiliki server/identitas terverifikasi.
- Pastikan data contoh dan buku produksi dibedakan dengan jelas.

**Kriteria selesai:** penghapusan tidak dapat terjadi akibat salah sentuh; pengguna memahami bahwa data lokal dan cadangan adalah hal berbeda; pemilik memiliki kesempatan membuat cadangan yang dapat diverifikasi.

### S-03 — Pengerasan web dan CI

**Prioritas: P2 — Sedang**

Audit awal mencatat CSP belum diterapkan, GitHub Actions menggunakan tag versi, dan service worker melakukan pencarian cache tanpa membatasi nama cache.

**Rekomendasi:**
- Susun Content Security Policy secara bertahap dan uji di mode report-only bila mekanisme hosting memungkinkan; meta CSP hanya mendukung sebagian direktif dan bukan pengganti header HTTP penuh.
- Pin GitHub Actions ke SHA commit yang ditinjau; tetapkan proses pembaruan berkala dengan Dependabot atau mekanisme setara.
- Batasi pembacaan/penghapusan cache ke nama cache aplikasi yang dikelola versi aktif.
- Terapkan izin minimum per job dan hindari token/secret yang tidak diperlukan.
- Uji PWA, instalasi, offline, update service worker, dan pemulihan setelah perubahan kebijakan.

**Kriteria selesai:** kebijakan tidak merusak aplikasi/PWA; Actions dipin dan dapat diperbarui; cache versi lama tidak mengganggu data/asset versi aktif.

### D-01 — Konflik penggabungan dua HP

**Prioritas: P2 — Sedang**

Audit awal melaporkan bahwa penggabungan menggunakan waktu perubahan perangkat sebagai salah satu dasar memilih versi catatan. Jam yang salah dapat membuat perubahan yang sebenarnya lebih baru kalah.

**Rekomendasi bertahap:**
1. Pastikan kedua HP menggunakan waktu otomatis.
2. Tampilkan perbedaan catatan yang berkonflik dalam pratinjau gabung.
3. Jangan diam-diam memilih versi ketika perbedaan berdampak pada uang, stok, atau status batal.
4. Untuk konflik penting, minta pemilik memilih atau hentikan gabung sampai konflik diselesaikan.
5. Pertimbangkan revisi model konflik/version vector hanya jika bukti operasional menunjukkan kebutuhan; jangan langsung menambah kompleksitas migrasi.

**Kriteria selesai:** uji jam maju/mundur, merge berulang, status void, dan konflik nilai menghasilkan peringatan yang dapat dimengerti; merge ulang tidak menggandakan dampak.

### Q-01 — Cakupan pengujian UI dan alur kritis

**Prioritas: P2 — Sedang**

Audit awal melaporkan coverage keseluruhan 57% statement/50% branch, komponen 13%/8%, dan context 41%/22%. Angka ini harus dikaitkan dengan laporan coverage dari commit yang diuji.

**Rekomendasi:**
- Utamakan tes alur kritis: Kasir, Catat, simpan gagal, void, backup/restore, merge dua HP, PIN, buyback emas, dan migrasi.
- Tambahkan uji asap browser pada CI.
- Tambahkan tes aksesibilitas untuk dialog, form, navigasi, dan status error.
- Jangan mengejar coverage global sebagai tujuan tunggal; tes harus membuktikan perilaku bisnis dan ketahanan.

**Kriteria selesai:** skenario kritis memiliki tes otomatis yang stabil; hasil CI dapat ditautkan ke commit; kegagalan tes menghentikan merge.

### N-01 — Tata kelola, lisensi, dan pengetahuan operasional

**Prioritas: P2 — Sedang**

Audit awal mencatat banyak identitas AI pada riwayat commit, belum menemukan bukti review manusia yang konsisten, dan repo publik belum memiliki lisensi.

**Rekomendasi:**
- Pemilik tetap menjadi pihak yang menyetujui merge dan rilis.
- Setiap PR menjelaskan dampak pengguna, risiko data, file yang berubah, dan bukti pengujian.
- Minta review kedua untuk perubahan keamanan, penyimpanan, migrasi, dan pembukuan. Review AI bukan pengganti review manusia/pemilik.
- Aktifkan 2FA dan gunakan token dengan hak minimum serta masa berlaku terbatas.
- Putuskan lisensi secara sadar. Jangan menganggap repo publik otomatis berarti bebas digunakan.
- Buat panduan “Bila ada masalah” berisi cadangan, pemulihan, pemeriksaan data, dan langkah kembali ke rilis stabil.

**Kriteria selesai:** lisensi diputuskan; prosedur review dan akses tertulis; pemilik dapat mengikuti panduan darurat.

### N-02 — Pajak dan perlindungan data pribadi

**Prioritas: P2 — Sedang; wajib verifikasi**

Audit awal mengangkat PPh final UMKM dan UU Perlindungan Data Pribadi. Angka tarif, ambang omzet, masa berlaku, pengecualian, dan kewajiban usaha dapat berubah serta bergantung pada status wajib pajak dan jenis kegiatan. Karena itu, angka/tafsir hukum dalam audit awal tidak boleh dianggap sebagai kesimpulan final tanpa pemeriksaan sumber resmi terkini dan profesional pajak/hukum.

**Rekomendasi produk:**
- Pertimbangkan rekap omzet bruto bulanan dan kumulatif tahunan sebagai informasi bantu, bukan kalkulator pajak yang mengklaim menentukan kewajiban.
- Pisahkan aktivitas buyback emas dari omzet retail/jasa sampai perlakuan pajaknya diverifikasi.
- Buat inventaris data pribadi yang benar-benar dikumpulkan, tujuan, lokasi penyimpanan, pihak penerima cadangan, masa simpan, dan prosedur penghapusan.
- Kumpulkan data minimum; jangan menyimpan NIK/foto identitas tanpa kebutuhan dan perlindungan yang jelas.
- Minta konsultan pajak/KPP dan konsultan hukum menilai kewajiban berdasarkan fakta usaha.

**Kriteria selesai:** pemilik memiliki catatan hasil konsultasi dan keputusan produk; aplikasi tidak menampilkan klaim pajak/hukum yang belum diverifikasi.

### P-01 — Serialisasi seluruh buku

**Prioritas: P3 — Rendah saat ini**

Audit awal melaporkan penulisan ulang buku bersifat O(n), dengan performa desktop sintetis masih memadai sampai 30.000 transaksi. Angka tersebut bukan jaminan performa pada HP murah.

**Rekomendasi:** jangan pecah penyimpanan sekarang tanpa pengukuran di perangkat sasaran. Ukur waktu simpan, ukuran buku, waktu buka, dan konsumsi memori pada HP nyata. Tinjau ulang jika jeda simpan mengganggu alur atau melewati ambang yang disepakati.

### P-02 — Salinan darurat localStorage

**Prioritas: P3 — Rendah–Sedang**

Audit awal melaporkan salinan darurat memakai localStorage dan berisiko mencapai batas kuota. Evaluasi perpindahan ke IndexedDB, dengan mekanisme fallback yang tidak menimpa data valid. Perubahan harus disertai tes pemulihan dan simulasi kuota penuh.

### M-01 — Token warna dan ukuran modul

**Prioritas: P3 — Rendah**

Audit awal melaporkan banyak warna heksa literal dan sejumlah file besar. Lakukan refaktor bertahap menggunakan token desain. Jangan gabungkan pemecahan file dengan perubahan reducer, migrasi skema, atau perubahan kebijakan pembukuan.

### M-02 — Dokumentasi dan branch

**Prioritas: P3 — Rendah**

Ringkas dokumen serah terima menjadi status terkini, risiko aktif, dan langkah berikut. Riwayat panjang dapat diarsipkan. Hapus branch hanya setelah memastikan tidak ada pekerjaan unik atau PR aktif. **Jangan menghapus `feat/pesanan-jasa`** tanpa keputusan pemilik.

---

## 5. Pengujian lintas lapisan yang wajib ditambahkan

Daftar temuan di atas harus dilengkapi dengan pengujian integritas menyeluruh. Aplikasi pembukuan tidak cukup diuji berdasarkan fungsi tunggal.

### 5.1 Integritas angka

Uji hubungan antara:
- Transaksi kas dan saldo akun.
- Penjualan dan stok.
- Pembelian stok, utang, dan modal barang.
- Piutang, pembayaran, pembatalan, dan retur.
- Aset peralatan dan pembatalan pembeliannya.
- Buyback emas, penjualan ke pengepul, dan hasil emas.
- Laporan di layar dan ekspor CSV.

Setiap skenario perlu memiliki data awal, langkah, hasil yang diharapkan, dan bukti aktual.

### 5.2 Integritas penyimpanan

Uji:
- Penulisan berhasil dan gagal.
- Kuota penyimpanan habis.
- Aplikasi ditutup saat proses simpan.
- Retry dan klik ganda.
- Data lama saat migrasi.
- Cadangan rusak/tidak lengkap.
- Pemulihan berulang.
- Penggabungan dua perangkat berulang kali.
- Browser menolak persistent storage.

### 5.3 Pengujian Android nyata

Uji setidaknya pada dua perangkat yang benar-benar dipakai:
- Keyboard virtual dan fokus input.
- Layar 320–360 px dan teks besar.
- Rotasi/perpindahan aplikasi.
- Browser menutup tab karena memori.
- Unduh dan bagikan file.
- Mode offline dan pembaruan service worker.
- Penyimpanan hampir penuh.
- Keterbacaan di lingkungan toko.

### 5.4 Uji penerimaan pemilik

Dua pemilik harus dapat menjalankan tugas sehari-hari tanpa instruksi teknis:
- Mencatat penjualan dan pembayaran.
- Mengoreksi/membatalkan transaksi.
- Mencatat pembelian dan pergerakan stok.
- Mencatat buyback emas.
- Memeriksa saldo, piutang, utang, dan laporan.
- Membuat dan memverifikasi cadangan.
- Menggabungkan data dua HP.
- Memulihkan data pada profil uji.

Catat tugas yang gagal, waktu penyelesaian, kesalahan input, dan bagian yang memerlukan bantuan.

---

## 6. Rencana tindakan dan gerbang rilis

### P0 — Gerbang keamanan produksi

- [ ] Cadangkan data kedua HP dan simpan di luar perangkat.
- [ ] Pisahkan job/workflow build preview dan produksi.
- [ ] Pastikan semua job build (produksi dan preview) hanya memiliki `contents: read`.
- [ ] Pindahkan `pages: write` dan `id-token: write` ke job deploy saja; gunakan `persist-credentials: false` pada checkout build yang tidak memerlukan kredensial lanjutan.
- [ ] Terbitkan preview pada origin berbeda sesuai `PRATINJAU-TERPISAH.md`; browser/profil terpisah hanya mitigasi sementara.
- [ ] Setelah origin baru terbukti berjalan, hapus seluruh langkah preview dari `pages.yml` produksi, termasuk penyalinan artefak preview.
- [ ] Perbarui panduan kerja AI, publikasi, dan uji HP agar konsisten.
- [ ] Uji situs asli dan preview secara terpisah.
- [ ] Pemilik menyetujui PR sebelum merge.

**Gerbang:** jangan lanjut ke migrasi skema besar sebelum SEC-01 ditangani dan cadangan kedua HP diverifikasi.

### P1 — Gerbang integritas data dan angka

- [ ] Buktikan dan perbaiki T-01 dengan tes penyimpanan gagal.
- [ ] Implementasikan K-1 sampai K-4 sesuai keputusan pemilik.
- [ ] Putuskan A4 secara eksplisit; jangan diasumsikan.
- [ ] Uji migrasi, backup/restore, merge, dan data lama.
- [ ] Susun SOP cadangan dan latihan pemulihan.
- [ ] Verifikasi field buyback dan SOP bersama profesional hukum.

**Gerbang:** tidak menyatakan siap operasional penuh sebelum skenario pembukuan dan pemulihan lulus.

### P2 — Penguatan

- [ ] Tes alur UI dan browser otomatis.
- [ ] CSP bertahap, pin SHA Action, dan isolasi cache.
- [ ] Desain enkripsi cadangan dan pemulihan frasa sandi.
- [ ] Pengaman penghapusan setelah lupa PIN.
- [ ] Penanganan konflik merge yang lebih transparan.
- [ ] Keputusan lisensi dan panduan darurat.
- [ ] Verifikasi pajak dan perlindungan data pribadi.

### P3 — Pemeliharaan

- [ ] Ukur performa pada HP nyata.
- [ ] Evaluasi salinan darurat localStorage.
- [ ] Konsolidasikan token warna.
- [ ] Pecah modul besar secara bertahap.
- [ ] Rapikan dokumen dan branch lama dengan pemeriksaan dependensi.

---

## 7. Rekomendasi pengembangan produk

### 7.1 Tombol “Tutup Toko”

Gagasan ini layak dipertimbangkan sebagai alur terpandu, bukan tombol ajaib yang menjalankan tindakan berisiko tanpa pemeriksaan.

Alur yang disarankan:
1. Tampilkan ringkasan transaksi hari itu.
2. Tampilkan saldo dan peringatan yang relevan.
3. Tawarkan pembuatan cadangan.
4. Minta pemilik memilih lokasi/tujuan berbagi.
5. Beri status unduhan dimulai; minta verifikasi file bila diperlukan.
6. Jangan menyatakan cadangan aman hanya karena dialog berbagi terbuka.

### 7.2 Pemeriksaan kesehatan buku

Satu layar ringkas dapat menampilkan:
- Stok minus atau konflik stok.
- Piutang jatuh tempo.
- Cadangan terakhir dan status verifikasi.
- Status penyimpanan persisten.
- Konflik gabung yang belum diselesaikan.
- Peringatan transaksi yang belum tersimpan atau perlu tindakan.

Peringatan harus menjelaskan tindakan yang dapat dilakukan pemilik, bukan hanya kode teknis.

### 7.3 Sinkronisasi cloud

**Tunda.** Pertimbangkan hanya jika proses manual terbukti gagal digunakan dalam operasional nyata. Sinkronisasi cloud akan menambah akun, server, biaya, konflik, dan permukaan serangan.

### 7.4 Batas Suite dan Pembukuan

Jika ada aplikasi Suite terpisah, tetapkan sumber kebenaran transaksi penjualan. Hindari pencatatan transaksi yang sama di dua aplikasi tanpa mekanisme integrasi yang jelas.

---

## 8. Keputusan yang masih diperlukan dari pemilik

1. **A4:** bagaimana jasa melalui tagihan/DP harus diklasifikasikan, termasuk contoh transaksi dan pengakuan pendapatan.
2. **Buyback emas:** field identitas minimum dan SOP transaksi yang akan diterapkan setelah verifikasi hukum.
3. **Enkripsi cadangan:** apakah pemilik bersedia mengelola frasa sandi dan risiko kehilangan kunci.
4. **Cadangan:** lokasi penyimpanan di luar HP dan siapa yang boleh mengaksesnya.
5. **Lisensi repository:** lisensi terbuka yang dipilih atau pernyataan hak cipta yang sesuai.
6. **Pajak:** status usaha dan kebutuhan rekap yang akan dikonfirmasi dengan profesional pajak.
7. **Penghapusan data:** apakah penghapusan perlu masa tunggu atau wajib didahului cadangan tervalidasi.

AI boleh menyiapkan pilihan dan menjelaskan konsekuensi, tetapi tidak boleh memutuskan kebijakan bisnis, akuntansi, pajak, atau hukum atas nama pemilik.

---

## 9. Tata kerja AI dan alur persetujuan

### Pengecualian branch untuk revisi PR #29

PR #29 dan revisi dokumen audit ini dikerjakan pada branch `docs/audit-master-revisi-2027-01-02`, bukan branch kerja normal `preview`. Ini adalah **pengecualian yang disetujui pemilik untuk pekerjaan dokumentasi saja**, agar PR #29 yang sudah ada diperbarui tanpa membuat PR pengganti. Pengecualian ini tidak mengubah aturan branch untuk implementasi kode berikutnya. Tidak ada kode aplikasi atau workflow yang diubah melalui pengecualian ini.

### Alur standar

| Langkah | Penanggung jawab | Ketentuan |
|---|---|---|
| 1. Membaca konteks dan memeriksa branch | AI | Baca `AGENTS.md`, dokumentasi terkait, status PR/branch, dan commit terbaru. |
| 2. Membuat rencana dan batas perubahan | AI | Jelaskan file, dampak data, risiko, dan tes sebelum perubahan besar. |
| 3. Implementasi di branch kerja | AI | Jangan push langsung ke `main`; jangan mengubah kebijakan tanpa persetujuan. |
| 4. Menjalankan pemeriksaan | AI | Jalankan lint, tes, build, dan tes tambahan yang relevan. Laporkan yang tidak dijalankan. |
| 5. Membuka PR | AI | PR harus menyebut perubahan, risiko, bukti tes, dan langkah uji pemilik. |
| 6. Uji pratinjau | Pemilik | Uji pada browser/profil yang tidak menyimpan data produksi. |
| 7. Persetujuan merge | Pemilik | Pemilik memberi persetujuan eksplisit untuk PR tertentu. |
| 8. Merge dan verifikasi rilis | Pemilik/AI sesuai izin | Jangan mengklaim rilis berhasil sebelum status GitHub Pages dan situs diperiksa. |
| 9. Catat hasil | AI | Perbarui dokumentasi dan status temuan berdasarkan bukti. |

### Aturan persetujuan

- AI tidak boleh merge tanpa persetujuan eksplisit pemilik untuk PR tersebut.
- Bila ada commit baru setelah pemilik menguji, minta uji ulang.
- Jangan melonggarkan tes, proteksi branch, atau workflow hanya agar PR lolos.
- Setiap perubahan `.github/` harus disebut secara terang-terangan dalam PR.
- Perubahan struktur data wajib meminta cadangan kedua HP sebelum rilis.
- Jangan menyatakan tes lulus bila tidak dijalankan.
- Jangan menandai temuan selesai hanya karena kode sudah diubah; harus ada bukti verifikasi.
- Kata persetujuan dalam percakapan adalah aturan tata kerja, bukan kunci teknis yang mencegah pemegang token berizin melakukan merge. Karena itu, izin token dan proteksi GitHub tetap harus dibatasi.

### Akses AI ke GitHub

Gunakan koneksi GitHub yang dikelola dengan izin minimum. Bila token manual diperlukan, gunakan fine-grained token hanya untuk repository ini, masa berlaku sesingkat yang dapat diterapkan, dan izin yang benar-benar dibutuhkan. Jangan menaruh token di chat, commit, file repo, atau log.

Jangan memberikan izin Administration jika pekerjaan tidak memerlukannya. Izin Workflows harus diberikan hanya bila benar-benar diperlukan untuk perubahan workflow; pahami bahwa izin menulis workflow dapat berdampak besar pada keamanan CI.

---

## 10. Kriteria kesiapan operasional

PSA Business baru dapat dipertimbangkan sebagai catatan usaha utama setelah seluruh gerbang berikut terpenuhi:

### Keamanan
- [ ] SEC-01 selesai dan diverifikasi.
- [ ] Tidak ada jalur preview yang mengeksekusi kode di job produksi.
- [ ] Akses branch, token, dan workflow dibatasi.

### Integritas penyimpanan
- [ ] T-01 selesai; sukses hanya setelah commit.
- [ ] Tes penyimpanan gagal dan retry lulus.
- [ ] Cadangan dapat diverifikasi dan dipulihkan.

### Ketepatan pembukuan
- [ ] K-1 sampai K-4 sesuai keputusan pemilik dan tes.
- [ ] A4 telah diputuskan atau secara eksplisit belum didukung.
- [ ] Laporan dan CSV konsisten.
- [ ] Tidak ada migrasi tanpa tes data lama.

### Operasional
- [ ] Dua HP dapat dicadangkan, digabung, dan dipulihkan.
- [ ] Uji Android nyata selesai.
- [ ] Dua pemilik menyelesaikan alur harian tanpa bantuan pengembang.
- [ ] SOP darurat tersedia dan dapat dipahami.

### Kepatuhan dan tata kelola
- [ ] Kebutuhan identitas buyback diverifikasi.
- [ ] Kewajiban pajak dan data pribadi ditinjau profesional.
- [ ] Lisensi dan tata kelola kontribusi diputuskan.

**Build hijau bukan bukti tunggal kesiapan operasional.** Kesiapan harus didukung tes domain, tes penyimpanan, uji perangkat, uji pemulihan, dan penerimaan pemilik.

---

## 11. Kesimpulan akhir

PSA Business memiliki fondasi yang layak untuk diteruskan. Penulisan ulang tidak direkomendasikan. Risiko utama saat ini berada pada batas kepercayaan preview-produksi, kepastian commit penyimpanan, empat cacat pembukuan yang telah diputuskan pemilik, serta ketahanan cadangan dua perangkat.

Urutan kerja yang disarankan:

**Amankan rilis → buktikan penyimpanan → benarkan aturan pembukuan → buktikan cadangan/pemulihan → uji HP dan pemilik → perkuat keamanan → rapikan bertahap.**

Dokumen ini menjadi rencana audit dan perbaikan, bukan bukti bahwa temuan telah diselesaikan. Setiap status harus diperbarui hanya setelah ada commit, hasil tes, dan bukti penerimaan yang dapat ditelusuri.
