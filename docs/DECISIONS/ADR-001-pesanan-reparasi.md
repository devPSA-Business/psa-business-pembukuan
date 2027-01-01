# ADR-001: Status pesanan reparasi/custom

Status: **Usulan** (belum disetujui pemilik, belum ada kode).

## Kebutuhan
Tahu barang pelanggan mana yang sedang dipegang toko, kapan dijanjikan, dan sudah diambil atau belum.

## Usulan
- Catatan `pesanan`: pelanggan, barang, pekerjaan, tanggal terima, tanggal janji, perkiraan biaya, status.
- Nama pelanggan dan nomor HP **tidak wajib** (keputusan pemilik, 1 Januari 2027).
- Status: `diterima` -> `dikerjakan` -> `siap` -> `diambil`; atau `batal`.
- Pesanan tidak menghitung uang sendiri. DP dan pelunasan tetap transaksi biasa yang ditautkan lewat id, agar tidak terhitung dua kali.
- Pesanan `diambil` dengan sisa bayar: peringatkan, tawarkan catat pelunasan atau piutang.

## Dampak
Skema 6 -> 7, digabung dengan pekerjaan A4 dan A2 (`SERAH-TERIMA.md` 3.3): types, migrations, merge, backup, data contoh, ekspor, tes.

## Syarat mulai
1. PR yang terbuka sudah digabung.
2. Alamat pratinjau terpisah (`PRATINJAU-TERPISAH.md`).
3. Sebelum rilis: cadangkan kedua HP dan perbarui di hari yang sama.
