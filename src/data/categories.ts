import { InventoryGroup, TransactionKind } from '../types/bookkeeping';

export interface CategoryOption {
  name: string;
  hint: string;
  subcategories: string[];
  keywords?: string[];
  isStockPurchase?: boolean;
  isRetail?: boolean;
  isService?: boolean;
  isReturn?: boolean;
}

export const KIND_LABELS: Record<TransactionKind, string> = {
  masuk: 'Uang Masuk',
  keluar: 'Uang Keluar',
  transfer: 'Pindah Saldo',
  modal: 'Tambah Modal',
  prive: 'Ambil Pribadi',
};

export const KIND_DESCRIPTIONS: Record<TransactionKind, string> = {
  masuk: 'Uang yang datang dari penjualan perhiasan, jasa perawatan, atau pelunasan pelanggan.',
  keluar: 'Uang yang keluar untuk belanja stok, bahan, upah, sewa, dan biaya usaha.',
  transfer: 'Memindahkan uang antar akun milik toko (tidak dihitung untung atau rugi).',
  modal: 'Uang pribadi yang Anda masukkan ke usaha (bukan hasil jualan).',
  prive: 'Uang usaha yang Anda ambil untuk keperluan pribadi (bukan biaya toko).',
};

export const CATEGORIES_BY_KIND: Record<TransactionKind, CategoryOption[]> = {
  masuk: [
    {
      name: 'Penjualan Retail Perhiasan',
      hint: 'Pendapatan dari jualan barang jadi di etalase atau online.',
      isRetail: true,
      // Nama lama dipertahankan agar catatan lama tetap cocok; tambahkan saja, jangan ganti nama.
      subcategories: [
        'Cincin',
        'Anting',
        'Gelang',
        'Gelang Kaki',
        'Kalung',
        'Liontin / Set',
        'Bros',
        'Full Set',
        'Couple',
        'Aksesoris Lain',
      ],
      keywords: ['jual', 'cincin', 'gelang', 'kalung', 'anting', 'liontin', 'bros', 'couple', 'retail', 'perak', 'emas', 'pembeli', 'order'],
    },
    {
      name: 'Jasa Perawatan & Peremajaan',
      hint: 'Pendapatan dari layanan cuci, poles, sepuh ulang, dan perbaikan perhiasan.',
      subcategories: [
        'Cuci & Ultrasonic',
        'Poles Kilap',
        'Chrome / Rhodium / Sepuh',
        'Resize / Ubah Ukuran',
        'Patri & Ganti Pengait',
        'Pasang / Ganti Mata Batu',
        'Paket Peremajaan',
      ],
      keywords: ['jasa', 'cuci', 'poles', 'ultrasonic', 'chrome', 'rhodium', 'sepuh', 'resize', 'patri', 'pengait', 'mata', 'perbaikan', 'servis', 'rejuvenasi', 'peremajaan'],
      isService: true,
    },
    {
      name: 'DP & Pelunasan',
      hint: 'Uang muka pesanan baru atau pelunasan tagihan pelanggan lama.',
      subcategories: ['DP / Uang Muka Pesanan', 'Pelunasan Piutang Pelanggan'],
      keywords: ['dp', 'uang muka', 'panjar', 'lunas', 'pelunasan', 'cicilan', 'piutang', 'sisa'],
    },
    {
      name: 'Pendapatan Usaha Lain',
      hint: 'Pemasukan tambahan lain yang masih berasal dari aktivitas toko.',
      subcategories: ['Ongkir Dibayar Pelanggan', 'Kotak / Kemasan Tambahan', 'Lainnya'],
      keywords: ['ongkir', 'kotak', 'box', 'tambahan', 'lain'],
    },
  ],
  keluar: [
    {
      name: 'Belanja Stok Barang',
      hint: 'Kas berkurang, namun nilai barang dagangan usaha ikut bertambah.',
      subcategories: ['Stok Cincin & Gelang', 'Stok Kalung & Anting', 'Stok Liontin & Set', 'Stok Aksesoris Lain'],
      keywords: ['restok', 'stok', 'kulakan', 'grosir', 'beli barang', 'cincin', 'gelang', 'kalung', 'anting'],
      isStockPurchase: true,
    },
    {
      name: 'Bahan Perawatan & Kemasan',
      hint: 'Kas berkurang, tetapi persediaan bahan kerja & kotak toko bertambah.',
      subcategories: [
        'Larutan Rhodium / Chrome',
        'Cairan Ultrasonic & Poles',
        'Mata Batu & Sparepart',
        'Kotak, Pouch & Label',
      ],
      keywords: ['rhodium', 'chrome', 'sepuh', 'cairan', 'ultrasonic', 'poles', 'obat', 'kain', 'mata', 'batu', 'kotak', 'box', 'pouch', 'beludru', 'label', 'pita', 'kemasan'],
      isStockPurchase: true,
    },
    {
      name: 'Tenaga Kerja',
      hint: 'Semua pembayaran untuk orang yang membantu produksi atau toko.',
      subcategories: ['Upah Tukang / Pengrajin', 'Gaji Staf Toko', 'Komisi Pengerjaan'],
      keywords: ['gaji', 'upah', 'tukang', 'pengrajin', 'staf', 'karyawan', 'komisi', 'kasbon', 'bonus'],
    },
    {
      name: 'Operasional Toko',
      hint: 'Biaya rutin agar tempat dan alat kerja toko tetap berjalan.',
      subcategories: [
        'Sewa Tempat',
        'Listrik & Air',
        'Internet & Pulsa',
        'Alat Kerja Kecil & Kebersihan',
        'Servis Mesin / Peralatan',
        'Beli Peralatan',
      ],
      keywords: ['sewa', 'kios', 'toko', 'listrik', 'pln', 'air', 'pdam', 'wifi', 'internet', 'pulsa', 'paket data', 'sapu', 'tisu', 'servis', 'mesin', 'baterai'],
    },
    {
      name: 'Promosi & Pengiriman',
      hint: 'Biaya agar produk dikenal dan sampai aman ke tangan pelanggan.',
      subcategories: ['Ongkir Kurir / Asuransi', 'Iklan & Foto Produk', 'Packing Pengiriman'],
      keywords: ['ongkir', 'kurir', 'jne', 'jnt', 'sicepat', 'gosend', 'asuransi', 'iklan', 'ads', 'boost', 'foto', 'promo', 'bubble', 'lakban'],
    },
    {
      name: 'Retur & Refund Pelanggan',
      hint: 'Pengembalian uang atau tukar barang pelanggan. Dipisahkan dari biaya operasional.',
      subcategories: ['Refund Penjualan Retail', 'Refund Jasa Perawatan', 'Tukar Tambah / Selisih Harga'],
      keywords: ['retur', 'refund', 'kembali', 'pengembalian', 'batal beli', 'uang kembali', 'garansi', 'komplain'],
      isReturn: true,
    },
    {
      name: 'Hutang & Pengeluaran Lain',
      hint: 'Pembayaran tagihan ke supplier atau biaya kecil di luar kelompok utama.',
      subcategories: ['Bayar Hutang Supplier', 'Biaya Admin Bank', 'Lainnya'],
      keywords: ['hutang', 'supplier', 'cicil', 'tempo', 'admin', 'bank', 'transfer fee', 'biaya lain'],
    },
  ],
  transfer: [
    {
      name: 'Pindah Saldo Internal',
      hint: 'Uang tidak berkurang — hanya pindah tempat simpan di dalam usaha.',
      subcategories: [
        'Cairkan QRIS ke Bank',
        'Tarik Tunai untuk Laci',
        'Setor Tunai ke Bank',
        'Transfer Antar Rekening',
      ],
      keywords: ['pindah', 'transfer', 'qris', 'cair', 'tarik', 'tunai', 'laci', 'setor', 'bank'],
    },
  ],
  modal: [
    {
      name: 'Tambah Modal Pemilik',
      hint: 'Dana pribadi masuk ke usaha. Tidak dihitung sebagai untung jualan.',
      subcategories: ['Setoran Modal Awal', 'Tambahan Modal Usaha', 'Dana Talangan Sementara'],
      keywords: ['modal', 'setor', 'suntik', 'talangan', 'pribadi'],
    },
  ],
  prive: [
    {
      name: 'Ambil Pribadi (Prive)',
      hint: 'Dana usaha untuk kebutuhan pribadi. Dipisahkan dari biaya toko.',
      subcategories: ['Keperluan Rumah Tangga', 'Ambil Hasil / Gaji Pemilik', 'Keperluan Pribadi Lain'],
      keywords: ['prive', 'pribadi', 'rumah', 'keluarga', 'makan pribadi', 'ambil untung', 'tarik pribadi'],
    },
  ],
};

