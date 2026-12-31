# Panduan Pratinjau dan Terbit

| Versi | Alamat | Sumber |
|---|---|---|
| Asli | https://devpsa-business.github.io/psa-business-pembukuan/ | branch `main` |
| Pratinjau | https://devpsa-business.github.io/psa-business-pembukuan/preview/ | branch `preview` |

Data pratinjau memakai awalan kunci penyimpanan berbeda (`pratinjau_`), sehingga buku aplikasi normal dan pratinjau tidak bercampur melalui jalur penyimpanan yang benar. **Namun keduanya masih satu origin browser** (`devpsa-business.github.io`). Ini bukan isolasi keamanan penuh: jangan gunakan data produksi pada pratinjau dan jangan menganggap pemisahan kunci melindungi dari kesalahan kode/konfigurasi lintas versi.

Isolasi kuat memerlukan hostname/origin berbeda. Itu belum dikonfigurasi; perlu domain/subdomain atau akun GitHub Pages terpisah beserta pengaturan penerbitannya. Sampai tersedia, pratinjau hanya untuk data percobaan.

## Menguji
1. Buka aplikasi asli sekali saat online (agar pembaruan terpasang).
2. Buka alamat pratinjau di Chrome. Ada label oranye "PRATINJAU".

## Menerbitkan
1. Di aplikasi asli: Bagikan Cadangan.
2. GitHub > Pull requests > buka permintaan `preview` ke `main` > tunggu centang hijau > Merge.
3. Tunggu 1-2 menit, buka ulang aplikasi.

## Jika pratinjau tidak berubah
GitHub > Actions: cari tanda merah pada "Periksa" atau tanda peringatan kuning ("Peringatan Pratinjau") pada "Terbitkan ke GitHub Pages", lalu kirim tangkapan layarnya ke asisten AI.
