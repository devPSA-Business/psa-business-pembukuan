import { FormEvent, useState } from 'react';
import { useBookkeeping, useBookkeepingDerived } from '../context/BookkeepingContext';
import { resolveGold } from '../domain/bookkeeping/gold';
import { formatRp, toDateInputValue } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

const box = 'rounded-2xl border border-line bg-surface p-4 space-y-3';
const field = 'w-full min-h-11 rounded-xl border border-line bg-surface px-3 text-base';
const primary = 'w-full min-h-12 rounded-xl bg-accent font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50';
const link = 'min-h-11 px-2 text-sm font-semibold text-negative';

const digits = (v: string) => Number(v.replace(/\D/g, ''));
const money = (v: string) => (digits(v) ? digits(v).toLocaleString('id-ID') : '');
const emptyRow = { description: '', cost: '', weight: '', karat: '' };

export function GoldView() {
  const { state, dispatch } = useBookkeeping();
  const derived = useBookkeepingDerived();
  const { held, validSales, conflictSales } = resolveGold(state);
  const today = toDateInputValue();
  const firstAccount = state.accounts[0]?.id ?? '';

  const [rows, setRows] = useState([emptyRow]);
  const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState(firstAccount);
  const [seller, setSeller] = useState('');
  const [directAmount, setDirectAmount] = useState('');
  const [direct, setDirect] = useState(false);
  const [directAccount, setDirectAccount] = useState(firstAccount);
  const [picked, setPicked] = useState<string[]>([]);
  const [sellDate, setSellDate] = useState(today);
  const [sellAccount, setSellAccount] = useState(firstAccount);
  const [amount, setAmount] = useState('');
  const [tab, setTab] = useState<'beli' | 'simpan'>('beli');
  const [toVoid, setToVoid] = useState<{ kind: 'gold/voidItem' | 'gold/voidSale'; id: string; description: string } | null>(null);
  const [showOptional, setShowOptional] = useState(false);

  const [pendingSale, setPendingSale] = useState<{ title: string; description: string; run: () => void } | null>(null);
  const accountName = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? '?';
  const profitText = (profit: number) => `${profit < 0 ? 'Rugi' : 'Laba'} ${formatRp(Math.abs(profit))}`;

  const chosen = held.filter((i) => picked.includes(i.id));
  const chosenCost = chosen.reduce((s, i) => s + i.cost, 0);
  const totalBuy = rows.reduce((s, r) => s + digits(r.cost), 0);
  const buyAccountBalance = accountId ? derived.accountBalances[accountId] ?? 0 : 0;
  const buyOutflow = direct && directAccount === accountId ? totalBuy - digits(directAmount) : totalBuy;
  const buyWillGoNegative = buyOutflow > 0 && buyOutflow > buyAccountBalance;
  const result = digits(amount) - chosenCost;
  const describe = (ids: string[]) =>
    ids.map((id) => state.goldItems.find((i) => i.id === id)?.description ?? '?').join(', ');
  const setRow = (index: number, patch: Partial<typeof emptyRow>) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const accountSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <label className="block text-sm">
      {label}
      <select className={field} value={value} onChange={(e) => onChange(e.target.value)}>
        {state.accounts.map((a) => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </select>
    </label>
  );

  const submitBuy = (e: FormEvent) => {
    e.preventDefault();
    const input = {
      date,
      accountId,
      sellerName: seller,
      items: rows.map((r) => ({
        description: r.description,
        cost: digits(r.cost),
        weightGram: r.weight.trim() ? Number(r.weight.replace(',', '.')) : undefined,
        karat: r.karat,
      })),
    };
    const reset = () => {
      setRows([emptyRow]);
      setSeller('');
      setDirectAmount('');
    };
    if (!direct) {
      if (dispatch({ type: 'gold/buy', input }).ok) reset();
      return;
    }
    const received = digits(directAmount);
    const paid = input.items.reduce((s, i) => s + i.cost, 0);
    setPendingSale({
      title: 'Beli dan langsung jual?',
      description: `Bayar ${formatRp(paid)} dari ${accountName(accountId)}. Terima ${formatRp(received)} ke ${accountName(directAccount)}. ${profitText(received - paid)}.`,
      run: () => {
        const action = { type: 'gold/buyAndSell' as const, input, sale: { accountId: directAccount, amount: received } };
        if (dispatch(action).ok) reset();
      },
    });
  };

  const submitSale = (e: FormEvent) => {
    e.preventDefault();
    const input = { date: sellDate, accountId: sellAccount, itemIds: chosen.map((i) => i.id), amount: digits(amount) };
    setPendingSale({
      title: 'Jual emas?',
      description: `${chosen.length} barang (${describe(input.itemIds)}). Terima ${formatRp(input.amount)} ke ${accountName(sellAccount)}. ${profitText(result)}.`,
      run: () => {
        if (!dispatch({ type: 'gold/sell', input }).ok) return;
        setPicked([]);
        setAmount('');
      },
    });
  };

  return (
    <div className="space-y-4" data-component-id="gold-view">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-[#F0EFE9] p-1">
        {([['beli', 'Beli'], ['simpan', `Disimpan (${held.length})`]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-lg text-sm font-semibold ${tab === id ? 'bg-white text-[#0F5C4D] shadow-sm' : 'text-[#5A6169]'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'beli' && (
      <form onSubmit={submitBuy} className={box}>
        <h2 className="font-bold">Beli dari konsumen</h2>
        {rows.map((row, i) => (
          <div key={i} className="space-y-2 border-b border-[#E4E2DA] pb-3">
            <label className="block text-sm">Barang<input className={field} required aria-label={`Keterangan barang ${i + 1}`} placeholder="mis. cincin polos" value={row.description} onChange={(e) => setRow(i, { description: e.target.value })} /></label>
            <label className="block text-sm">Harga beli (Rp)<input className={field} required inputMode="numeric" aria-label={`Harga beli barang ${i + 1}`} placeholder="0" value={money(row.cost)} onChange={(e) => setRow(i, { cost: e.target.value })} /></label>
            {(showOptional || Boolean(row.weight || row.karat)) && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm">Berat, gram<input className={field} inputMode="decimal" aria-label={`Berat gram barang ${i + 1}`} placeholder="mis. 2,5" value={row.weight} onChange={(e) => setRow(i, { weight: e.target.value })} /></label>
                <label className="block text-sm">Kadar<input className={field} aria-label={`Kadar barang ${i + 1}`} placeholder="mis. 8K" value={row.karat} onChange={(e) => setRow(i, { karat: e.target.value })} /></label>
              </div>
            )}
            {rows.length > 1 && (
              <button type="button" className={link} onClick={() => setRows(rows.filter((_, n) => n !== i))}>Hapus baris</button>
            )}
          </div>
        ))}
        <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => setRows([...rows, emptyRow])}>Tambah barang</button>
        <label className="block text-sm">Tanggal beli<input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        {accountSelect(accountId, setAccountId, 'Dibayar dari')}
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          aria-expanded={showOptional || Boolean(seller || rows.some((r) => r.weight || r.karat))}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          {showOptional || Boolean(seller || rows.some((r) => r.weight || r.karat))
            ? 'Sembunyikan detail opsional'
            : 'Tambah detail opsional (berat, kadar, penjual)'}
        </button>
        {(showOptional || Boolean(seller)) && (
          <label className="block text-sm">Nama penjual (boleh kosong)<input className={field} aria-label="Nama penjual" value={seller} onChange={(e) => setSeller(e.target.value)} /></label>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={direct} onChange={(e) => setDirect(e.target.checked)} />
          Langsung jual ke pengepul
        </label>
        {direct && (
          <label className="block text-sm">Uang dari pengepul (Rp)<input className={field} required inputMode="numeric" aria-label="Uang dari pengepul" placeholder="0" value={money(directAmount)} onChange={(e) => setDirectAmount(e.target.value)} /></label>
        )}
        {direct && accountSelect(directAccount, setDirectAccount, 'Uang pengepul masuk ke')}
        <p className="num-tabular text-sm">
          Total beli: <strong>{formatRp(totalBuy)}</strong>
        </p>
        {buyWillGoNegative && (
          <p className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-xs font-medium text-warning">
            Saldo {accountName(accountId)} saat ini {formatRp(buyAccountBalance)}. Setelah transaksi ini saldo akan menjadi{' '}
            <strong className="num-tabular">{formatRp(buyAccountBalance - buyOutflow)}</strong>. Pastikan sumber dana sudah tercatat.
          </p>
        )}
        <button className={primary}>{direct ? 'Simpan beli dan jual' : 'Simpan pembelian'}</button>
      </form>
      )}

      {tab === 'simpan' && (
      <section className={box}>
        <h2 className="font-bold">Disimpan ({held.length}) · {formatRp(held.reduce((s, i) => s + i.cost, 0))}</h2>
        {held.length === 0 && <p className="text-sm text-slate-600">Belum ada emas disimpan. Catat di tab Beli.</p>}
        {held.map((item) => (
          <div key={item.id} className="flex items-center gap-2 border-b border-[#E4E2DA] pb-2">
            <label className="flex min-h-11 flex-1 items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={picked.includes(item.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id))} />
              <span className="min-w-0 break-words">
                <strong>{item.description}</strong> · {formatRp(item.cost)}
                <span className="block text-slate-600">
                  {[item.date, item.weightGram && `${item.weightGram} g`, item.karat, item.sellerName].filter(Boolean).join(', ')}
                </span>
              </span>
            </label>
            <button
              type="button"
              className={link}
              onClick={() =>
                setToVoid({
                  kind: 'gold/voidItem',
                  id: item.id,
                  description: `${item.description} · ${formatRp(item.cost)} dikembalikan ke ${accountName(item.accountId)}.`,
                })
              }
            >
              Batalkan
            </button>
          </div>
        ))}
        {chosen.length > 0 && (
          <form onSubmit={submitSale} className="space-y-2 pt-1">
            <p className="text-sm">{chosen.length} barang dipilih, harga beli {formatRp(chosenCost)}</p>
            <label className="block text-sm">Total uang diterima (Rp)<input className={field} required inputMode="numeric" aria-label="Total uang diterima" placeholder="0" value={money(amount)} onChange={(e) => setAmount(e.target.value)} /></label>
            {digits(amount) > 0 && (
              <p className={`text-sm font-semibold ${result < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                {result < 0 ? 'Rugi' : 'Laba'} {formatRp(Math.abs(result))}
              </p>
            )}
            <label className="block text-sm">Tanggal jual<input type="date" className={field} value={sellDate} onChange={(e) => setSellDate(e.target.value)} /></label>
            {accountSelect(sellAccount, setSellAccount, 'Uang masuk ke')}
            <button className={primary}>Jual {chosen.length} barang</button>
          </form>
        )}
      </section>
      )}

      {tab === 'simpan' && validSales.length + conflictSales.length > 0 && (
        <section className={box}>
          <h2 className="font-bold">Penjualan</h2>
          {[...conflictSales, ...[...validSales].sort((a, b) => b.date.localeCompare(a.date))].map((sale) => (
            <div key={sale.id} className="flex items-center gap-2 border-b border-[#E4E2DA] pb-2 text-sm">
              <div className="min-w-0 flex-1 break-words">
                <strong>{formatRp(sale.amount)}</strong> · {sale.date}
                <span className="block text-slate-600">{describe(sale.itemIds)}</span>
                {conflictSales.includes(sale) && <span className="block font-semibold text-red-700">Bentrok, tidak dihitung. Batalkan yang salah.</span>}
              </div>
              <button
                type="button"
                className={link}
                onClick={() =>
                  setToVoid({
                    kind: 'gold/voidSale',
                    id: sale.id,
                    description: `${describe(sale.itemIds)} · ${formatRp(sale.amount)} dikurangi dari ${accountName(sale.accountId)}.`,
                  })
                }
              >
                Batalkan
              </button>
            </div>
          ))}
        </section>
      )}

      <ConfirmDialog
        open={pendingSale !== null}
        title={pendingSale?.title ?? ''}
        description={pendingSale?.description ?? ''}
        confirmLabel="Ya, simpan"
        cancelLabel="Periksa lagi"
        onCancel={() => setPendingSale(null)}
        onConfirm={() => {
          pendingSale?.run();
          setPendingSale(null);
        }}
      />

      <ConfirmDialog
        open={toVoid !== null}
        title={toVoid?.kind === 'gold/voidSale' ? 'Batalkan penjualan?' : 'Batalkan pembelian?'}
        description={toVoid?.description ?? ''}
        confirmLabel="Ya, batalkan"
        cancelLabel="Tidak"
        destructive
        onCancel={() => setToVoid(null)}
        onConfirm={() => {
          if (toVoid) dispatch({ type: toVoid.kind, id: toVoid.id });
          setToVoid(null);
        }}
      />
    </div>
  );
}
