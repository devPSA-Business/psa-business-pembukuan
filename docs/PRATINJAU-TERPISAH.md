# Memisahkan alamat pratinjau (gratis)

Status: **Usulan**, belum dijalankan. Perlu tindakan pemilik.

Pratinjau dan versi asli kini satu alamat (`devpsa-business.github.io`). Organisasi GitHub gratis memberi alamat lain (`<nama-org>.github.io`), tanpa kartu atau akun pembayaran. Alamat versi asli tidak berubah, jadi data HP tetap.

## Langkah (dari peramban HP)

1. Buka https://github.com/account/organizations/new , pilih paket **Free**. Contoh nama: `psa-pratinjau`.
2. Di organisasi itu, buat repo **publik** bernama `<nama-org>.github.io`, centang "Add a README".
3. Settings > Pages > Source: **GitHub Actions**.
4. Add file > Create new file: `.github/workflows/pratinjau.yml`, isi di bawah, lalu Commit.
5. Tab Actions > **Pratinjau** > **Run workflow**. Ulangi setiap ada pembaruan `preview`.
6. Buka `https://<nama-org>.github.io/` dan pakai hanya data percobaan.

```yaml
name: Pratinjau
on:
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  terbit:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
    steps:
      - uses: actions/checkout@v7
        with:
          repository: devPSA-Business/psa-business-pembukuan
          ref: preview
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npm ci
      - run: npm test
      - run: npx vite build --mode preview
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist
      - uses: actions/deploy-pages@v5
```

## Setelah alamat baru terbukti jalan

Minta asisten AI menghapus penerbitan `/preview/` dari `pages.yml` dan memperbarui `UJI-HP.md`. Sebelum itu, isolasi **belum** dianggap selesai.
