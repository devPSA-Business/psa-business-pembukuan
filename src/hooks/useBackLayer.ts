import { useEffect, useRef } from 'react';
import { BackLayer, addBackLayer, scheduleBackSync } from '../utils/backStack';

/** steps: berapa kali tombol Kembali masih ditangani lapisan ini (popup: 0 atau 1). */
export function useBackLayer(steps: number | boolean, onBack: () => void, priority = 1) {
  const count = Number(steps);
  const layerRef = useRef<BackLayer>({ priority, steps: 0, onBack });
  layerRef.current.onBack = onBack;
  const open = count > 0;

  useEffect(() => {
    if (!open) return;
    return addBackLayer(layerRef.current);
  }, [open]);

  useEffect(() => {
    layerRef.current.steps = count;
    scheduleBackSync();
  }, [count]);
}
