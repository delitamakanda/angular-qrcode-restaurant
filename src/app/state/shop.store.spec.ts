import { TestBed } from '@angular/core/testing';
import { UiStore } from './ui.store';
import { StoreApiService } from '@app/core/api/store-api.service';
import { Store } from '@app/core/models/store.model';
import { of, throwError } from 'rxjs';
import { ShopStore } from './shop.store';

const demo: Store = {
  id: 'demo',
  name: 'Demo',
  currency: 'EUR',
  is_open: true,
  supported_modes: ['dine_in', 'take_away', 'delivery'],
};
const zen: Store = { ...demo, id: 'zen', name: 'Zen', supported_modes: ['dine_in', 'take_away'] };
const kiosk: Store = { ...demo, id: 'kiosk', name: 'Kiosk', supported_modes: ['take_away'] };

describe('ShopStore', () => {
  const all = [demo, zen, kiosk];

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StoreApiService,
          useValue: {
            getStores: () => of(all),
            getStore: (id: string) => of(all.find((s) => s.id === id)),
          },
        },
      ],
    });
    return TestBed.inject(ShopStore);
  }

  it('loadStores fills the list of stores', async () => {
    const shop = setup();

    await shop.loadStores();

    expect(shop.stores()).toEqual(all);
  });

  it('picks the first supported mode on first load', async () => {
    const shop = setup();

    await shop.loadStore('zen');

    expect(shop.store()?.id).toBe('zen');
    expect(shop.selectedMode()).toBe('dine_in');
  });

  it('keeps the selected mode when the new store supports it', async () => {
    const shop = setup();
    await shop.loadStore('demo');
    shop.setMode('take_away');

    await shop.loadStore('zen');

    expect(shop.selectedMode()).toBe('take_away');
  });

  it('falls back to the first supported mode when the new store does not support it', async () => {
    const shop = setup();
    await shop.loadStore('demo');
    shop.setMode('delivery');

    await shop.loadStore('zen');

    expect(shop.selectedMode()).toBe('dine_in');

    await shop.loadStore('kiosk');

    expect(shop.selectedMode()).toBe('take_away');
  });

  it('exposes defaults without a store', () => {
    const shop = setup();

    expect(shop.isOpen()).toBe(false);
    expect(shop.currency()).toBe('EUR');
    expect(shop.estimatedWaitTime()).toBe(0);
    expect(shop.isLoading()).toBe(false);
  });

  it('derives isOpen, currency and estimatedWaitTime from the loaded store', async () => {
    const shop = setup();
    shop.store.set({ ...demo, is_open: false, currency: 'USD', estimated_wait_minutes: 12 });

    expect(shop.isOpen()).toBe(false);
    expect(shop.currency()).toBe('USD');
    expect(shop.estimatedWaitTime()).toBe(12);

    await shop.loadStore('demo');

    expect(shop.isOpen()).toBe(true);
    expect(shop.currency()).toBe('EUR');
    expect(shop.estimatedWaitTime()).toBe(0);
  });

  it('setMode updates the selected mode', () => {
    const shop = setup();

    shop.setMode('delivery');

    expect(shop.selectedMode()).toBe('delivery');
  });

  it('loadStore toggles isLoading and notifies the UiStore', async () => {
    const shop = setup();
    const ui = TestBed.inject(UiStore);
    const start = vi.spyOn(ui, 'startLoading');
    const stop = vi.spyOn(ui, 'stopLoading');

    const pending = shop.loadStore('demo');
    expect(shop.isLoading()).toBe(true);
    expect(ui.isGlobalLoading()).toBe(true);
    await pending;

    expect(shop.isLoading()).toBe(false);
    expect(ui.isGlobalLoading()).toBe(false);
    expect(start).toHaveBeenCalledWith('loadStore-demo');
    expect(stop).toHaveBeenCalledWith('loadStore-demo');
  });

  it('loadStore releases the loading state when the request fails', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StoreApiService,
          useValue: { getStore: () => throwError(() => new Error('HTTP 500')) },
        },
      ],
    });
    const shop = TestBed.inject(ShopStore);
    const ui = TestBed.inject(UiStore);

    await expect(shop.loadStore('demo')).rejects.toThrow('HTTP 500');

    expect(shop.isLoading()).toBe(false);
    expect(shop.store()).toBeNull();
    expect(ui.isGlobalLoading()).toBe(false);
    expect(ui.hasGlobalLoading()).toBe(false);
  });
});
