import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { MenuApiService } from '@app/core/api/menu-api.service';
import { MenuCategory, MenuItem } from '@app/core/models/menu-item.model';
import { AdminMenuStore } from './admin-menu.store';

const category = (id: string, sort_order: number): MenuCategory => ({
  id,
  name: id,
  sort_order,
});
const item = (id: string, category_id: string, is_sold_out = false): MenuItem => ({
  id,
  name: `Name ${id}`,
  category_id,
  base_price: 5,
  is_sold_out,
});

describe('AdminMenuStore', () => {
  const getCategories = vi.fn();
  const getItems = vi.fn();
  const setItemSoldOut = vi.fn();

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        { provide: MenuApiService, useValue: { getCategories, getItems, setItemSoldOut } },
      ],
    });
    getCategories.mockReturnValue(of([category('c2', 2), category('c1', 1), category('c3', 3)]));
    getItems.mockReturnValue(of([item('a', 'c1'), item('b', 'c2', true)]));
    const store = TestBed.inject(AdminMenuStore);
    store.load('demo');
    return store;
  }

  beforeEach(() => {
    getCategories.mockReset();
    getItems.mockReset();
    setItemSoldOut.mockReset();
  });

  it('loads items grouped by sorted category, skipping empty ones', () => {
    const store = setup();
    expect(store.groups().map((g) => [g.category.id, g.items.map((i) => i.id)])).toEqual([
      ['c1', ['a']],
      ['c2', ['b']],
    ]);
    expect(store.groups()[1].items[0].is_sold_out).toBe(true);
  });

  it('exposes a load error', () => {
    const store = setup();
    getItems.mockReturnValue(throwError(() => new Error('x')));
    store.load('demo');
    expect(store.error()).toBe('Could not load the menu.');
    expect(store.groups()).toEqual([]);
  });

  it('applies the value returned by the server and announces it', () => {
    const store = setup();
    setItemSoldOut.mockReturnValue(of(item('a', 'c1', true)));
    store.setSoldOut('a', true);
    expect(setItemSoldOut).toHaveBeenCalledWith('a', true);
    expect(store.groups()[0].items[0].is_sold_out).toBe(true);
    expect(store.announcement()).toBe('Name a: marked as sold out');
    expect(store.updatingIds().size).toBe(0);
  });

  it('keeps the previous state and distinguishes 401/403 from other errors', () => {
    const store = setup();
    setItemSoldOut.mockReturnValue(throwError(() => ({ status: 403 })));
    store.setSoldOut('a', true);
    expect(store.groups()[0].items[0].is_sold_out).toBe(false);
    expect(store.updateError()).toContain('read-only');
    setItemSoldOut.mockReturnValue(throwError(() => ({ status: 500 })));
    store.setSoldOut('a', true);
    expect(store.updateError()).toContain('Could not update');
    expect(store.updateError()).not.toContain('read-only');
    expect(store.groups()[0].items[0].is_sold_out).toBe(false);
  });

  it('ignores a second toggle while the request is in flight', () => {
    const store = setup();
    const pending = new Subject<MenuItem>();
    setItemSoldOut.mockReturnValue(pending);
    store.setSoldOut('a', true);
    store.setSoldOut('a', true);
    expect(setItemSoldOut).toHaveBeenCalledTimes(1);
    expect(store.updatingIds().has('a')).toBe(true);
  });

  it('ignores a stale response after the store changed', () => {
    const store = setup();
    const pending = new Subject<MenuItem>();
    setItemSoldOut.mockReturnValue(pending);
    store.setSoldOut('a', true);
    store.load('other');
    pending.next(item('a', 'c1', true));
    expect(store.groups()[0].items[0].is_sold_out).toBe(false);
    expect(store.announcement()).toBe('');
  });
});
