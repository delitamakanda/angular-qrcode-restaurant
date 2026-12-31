import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IN_PROGRESS_ORDER_STATUSES } from '@app/core/constants/order.constants';
import { Order, OrderStatus } from '@app/core/models/order.model';
import { OrderMode } from '@app/core/models/store.model';
import { OrderHistoryItem } from './order-history-item';

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    store_id: 'demo',
    status: 'pending',
    order_number: 'A001',
    mode: 'take_away',
    items: [{ quantity: 2 }, { quantity: 1 }] as Order['items'],
    created_at: '2026-01-01T10:00:00Z',
    total: 12.5,
    discount: 0,
    fees: 0,
    subtotal: 12.5,
    ...overrides,
  };
}

function render(value: Order) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(OrderHistoryItem);
  fixture.componentRef.setInput('order', value);
  fixture.detectChanges();
  const link = (fixture.nativeElement as HTMLElement).querySelector('a');
  if (!link) throw new Error('No link rendered');
  return link;
}

describe('OrderHistoryItem', () => {
  it.each<[OrderMode, string]>([
    ['dine_in', 'Dine in'],
    ['take_away', 'Take away'],
    ['delivery', 'Delivery'],
  ])('shows the %s mode as "%s"', (mode, label) => {
    expect(render(order({ mode })).textContent).toContain(label);
  });

  it('sums item quantities and pluralises', () => {
    expect(render(order()).textContent).toContain('3 items');
  });

  it('uses the singular for a single item', () => {
    const link = render(order({ items: [{ quantity: 1 }] as Order['items'] }));

    expect(link.textContent).toContain('1 item');
    expect(link.textContent).not.toContain('1 items');
  });

  it('shows the order number, status label and formatted total', () => {
    const text = render(order({ status: 'preparing' })).textContent;

    expect(text).toContain('A001');
    expect(text).toContain('Preparing');
    expect(text).toContain('$12.50');
  });

  it('has an accessible name readable out of context', () => {
    expect(render(order({ status: 'ready' })).getAttribute('aria-label')).toBe('Order A001, Ready');
  });

  it.each(IN_PROGRESS_ORDER_STATUSES)(
    'links to tracking for the in-progress status "%s"',
    (status) => {
      expect(render(order({ status })).getAttribute('href')).toMatch(/tracking\/o1$/);
    },
  );

  it.each<OrderStatus>(['completed', 'cancelled'])(
    'links to the confirmation for the final status "%s"',
    (status) => {
      expect(render(order({ status })).getAttribute('href')).toMatch(/confirmation\/o1$/);
    },
  );
});
