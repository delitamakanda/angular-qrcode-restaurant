import { OrderStatus } from '@app/core/models/order.model';
import {
  ORDER_STATUSES,
  nextStatuses as serverNextStatuses,
} from '../../../../functions/api/_order-status';
import { ORDER_STATUS_LIST, nextStatuses, orderStatusKey } from './order.constants';

describe('ORDER_STATUS_LIST', () => {
  it('lists every order status with a translation key', () => {
    const statuses: OrderStatus[] = [
      'pending',
      'accepted',
      'preparing',
      'ready',
      'cancelled',
      'completed',
    ];

    expect([...ORDER_STATUS_LIST].sort()).toEqual([...statuses].sort());
    for (const status of statuses) {
      expect(orderStatusKey(status)).toBe(`orderStatus.${status}`);
    }
  });
});

describe('order status transitions', () => {
  it('are identical in the client and in the Cloudflare Function', () => {
    expect([...ORDER_STATUSES].sort()).toEqual([...ORDER_STATUS_LIST].sort());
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
