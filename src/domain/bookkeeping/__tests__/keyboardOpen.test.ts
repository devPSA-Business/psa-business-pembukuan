import { describe, expect, it } from 'vitest';
import { isVirtualKeyboardOpen } from '../../../hooks/useKeyboardOpen';

describe('isVirtualKeyboardOpen', () => {
  it('tidak menganggap alamat bar browser atau resize kecil sebagai keyboard', () => {
    expect(isVirtualKeyboardOpen(740, 740)).toBe(false);
    expect(isVirtualKeyboardOpen(740, 690)).toBe(false);
    expect(isVirtualKeyboardOpen(740, null)).toBe(false);
  });

  it('mengenali keyboard virtual yang menutupi bagian bawah layar', () => {
    expect(isVirtualKeyboardOpen(740, 440)).toBe(true);
    expect(isVirtualKeyboardOpen(740, 610)).toBe(true);
  });
});
