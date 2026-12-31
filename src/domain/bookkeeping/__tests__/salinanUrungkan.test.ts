import { describe, expect, it } from 'vitest';
import { createEmptyState, createSampleState } from '../../../data/seedData';
import { planUndo } from '../disposable';

const ownBook = () => {
  const book = createEmptyState();
  book.accounts[0].openingBalance = 750_000;
  return book;
};
const editedSample = () => {
  const book = createSampleState();
  book.transactions[0].amount += 1_000;
  return book;
};

describe('planUndo: salinan Urungkan hanya satu slot', () => {
  it('buku sendiri disalin', () => {
    expect(planUndo(ownBook(), null)).toBe('save');
  });

  it('buku yang persis kosong atau persis contoh tidak menimpa salinan', () => {
    expect(planUndo(createEmptyState(), ownBook())).toBe('keep');
    expect(planUndo(createSampleState(), ownBook())).toBe('keep');
  });

  it('data contoh yang diubah tidak boleh menimpa salinan data asli', () => {
    expect(planUndo(editedSample(), ownBook())).toBe('block');
  });

  it('data contoh yang diubah tetap disalin bila tidak ada data asli yang terancam', () => {
    expect(planUndo(editedSample(), null)).toBe('save');
    expect(planUndo(editedSample(), createSampleState())).toBe('save');
    expect(planUndo(editedSample(), editedSample())).toBe('save');
  });
});
