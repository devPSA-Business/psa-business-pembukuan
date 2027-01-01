import { FormEvent, useState } from 'react';
import { useBookkeeping } from '../context/BookkeepingContext';
import { ORDER_STATUSES } from '../domain/bookkeeping/orders';
import type { OrderType, ServiceOrder } from '../types/bookkeeping';
import { whatsappLink } from '../utils/contacts';
import { formatDateID, formatRp, toDateInputValue } from '../utils/format';

const LABEL = { diterima: 'Diterima', dikerjakan: 'Dikerjakan', selesai: 'Selesai', diambil: 'Diambil' };
const TYPES: OrderType[] = ['sepuh', 'patri', 'reparasi', 'custom'];
const INPUT = 'mt-1 w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-base text-ink';
const BUTTON = 'min-h-11 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink';
const EMPTY = { customerName: '', phone: '', type: 'reparasi' as OrderType, item: '', dueDate: '', cost: '' };

function waLink(order: ServiceOrder): string | null {
  const base = whatsappLink(order.phone || '');
  const text = `Halo${order.customerName ? ` ${order.customerName}` : ''}, pesanan ${order.item} sudah selesai dan bisa diambil di toko. Terima kasih.`;
  return base && `${base}?text=${encodeURIComponent(text)}`;
}

export function ServiceOrders() {
  const { state, addOrder, setOrderStatus, cancelOrder } = useBookkeeping();
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [showTaken, setShowTaken] = useState(false);
  const today = toDateInputValue();
  const orders = (state.serviceOrders || []).filter((o) => !o.cancelledAt);
  const taken = orders.filter((o) => o.status === 'diambil');
  const active = orders
    .filter((o) => o.status !== 'diambil')
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { cost, dueDate, ...rest } = form;
    const digits = cost.replace(/\D/g, '');
    const ok = addOrder({ ...rest, dueDate: dueDate || undefined, estimatedCost: digits ? Number(digits) : undefined });
    if (ok) {
      setForm(EMPTY);
      setOpen(false);
    }
  };

  const field = (key: keyof typeof EMPTY, label: string, props: Record<string, unknown> = {}) => (
    <label className="block text-xs font-medium text-ink-muted">
      {label}
      <input className={INPUT} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );

  return (
    <section aria-labelledby="pesanan-title" className="rounded-xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="pesanan-title" className="text-base font-semibold text-ink">Pesanan Jasa ({active.length})</h2>
        <button type="button" className={BUTTON} onClick={() => setOpen(!open)}>{open ? 'Tutup' : 'Pesanan baru'}</button>
      </div>

      {open && (
        <form onSubmit={submit} className="mt-3 space-y-3">
          {field('customerName', 'Nama pelanggan (opsional)')}
          {field('phone', 'No. HP (opsional)', { type: 'tel' })}
          <label className="block text-xs font-medium text-ink-muted">
            Jenis
            <select className={INPUT} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as OrderType })}>
              {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          {field('item', 'Barang dan pekerjaan', { required: true })}
          {field('dueDate', 'Janji selesai', { type: 'date' })}
          {field('cost', 'Perkiraan biaya (Rp)', { inputMode: 'numeric' })}
          <button type="submit" className={BUTTON}>Simpan pesanan</button>
        </form>
      )}

      {active.length === 0 && !open && <p className="mt-3 text-sm text-ink-muted">Belum ada pesanan berjalan.</p>}
      <ul className="mt-2 divide-y divide-line">
        {[...active, ...(showTaken ? taken : [])].map((o) => {
          const step = ORDER_STATUSES.indexOf(o.status);
          const next = ORDER_STATUSES[step + 1];
          const prev = ORDER_STATUSES[step - 1];
          const late = !!o.dueDate && o.dueDate < today && (o.status === 'diterima' || o.status === 'dikerjakan');
          return (
            <li key={o.id} className="py-3">
              <p className="break-words text-sm font-semibold text-ink">{o.customerName ? `${o.customerName} · ${o.item}` : o.item}</p>
              <p className={`text-xs ${late ? 'font-medium text-warning' : 'text-ink-muted'}`}>
                {LABEL[o.status]} · {o.type}
                {o.dueDate ? ` · janji ${formatDateID(o.dueDate)}${late ? ' (terlambat)' : ''}` : ''}
                {o.estimatedCost !== undefined ? ` · ±${formatRp(o.estimatedCost)}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {next && (
                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() => {
                      if (next === 'diambil' && !window.confirm('Tandai diambil? Uang belum tercatat otomatis: pastikan pelunasan sudah dicatat di Kasir atau Tagihan.')) return;
                      setOrderStatus(o.id, next);
                    }}
                  >
                    Tandai {LABEL[next]}
                  </button>
                )}
                {prev && <button type="button" className={BUTTON} onClick={() => setOrderStatus(o.id, prev)}>Kembali ke {LABEL[prev]}</button>}
                {o.status === 'selesai' && waLink(o) && (
                  <a className={`${BUTTON} inline-flex items-center`} href={waLink(o)!} target="_blank" rel="noreferrer">Kabari via WA</a>
                )}
                {o.status !== 'diambil' && (
                  <button type="button" className={BUTTON} onClick={() => window.confirm(`Batalkan pesanan ${o.customerName || o.item}?`) && cancelOrder(o.id)}>Batalkan</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {taken.length > 0 && (
        <button type="button" className="mt-2 text-xs font-semibold text-accent" onClick={() => setShowTaken(!showTaken)}>
          {showTaken ? 'Sembunyikan' : 'Lihat'} yang sudah diambil ({taken.length})
        </button>
      )}
    </section>
  );
}
