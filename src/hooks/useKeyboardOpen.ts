import { useEffect, useState } from 'react';

export const KEYBOARD_VIEWPORT_THRESHOLD_PX = 120;

/** Keyboard virtual menutupi bagian bawah bila visual viewport jauh lebih pendek dari window. */
export function isVirtualKeyboardOpen(innerHeight: number, visualViewportHeight: number | null): boolean {
  return visualViewportHeight !== null && innerHeight - visualViewportHeight > KEYBOARD_VIEWPORT_THRESHOLD_PX;
}

/**
 * Mendeteksi keyboard virtual pada mode resize-visual. Pada browser yang mengecilkan innerHeight,
 * bottom-nav fixed sudah ikut naik ke atas keyboard sehingga tidak perlu disembunyikan.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setOpen(isVirtualKeyboardOpen(window.innerHeight, vv.height));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return open;
}
