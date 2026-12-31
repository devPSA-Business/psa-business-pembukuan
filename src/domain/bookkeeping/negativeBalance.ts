import { BookkeepingState } from '../../types/bookkeeping';
import { getAllAccountBalances } from '../../utils/analytics';
import { formatRp } from '../../utils/format';
import { applyBookkeepingAction, BookkeepingAction } from './reducer';

/**
 * Coba aksi tanpa menyimpan, lalu sebut akun yang menjadi (makin) minus karenanya.
 * Hanya peringatan: saldo boleh minus.
 */
export function negativeBalanceWarning(state: BookkeepingState, action: BookkeepingAction): string | null {
  const result = applyBookkeepingAction(state, action);
  if (!result.feedback.ok) return null;
  const before = getAllAccountBalances(state);
  const after = getAllAccountBalances(result.state);
  const minus = state.accounts
    .filter((a) => after[a.id] < 0 && after[a.id] < before[a.id])
    .map((a) => `${a.name} menjadi −${formatRp(-after[a.id])}`);
  return minus.length ? `Saldo akan minus: ${minus.join(', ')}.` : null;
}
