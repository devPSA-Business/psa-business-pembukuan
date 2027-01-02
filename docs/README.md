# Dokumentasi fondasi PSA Business

Dokumentasi ini adalah peta konteks bagi pemilik, pengembang, dan agen AI. Dokumen menjelaskan keadaan yang diketahui, kebijakan yang berlaku, serta hal yang masih perlu keputusan atau verifikasi.

## Urutan baca wajib

1. `../AGENTS.md` — batas kerja, keselamatan data, dan alur kontribusi.
2. `ATURAN-BISNIS.md` — kebijakan bisnis yang berlaku dan cacat yang diketahui.
3. `ACCOUNTING-POLICY.md` — definisi angka dan kebijakan pengakuan.
4. `DOMAIN-MODEL.md` — entitas, hubungan, dan invarian data.
5. `ARCHITECTURE.md` — arsitektur aktual dan batas tanggung jawab.
6. `DATA-DICTIONARY.md` — arti field, satuan, dan format.
7. `TEST-STRATEGY.md` — cara membuktikan perubahan aman.
8. `SERAH-TERIMA.md` — status repo, risiko aktif, dan langkah kerja terbaru.
9. `UJI-HP.md` — prosedur pemeriksaan perangkat nyata bila tersedia.

Baca `DESIGN.md` bila mengubah antarmuka.

## Urutan otoritas informasi

Jika ada pertentangan, jangan memilih diam-diam. Laporkan konflik dan minta keputusan pemilik, dengan urutan pemeriksaan:

1. Keputusan eksplisit pemilik yang terbaru dan masih berlaku.
2. `ATURAN-BISNIS.md` dan keputusan yang berstatus **Berlaku**.
3. Implementasi kode dan tes aktual — bukti perilaku saat ini, bukan otomatis bukti bahwa kebijakan bisnisnya benar.
4. `SERAH-TERIMA.md` — status dan rencana yang dapat kedaluwarsa.
5. Rekomendasi atau asumsi agen AI — bukan keputusan.

Dokumen kebijakan menjelaskan apa yang seharusnya terjadi; kode menjelaskan apa yang sekarang terjadi. Perbedaan keduanya harus dicatat sebagai cacat atau pertanyaan, bukan disamarkan.

## Status informasi

- **Berlaku**: kebijakan sudah diputuskan. Sebutkan bukti implementasi dan tes secara terpisah.
- **Usulan**: rekomendasi yang belum disetujui sebagai aturan bisnis.
- **Cacat**: perilaku implementasi diketahui menyimpang; jangan ditiru.
- **Perlu verifikasi**: bukti belum cukup, misalnya belum diuji pada HP asli.
- **Deprecated**: tidak dipakai untuk alur baru, tetapi mungkin masih dibutuhkan untuk kompatibilitas.

## Aturan pemeliharaan

- Perubahan aturan bisnis harus memperbarui `ATURAN-BISNIS.md` dan `ACCOUNTING-POLICY.md` pada perubahan yang sama.
- Perubahan bentuk data harus memperbarui tipe, skema Zod, migrasi, dictionary, backup/restore, merge, data contoh, dan tes terkait.
- Perubahan arsitektur harus memperbarui `ARCHITECTURE.md`.
- Jangan menandai hal sebagai lulus tanpa menjalankan tes atau pemeriksaan yang disebut.
- Jangan menambahkan keputusan bisnis hanya karena implementasi saat ini melakukannya.
- Jangan mengubah kebijakan akuntansi sebagai bagian dari refaktor yang diklaim hanya merapikan kode.

## Audit dan rencana perbaikan

- `AUDIT-MASTER-2027-01-02.md` — audit risiko dan rencana perbaikan dengan ringkasan satu halaman untuk pemilik; memisahkan SEC-01A (risiko build), SEC-01B (risiko runtime/origin), T-01 (commit dan retry aman), keputusan K-1–K-4, bukti, dan rekomendasi. Dokumen ini **bukan** pengganti kebijakan bisnis dan tidak menyatakan temuan selesai tanpa bukti.

## Dokumen terkait

- `DECISIONS/README.md` — daftar keputusan teknis dan format catatan keputusan.
- `SERAH-TERIMA.md` — keadaan kerja yang berubah dari waktu ke waktu.
- `ATURAN-BISNIS.md` — acuan utama kebijakan usaha.
