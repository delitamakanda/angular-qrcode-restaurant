import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { provideTaiga } from '@taiga-ui/core';
import { OrderApiService } from '@app/core/api/order-api.service';
import { Order } from '@app/core/models/order.model';
import { AdminDashboardPage } from './admin-dashboard-page';

const sample = (id: string, status: Order['status'], total: number, at: string): Order => ({
  id,
  store_id: 'demo',
  status,
  order_number: id,
  mode: 'dine_in',
  items: [],
  created_at: at,
  total,
  discount: 0,
  fees: 0,
  subtotal: total,
});

describe('AdminDashboardPage', () => {
  const getOrders = vi.fn();
  const updateOrderStatus = vi.fn();

  let fixture: ComponentFixture<AdminDashboardPage>;

  async function render() {
    TestBed.configureTestingModule({
      imports: [AdminDashboardPage],
      providers: [
        provideTaiga(),
        provideRouter([]),
        { provide: OrderApiService, useValue: { getOrders, updateOrderStatus } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'demo' } } },
        },
      ],
    });
    fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    getOrders.mockReset();
    updateOrderStatus.mockReset();
  });

  it('renders KPIs, 6 status counters and latest orders', async () => {
    getOrders.mockReturnValue(
      of([
        sample('A1', 'pending', 10, '2026-01-01T10:00:00Z'),
        sample('A2', 'cancelled', 5, '2026-01-01T11:00:00Z'),
      ]),
    );
    const el = await render();
    expect(el.querySelector('h1')?.textContent).toContain('Dashboard');
    expect(el.querySelectorAll('app-kpi-card')).toHaveLength(4);
    expect(el.textContent).toContain('$10.00');
    expect(el.querySelectorAll('.status-breakdown__item')).toHaveLength(6);
    expect(el.querySelectorAll('.recent-orders__item')).toHaveLength(2);
  });

  it('shows the empty state', async () => {
    getOrders.mockReturnValue(of([]));
    const el = await render();
    expect(el.textContent).toContain('No orders');
    expect(el.querySelector('app-kpi-card')).toBeNull();
  });

  it('shows the error and retries', async () => {
    getOrders.mockReturnValueOnce(throwError(() => new Error('x')));
    const el = await render();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    getOrders.mockReturnValue(of([sample('A1', 'ready', 10, '2026-01-01T10:00:00Z')]));
    el.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
    expect(getOrders).toHaveBeenCalledTimes(2);
  });

  it('wires the status action to the store and updates the row', async () => {
    getOrders.mockReturnValue(of([sample('A1', 'pending', 10, '2026-01-01T10:00:00Z')]));
    updateOrderStatus.mockReturnValue(of(sample('A1', 'accepted', 10, '2026-01-01T10:00:00Z')));
    const el = await render();
    el.querySelector<HTMLButtonElement>('button[aria-label="Order A1: mark as accepted"]')?.click();
    expect(updateOrderStatus).toHaveBeenCalledWith('A1', 'accepted');
    fixture.detectChanges();
    expect(el.querySelector('.recent-orders__item')?.textContent).toContain('Accepted');
  });

  it('shows an alert when the update fails', async () => {
    getOrders.mockReturnValue(of([sample('A1', 'pending', 10, '2026-01-01T10:00:00Z')]));
    updateOrderStatus.mockReturnValue(throwError(() => new Error('x')));
    const el = await render();
    el.querySelector<HTMLButtonElement>('button[aria-label="Order A1: cancel"]')?.click();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('A1');
    expect(el.querySelector('.recent-orders__item')?.textContent).toContain('Pending');
  });
});
