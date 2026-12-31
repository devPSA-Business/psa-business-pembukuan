import { BookkeepingState } from '../types/bookkeeping';
import { getGoldLedger } from '../domain/bookkeeping/gold';
import { isCashAdjustment } from '../domain/accounting/classify';
import { getGoodsDebts, getTxCogs } from './analytics';
import { CsvPeriod, csvText, inCsvPeriod } from './csv';

/** Isi CSV transaksi (tanpa BOM). "HPP Total" bertanda: retur negatif. */
export function buildTransactionsCsv(current: BookkeepingState, period?: CsvPeriod): string {
  const goodsDebts = getGoodsDebts(current.debts);
  const accountName = (id: string) => current.accounts.find((a) => a.id === id)?.name || id;
  const rows = current.transactions
    .filter((t) => inCsvPeriod(t.date, period))
    .sort((a, b) => a.date.localeCompare(b.date));

  const itemName = (id?: string) =>
    id ? current.inventory.find((i) => i.id === id)?.name || '' : '';

  const header = [
    'Tanggal',
    'Jenis',
    'Kategori',
    'Sub-kategori',
    'Nominal',
    'Akun',
    'Akun Tujuan',
    'Pelanggan/Pemasok',
    'Referensi',
    'Item Stok',
    'Jumlah',
    'HPP Total',
    'Catatan',
    'Status',
    'Kelompok',
  ];
  const csvLines = [
    header.join(','),
    ...rows.map((t) =>
      [
        t.date,
        t.kind,
        csvText(t.category),
        csvText(t.subcategory),
        t.amount,
        csvText(accountName(t.accountId)),
        t.toAccountId ? csvText(accountName(t.toAccountId)) : '',
        csvText(t.counterparty),
        csvText(t.reference),
        csvText(itemName(t.inventoryItemId)),
        t.quantity ?? '',
        getTxCogs(t, goodsDebts) ?? '',
        csvText(t.note),
        t.voided ? csvText(`Batal (${t.voidReason || ''})`) : 'Aktif',
        isCashAdjustment(t) ? 'penyesuaian' : t.kind === 'masuk' || t.kind === 'keluar' ? 'usaha' : t.kind,
      ].join(',')
    ),
    ...getGoldLedger(current)
      .filter((g) => inCsvPeriod(g.date, period))
      .reverse()
      .map((g) =>
        [
          g.date, g.amount < 0 ? 'keluar' : 'masuk', csvText(g.label), '', Math.abs(g.amount),
          csvText(accountName(g.accountId)), '',
          csvText(g.label === 'Beli Emas' ? current.goldItems.find((item) => item.id === g.id)?.sellerName : ''),
          '', '', '', '',
          csvText(g.detail), csvText(g.status), 'emas',
        ].join(',')
      ),
  ];

  return csvLines.join('\n');
}
