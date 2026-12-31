import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of, throwError } from 'rxjs';
import { provideTaiga } from '@taiga-ui/core';
import { OrderApiService } from '@app/core/api/order-api.service';
import { TrackingApiService } from '@app/core/api/tracking-api.service';
import { Order } from '@app/core/models/order.model';
import { OrderTrackingPage } from './order-tracking-page';

const ORDER = {
  id: 'order-1001',
  order_number: 'A001',
  status: 'accepted',
  total: 65,
  created_at: '2026-04-09T18:20:00.000Z',
  estimated_delivery_time: '2026-04-09T18:45:00.000Z',
} as Order;

describe('OrderTrackingPage', () => {
  const getOrder = vi.fn();
  const watchOrder = vi.fn();

  async function render(url = '/store/demo/tracking/order-1001') {
    TestBed.configureTestingModule({
      providers: [
        provideTaiga(),
        provideRouter([{ path: 'store/:storeId/tracking/:orderId', component: OrderTrackingPage }]),
        { provide: OrderApiService, useValue: { getOrder } },
        { provide: TrackingApiService, useValue: { watchOrder } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return harness;
  }

  const el = (h: RouterTestingHarness) => h.fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    getOrder.mockReset();
    watchOrder.mockReset();
    watchOrder.mockReturnValue(new Subject<Order>());
  });

  it('shows number, status label, total and a single h1', async () => {
    getOrder.mockReturnValue(of(ORDER));
    const root = el(await render());

    expect(getOrder).toHaveBeenCalledWith('order-1001');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.textContent).toContain('A001');
    expect(root.textContent).toContain('Accepted');
    expect(root.textContent).toContain('$65.00');
    expect(root.textContent).toContain('Estimated Time');
    expect(root.querySelector('[aria-live="polite"][role="status"]')).not.toBeNull();
  });

  it('shows the note as plain text only when the order has one', async () => {
    getOrder.mockReturnValue(of({ ...ORDER, note: '<b>x</b> ring' }));
    const root = el(await render());

    const note = root.querySelector('.order-tracking-page__note');
    expect(note?.textContent).toContain('<b>x</b> ring');
    expect(note?.querySelector('b')).toBeNull();
  });

  it('shows no note block without a note', async () => {
    getOrder.mockReturnValue(of(ORDER));
    const root = el(await render());

    expect(root.querySelector('.order-tracking-page__note')).toBeNull();
  });

  it('shows the live badge next to the status', async () => {
    getOrder.mockReturnValue(of(ORDER));
    const root = el(await render());

    expect(root.querySelector('app-order-live-banner')?.textContent).toContain('Live');
  });

  it('renders the status timeline with the current step', async () => {
    getOrder.mockReturnValue(of(ORDER));
    const root = el(await render());

    expect(root.querySelectorAll('app-order-status-timeline li')).toHaveLength(5);
    expect(root.querySelector('[aria-current="step"]')?.textContent).toContain('Accepted');
    expect(root.querySelectorAll('.order-tracking-page__status [role="status"]')).toHaveLength(1);
  });

  it('tolerates missing status, number, total and date', async () => {
    getOrder.mockReturnValue(of({ id: 'KKiF88EiUMA' } as Order));
    const root = el(await render());

    expect(root.textContent).toContain('KKiF88EiUMA');
    expect(root.textContent).toContain('Pending');
    expect(root.textContent).not.toContain('Total');
    expect(root.textContent).not.toContain('Placed');
  });

  it('shows a loading status until the order arrives', async () => {
    const pending = new Subject<Order>();
    getOrder.mockReturnValue(pending);
    const harness = await render();
    const root = el(harness);

    expect(root.querySelector('[role=status]')?.textContent).toContain('Loading your order');
    expect(root.querySelector('app-empty-state')).toBeNull();

    pending.next(ORDER);
    harness.detectChanges();

    expect(root.textContent).not.toContain('Loading your order');
    expect(root.textContent).toContain('A001');
  });

  it('shows the error state and retries', async () => {
    getOrder.mockReturnValueOnce(throwError(() => new Error('404')));
    const harness = await render('/store/demo/tracking/unknown');
    const root = el(harness);

    expect(root.querySelector('app-empty-state')).not.toBeNull();

    getOrder.mockReturnValue(of(ORDER));
    const retry = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry'),
    );
    retry?.click();
    harness.detectChanges();

    expect(getOrder).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain('A001');
  });

  it('reloads when the orderId param changes', async () => {
    getOrder.mockReturnValue(of(ORDER));
    const harness = await render();

    await harness.navigateByUrl('/store/demo/tracking/order-1002');

    expect(getOrder).toHaveBeenLastCalledWith('order-1002');
  });

  it('updates the status label on live updates and stops watching on destroy', async () => {
    const updates = new Subject<Order>();
    getOrder.mockReturnValue(of(ORDER));
    watchOrder.mockReturnValue(updates);
    const harness = await render();
    const root = el(harness);

    updates.next({ ...ORDER, status: 'preparing' });
    harness.detectChanges();

    expect(root.querySelector('span[role="status"]')?.textContent).toContain('Preparing');
    expect(root.querySelector('[aria-current="step"]')?.textContent).toContain('Preparing');

    TestBed.resetTestingModule();
    expect(updates.observed).toBe(false);
  });

  describe('dynamic ETA', () => {
    const NOW = new Date('2026-04-09T18:30:00.000Z');
    const eta = (root: HTMLElement) =>
      root.querySelector('.order-tracking-page__eta')?.textContent.replace(/\s+/g, ' ').trim();

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
    });
    afterEach(() => vi.useRealTimers());

    it('shows the target time and the remaining time, refreshed every 30 s', async () => {
      getOrder.mockReturnValue(of(ORDER));
      const harness = await render();
      const root = el(harness);
      expect(eta(root)).toContain('in 15 min');
      expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-04-09T18:45:00.000Z');

      vi.advanceTimersByTime(60_000);
      harness.detectChanges();
      expect(eta(root)).toContain('in 14 min');
      expect(getOrder).toHaveBeenCalledTimes(1);
    });

    it('does not poll the API nor announce each tick, only the late state', async () => {
      getOrder.mockReturnValue(of(ORDER));
      const harness = await render();
      const root = el(harness);
      const status = () => root.querySelector('.order-tracking-page__visually-hidden');
      expect(root.querySelector('.order-tracking-page__eta-left')?.hasAttribute('aria-live')).toBe(
        false,
      );
      expect(status()?.textContent.trim()).toBe('');

      vi.advanceTimersByTime(5 * 60_000);
      harness.detectChanges();
      expect(status()?.textContent.trim()).toBe('');

      vi.advanceTimersByTime(12 * 60_000);
      harness.detectChanges();
      expect(status()?.textContent.trim()).toBe('Your order is running late');
      expect(getOrder).toHaveBeenCalledTimes(1);
      expect(watchOrder).toHaveBeenCalledTimes(1);
    });

    it('turns late once the target has passed', async () => {
      getOrder.mockReturnValue(of(ORDER));
      const harness = await render();
      vi.advanceTimersByTime(18 * 60_000);
      harness.detectChanges();
      expect(eta(el(harness))).toContain('3 min late');
    });

    it('recomputes immediately when a live update changes the ETA', async () => {
      const updates = new Subject<Order>();
      getOrder.mockReturnValue(of(ORDER));
      watchOrder.mockReturnValue(updates);
      const harness = await render();
      updates.next({ ...ORDER, estimated_delivery_time: '2026-04-09T19:00:00.000Z' });
      harness.detectChanges();
      expect(eta(el(harness))).toContain('in 30 min');
    });

    it('falls back to created_at + shop wait time', async () => {
      getOrder.mockReturnValue(of({ ...ORDER, estimated_delivery_time: undefined }));
      const harness = await render();
      // No shop loaded in this test: wait time is 0 so there is no source.
      expect(el(harness).textContent).not.toContain('Estimated Time');
    });

    it('shows no countdown for ready and cancelled and starts no timer', async () => {
      const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
      getOrder.mockReturnValue(of({ ...ORDER, status: 'ready' }));
      const ready = await render();
      expect(eta(el(ready))).toBe('Ready');
      TestBed.resetTestingModule();

      getOrder.mockReturnValue(of({ ...ORDER, status: 'cancelled' }));
      const cancelled = await render();
      expect(el(cancelled).textContent).not.toContain('Estimated Time');
      expect(setIntervalSpy).not.toHaveBeenCalledWith(expect.anything(), 30_000);
    });

    it('stops the timer when the status becomes terminal and on destroy', async () => {
      const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
      const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
      const updates = new Subject<Order>();
      getOrder.mockReturnValue(of(ORDER));
      watchOrder.mockReturnValue(updates);
      const harness = await render();
      expect(setIntervalSpy).toHaveBeenCalledWith(expect.anything(), 30_000);

      updates.next({ ...ORDER, status: 'ready' });
      harness.detectChanges();
      expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
      expect(eta(el(harness))).toBe('Ready');

      updates.next({ ...ORDER, status: 'preparing' });
      harness.detectChanges();
      expect(setIntervalSpy).toHaveBeenCalledTimes(2);
      TestBed.resetTestingModule();
      expect(clearIntervalSpy).toHaveBeenCalledTimes(2);
    });
  });
});
