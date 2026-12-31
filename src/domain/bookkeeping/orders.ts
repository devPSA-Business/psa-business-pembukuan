import type { BookkeepingState, OrderStatus, ServiceOrder } from '../../types/bookkeeping';
import { toDateInputValue } from '../../utils/format';
import { isValidCalendarDate } from './migrations';

export const ORDER_STATUSES: OrderStatus[] = ['diterima', 'dikerjakan', 'selesai', 'diambil'];

export type NewOrder = Pick<ServiceOrder, 'customerName' | 'phone' | 'type' | 'item' | 'dueDate' | 'estimatedCost'>;

type OrderAction =
  | { type: 'order/add'; order: NewOrder }
  | { type: 'order/status'; id: string; status: OrderStatus }
  | { type: 'order/cancel'; id: string };

export function applyOrderAction(state: BookkeepingState, action: OrderAction, nowIso: string, deviceId: string) {
  const orders = state.serviceOrders || [];
  const fail = (message: string) => ({ state, feedback: { ok: false, tone: 'error' as const, message } });
  const done = (serviceOrders: ServiceOrder[], message: string) => ({
    state: { ...state, serviceOrders },
    feedback: { ok: true, tone: 'success' as const, message },
  });

  if (action.type === 'order/add') {
    const { order } = action;
    const customerName = order.customerName.trim();
    const item = order.item.trim();
    if (!customerName || !item) return fail('Nama pelanggan dan barang wajib diisi.');
    if (order.dueDate && !isValidCalendarDate(order.dueDate)) return fail('Tanggal janji selesai tidak valid.');
    const cost = order.estimatedCost;
    if (cost !== undefined && (!Number.isSafeInteger(cost) || cost < 0)) return fail('Perkiraan biaya tidak valid.');
    const next: ServiceOrder = {
      ...order,
      id: `ord-${crypto.randomUUID()}`,
      customerName,
      item,
      phone: order.phone?.trim() || undefined,
      status: 'diterima',
      createdDate: toDateInputValue(),
      updatedAt: nowIso,
      deviceId,
    };
    return done([next, ...orders], `Pesanan ${customerName} diterima.`);
  }

  const target = orders.find((o) => o.id === action.id && !o.cancelledAt);
  if (!target) return fail('Pesanan tidak ditemukan atau sudah dibatalkan.');
  const patch = action.type === 'order/cancel' ? { cancelledAt: nowIso } : { status: action.status };
  return done(
    orders.map((o) => (o.id === target.id ? { ...o, ...patch, updatedAt: nowIso, deviceId } : o)),
    action.type === 'order/cancel' ? 'Pesanan dibatalkan.' : `Status pesanan: ${action.status}.`
  );
}
