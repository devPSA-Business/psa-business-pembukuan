import { TransactionKind } from '../types/bookkeeping';

/** Draf isian Catat yang belum disimpan. Hanya di memori: hilang bila aplikasi ditutup. */
export interface EntryDraft {
  kind: TransactionKind;
  category: string;
  subcategory: string;
  amountInput: string;
  accountId: string;
  toAccountId: string;
  /** Hanya diisi bila pengguna memilih tanggal selain hari ini. */
  date?: string;
  counterparty: string;
  reference: string;
  note: string;
  inventoryItemId: string;
  quantityInput: string;
  entryMode: 'cepat' | 'lengkap';
  amountTyped?: boolean;
}

let draft: EntryDraft | null = null;

export const readEntryDraft = () => draft;
export const writeEntryDraft = (next: EntryDraft | null) => {
  draft = next;
};
