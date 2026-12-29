import { OrderStatus } from '@app/core/models/order.model';
import {
  ORDER_STATUSES,
  nextStatuses as serverNextStatuses,
} from '../../../../functions/api/_order-status';
import { ORDER_STATUS_LABELS, nextStatuses } from './order.constants';

describe('ORDER_STATUS_LABELS', () => {
  it('has a readable label for every order status', () => {
    const statuses: OrderStatus[] = [
      'pending',
      'accepted',
      'preparing',
      'ready',
      'cancelled',
      'completed',
    ];

    expect(Object.keys(ORDER_STATUS_LABELS).sort()).toEqual([...statuses].sort());
    for (const status of statuses) {
      expect(ORDER_STATUS_LABELS[status]).toMatch(/^[A-Z][a-z]+$/);
    }
  });
});

describe('order status transitions', () => {
  it('are identical in the client and in the Cloudflare Function', () => {
    expect([...ORDER_STATUSES].sort()).toEqual(Object.keys(ORDER_STATUS_LABELS).sort());
    for (const status of ORDER_STATUSES) {
      expect(serverNextStatuses(status)).toEqual(nextStatuses(status));
    }
  });

  it('offers the next step and cancellation, nothing from a final status', () => {
    expect(nextStatuses('pending')).toEqual(['accepted', 'cancelled']);
    expect(nextStatuses('ready')).toEqual(['completed', 'cancelled']);
    expect(nextStatuses('completed')).toEqual([]);
    expect(nextStatuses('cancelled')).toEqual([]);
  });
});
