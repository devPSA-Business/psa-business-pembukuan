import { describe, expect, it } from 'vitest';
import { whatsappLink } from './contacts';

describe('whatsappLink', () => {
  it('mengubah awalan 0, 8, dan +62 menjadi 62', () => {
    expect(whatsappLink('0812-3456-7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('812 3456 7890')).toBe('https://wa.me/6281234567890');
    expect(whatsappLink('+62 812 3456 7890')).toBe('https://wa.me/6281234567890');
  });

  it('menolak nomor yang tidak terbaca', () => {
    expect(whatsappLink('-')).toBeNull();
    expect(whatsappLink('12345')).toBeNull();
  });
});
