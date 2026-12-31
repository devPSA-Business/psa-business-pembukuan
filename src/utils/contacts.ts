import { Contact, DebtItem, GoldItem, Transaction } from '../types/bookkeeping';
import { isActiveRecord } from './format';

/** Saran nama pelanggan/pemasok dari buku kontak dan riwayat, urut abjad tanpa duplikat. */
export function getContactSuggestions(state: { contacts: Contact[]; transactions: Transaction[]; debts: DebtItem[]; goldItems: GoldItem[] }): string[] {
  const names = new Set<string>();
  for (const c of state.contacts) {
    if (isActiveRecord(c) && c.name.trim()) names.add(c.name.trim());
  }
  for (const tx of state.transactions) {
    if (tx.counterparty?.trim()) names.add(tx.counterparty.trim());
  }
  for (const debt of state.debts) {
    if (debt.counterparty.trim()) names.add(debt.counterparty.trim());
  }
  for (const item of state.goldItems) {
    if (item.sellerName?.trim()) names.add(item.sellerName.trim());
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, 'id'));
}

/** Tautan WhatsApp dari nomor HP Indonesia; null bila nomor tidak terbaca. */
export function whatsappLink(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return digits.length >= 10 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
}
