import { TestBed } from '@angular/core/testing';
import { provideTaiga } from '@taiga-ui/core';
import { Order, OrderStatus } from '@app/core/models/order.model';
import { RecentOrders } from './recent-orders';

const sample = (id: string, status: OrderStatus): Order => ({
  id,
  store_id: 'demo',
  status,
  order_number: id,
  mode: 'dine_in',
  items: [],
  created_at: '2026-01-01T10:00:00Z',
  total: 10,
  discount: 0,
  fees: 0,
  subtotal: 10,
});

describe('RecentOrders', () => {
  function render(orders: Order[], busy: string[] = []) {
    TestBed.configureTestingModule({ providers: [provideTaiga()] });
    const fixture = TestBed.createComponent(RecentOrders);
    fixture.componentRef.setInput('orders', orders);
    fixture.componentRef.setInput('busyIds', new Set(busy));
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('offers the next step and cancel for an active order', () => {
    const { el } = render([sample('A1', 'pending')]);
    const labels = [...el.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual(['Order A1: mark as accepted', 'Order A1: cancel']);
  });

  it('offers no action for final orders', () => {
    const { el } = render([sample('A1', 'completed'), sample('A2', 'cancelled')]);
    expect(el.querySelectorAll('button')).toHaveLength(0);
  });

  it('emits the requested status', () => {
    const { fixture, el } = render([sample('A1', 'ready')]);
    const emitted: unknown[] = [];
    fixture.componentInstance.statusChange.subscribe((change) => emitted.push(change));
    el.querySelector('button')?.click();
    expect(emitted).toEqual([{ orderId: 'A1', status: 'completed' }]);
  });

  it('disables only the busy order', () => {
    const { el } = render([sample('A1', 'pending'), sample('A2', 'pending')], ['A1']);
    const [first, second] = [...el.querySelectorAll('.recent-orders__item')];
    expect(first.querySelector('button')?.disabled).toBe(true);
    expect(first.querySelector('button')?.getAttribute('aria-busy')).toBe('true');
    expect(second.querySelector('button')?.disabled).toBe(false);
  });
});