/** Penjualan barang: jenisnya harus dipilih sendiri agar tidak salah catat. */
export function requiresSubcategoryChoice(kind: TransactionKind, category: string): boolean {
  return kind === 'masuk' && category === 'Penjualan Retail Perhiasan';
}

export function defaultSubcategory(kind: TransactionKind, category: string): string {
  if (requiresSubcategoryChoice(kind, category)) return '';
  return CATEGORIES_BY_KIND[kind].find((c) => c.name === category)?.subcategories[0] ?? '';
}

export interface CategorySearchHit {
  kind: TransactionKind;
  category: string;
  subcategory: string;
}

export function searchCategoryPaths(query: string): CategorySearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: CategorySearchHit[] = [];

  (Object.keys(CATEGORIES_BY_KIND) as TransactionKind[]).forEach((kind) => {
    for (const cat of CATEGORIES_BY_KIND[kind]) {
      const catMatches =
        cat.name.toLowerCase().includes(q) ||
        (cat.keywords || []).some((k) => k.includes(q) || q.includes(k));

      for (const sub of cat.subcategories) {
        if (sub.toLowerCase().includes(q) || catMatches) {
          hits.push({ kind, category: cat.name, subcategory: sub });
        }
      }
    }
  });

  // Prioritize direct subcategory matches first
  return hits
    .sort((a, b) => {
      const aDirect = a.subcategory.toLowerCase().includes(q) ? 0 : 1;
      const bDirect = b.subcategory.toLowerCase().includes(q) ? 0 : 1;
      return aDirect - bDirect;
    })
    .slice(0, 6);
}

export const INVENTORY_GROUP_LABELS: Record<InventoryGroup, string> = {
  barang_dagangan: 'Barang Dagangan',
  bahan_perawatan: 'Bahan Perawatan',
  kemasan: 'Kemasan & Display',
};

export const ACCOUNT_TYPE_LABELS = {
  tunai: 'Tunai Laci',
  bank: 'Rekening Bank',
  ewallet: 'QRIS / E-Wallet',
} as const;

export const FIXED_ASSET_CATEGORIES = [
  'Mesin & Alat Kerja',
  'Etalase & Furnitur',
  'Timbangan & Alat Ukur',
  'Elektronik & Kasir',
  'Pencahayaan Display',
  'Lainnya',
];
