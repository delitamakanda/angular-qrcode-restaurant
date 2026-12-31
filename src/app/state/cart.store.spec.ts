import { TestBed } from '@angular/core/testing';
import { MAX_QUANTITY } from '@app/core/constants/quantity.constants';
import { CartItem } from '@app/core/models/cart.model';
import { Promotion } from '@app/core/models/promotion.model';
import { Store } from '@app/core/models/store.model';
import { CartStore } from './cart.store';
import { ShopStore } from './shop.store';

const LEGACY_KEY = 'cashier-cart';
const KEY = 'cashier-cart:demo';

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 'c1',
  menu_item_id: 'm1',
  name: 'Burger',
  quantity: 2,
  unit_base_price: 5,
  total_price: 10,
  ...overrides,
});

const makeStore = (id: string): Store => ({
  id,
  name: id,
  currency: 'EUR',
  is_open: true,
  supported_modes: ['dine_in'],
});

const promo = (overrides: Partial<Promotion> = {}): Promotion => ({
  id: 'p1',
  store_id: 'demo',
  code: 'WELCOME10',
  type: 'fixed',
  value: 3,
  is_active: true,
  ...overrides,
});

const stored = (key = KEY): CartItem[] =>
  JSON.parse(localStorage.getItem(key) ?? 'null') as CartItem[];

/** Injects the cart with a loaded store, like the app does after `storeLoadedGuard`. */
function createCart(storeId: string | null = 'demo') {
  const shop = TestBed.inject(ShopStore);
  const cart = TestBed.inject(CartStore);
  const switchTo = (id: string) => {
    shop.store.set(makeStore(id));
    TestBed.tick();
  };
  if (storeId) {
    switchTo(storeId);
  }
  return { cart, shop, switchTo };
}

describe('CartStore persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes the cart to localStorage after addToCart', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    TestBed.tick();

    expect(stored()).toEqual([makeItem()]);
  });

  it('restores a valid stored cart', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([makeItem(), makeItem({ id: 'c2', quantity: 1, total_price: 5 })]),
    );

    const { cart } = createCart();

    expect(cart.items().length).toBe(2);
    expect(cart.count()).toBe(3);
    expect(cart.subtotal()).toBe(15);
  });

  it('starts empty without stored data', () => {
    expect(createCart().cart.items()).toEqual([]);
  });

  it.each(['not json', '42', '{}', 'null'])('falls back to an empty cart for %s', (value) => {
    localStorage.setItem(KEY, value);

    expect(createCart().cart.items()).toEqual([]);
  });

  it('ignores malformed lines and keeps valid ones', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([
        makeItem(),
        null,
        'x',
        { ...makeItem(), id: 5 },
        makeItem({ quantity: 0 }),
        makeItem({ quantity: 1.5 }),
        { ...makeItem(), total_price: '10' },
        { ...makeItem(), unit_base_price: null },
        { id: 'c9' },
      ]),
    );

    expect(createCart().cart.items()).toEqual([makeItem()]);
  });

  it('persists quantity updates and removals', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.addToCart(makeItem({ id: 'c2' }));
    cart.updateQuantity('c1', 4);
    TestBed.tick();
    expect(stored()[0]).toMatchObject({ id: 'c1', quantity: 4, total_price: 20 });

    cart.removeFromCart('c2');
    TestBed.tick();
    expect(stored().map((i) => i.id)).toEqual(['c1']);
  });

  it('updateQuantity keeps total_price = unit price x quantity without rounding drift', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem({ quantity: 1, unit_base_price: 3.33, total_price: 3.33 }));

    for (let q = 2; q <= 20; q++) {
      cart.updateQuantity('c1', q);
    }
    for (let q = 19; q >= 3; q--) {
      cart.updateQuantity('c1', q);
    }

    expect(cart.items()[0].quantity).toBe(3);
    expect(cart.items()[0].total_price).toBe(9.99);
  });

  it('updateQuantity recomputes the total from base price and option deltas', () => {
    const { cart } = createCart();
    cart.addToCart(
      makeItem({
        quantity: 1,
        unit_base_price: 3.33,
        total_price: 4.33,
        selected_options: [
          { group_id: 'g', option_id: 'o1', label: 'A', price_delta: 1 },
          { group_id: 'g', option_id: 'o2', label: 'B', price_delta: 0.1 },
        ],
      }),
    );

    cart.updateQuantity('c1', 3);

    // unit = 4.43
    expect(cart.items()[0]).toMatchObject({ quantity: 3, total_price: 13.29 });
  });

  it('keeps negative-priced combinations free after quantity changes and line merges', () => {
    const { cart } = createCart();
    const item = makeItem({
      quantity: 1,
      unit_base_price: 1,
      total_price: 0,
      selected_options: [{ group_id: 'g', option_id: 'o', label: 'A', price_delta: -5 }],
    });
    cart.addToCart(item);
    cart.updateQuantity('c1', 2);
    expect(cart.items()[0].total_price).toBe(0);

    cart.addToCart({ ...item, id: 'c2' });
    expect(cart.items()[0]).toMatchObject({ quantity: 3, total_price: 0 });
  });

  it('updateQuantity caps at MAX_QUANTITY, removes at <= 0 and ignores non-integers', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());

    cart.updateQuantity('c1', MAX_QUANTITY + 50);
    expect(cart.items()[0]).toMatchObject({
      quantity: MAX_QUANTITY,
      total_price: 5 * MAX_QUANTITY,
    });

    cart.updateQuantity('c1', 2.5);
    cart.updateQuantity('c1', Number.NaN);
    expect(cart.items()[0].quantity).toBe(MAX_QUANTITY);

    cart.updateQuantity('c1', 0);
    expect(cart.items()).toEqual([]);
  });

  it('count, subtotal, discount and total follow quantity changes, with and without promotion', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem({ quantity: 1, total_price: 5 }));
    cart.addToCart(
      makeItem({ id: 'c2', menu_item_id: 'm2', quantity: 1, unit_base_price: 2, total_price: 2 }),
    );

    cart.updateQuantity('c1', 3);
    cart.updateQuantity('c2', 2);
    expect(cart.count()).toBe(5);
    expect(cart.subtotal()).toBe(19);
    expect(cart.discount()).toBe(0);
    expect(cart.total()).toBe(19);

    cart.applyPromotion(promo({ type: 'percentage', value: 10 }));
    expect(cart.discount()).toBe(1.9);
    expect(cart.total()).toBe(17.1);

    cart.updateQuantity('c1', 4);
    expect(cart.subtotal()).toBe(24);
    expect(cart.discount()).toBe(2.4);
    expect(cart.total()).toBe(21.6);
  });

  it('updateQuantity ignores an unknown id', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    const before = cart.items();

    cart.updateQuantity('nope', 5);

    expect(cart.items()).toEqual(before);
  });

  it('starts with zero count, subtotal and total', () => {
    const { cart } = createCart();

    expect(cart.count()).toBe(0);
    expect(cart.subtotal()).toBe(0);
    expect(cart.total()).toBe(0);
  });

  it('total is subtotal plus fees minus discount', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.fees.set(2.5);
    expect(cart.total()).toBe(12.5);

    cart.applyPromotion(promo({ value: 3 }));
    expect(cart.total()).toBe(9.5);
  });

  it('removeFromCart ignores an unknown id', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());

    cart.removeFromCart('nope');

    expect(cart.items()).toEqual([makeItem()]);
  });

  it('clearCart empties the cart and the stored value', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.applyPromotion(promo());
    cart.fees.set(2);
    TestBed.tick();

    cart.clearCart();
    TestBed.tick();

    expect(cart.items()).toEqual([]);
    expect(cart.discount()).toBe(0);
    expect(cart.fees()).toBe(0);
    expect(stored()).toEqual([]);

    TestBed.resetTestingModule();
    expect(createCart().cart.items()).toEqual([]);
  });

  it('does not throw when localStorage reads fail', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(createCart().cart.items()).toEqual([]);
  });

  it('does not throw when localStorage writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const { cart } = createCart();
    cart.addToCart(makeItem());

    expect(() => {
      TestBed.tick();
    }).not.toThrow();
    expect(cart.items().length).toBe(1);
  });
});

describe('CartStore per restaurant', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('gives each restaurant its own cart and restores it when coming back', () => {
    const { cart, switchTo } = createCart('demo');
    cart.addToCart(makeItem());
    TestBed.tick();

    switchTo('sushi-zen');
    expect(cart.items()).toEqual([]);

    cart.addToCart(makeItem({ id: 'z1' }));
    TestBed.tick();
    expect(stored('cashier-cart:sushi-zen').map((i) => i.id)).toEqual(['z1']);
    expect(stored().map((i) => i.id)).toEqual(['c1']);

    switchTo('demo');
    expect(cart.items().map((i) => i.id)).toEqual(['c1']);
  });

  it('resets discount and fees when switching restaurant', () => {
    const { cart, switchTo } = createCart('demo');
    cart.addToCart(makeItem());
    cart.applyPromotion(promo());
    cart.fees.set(2);

    switchTo('sushi-zen');

    expect(cart.discount()).toBe(0);
    expect(cart.fees()).toBe(0);
  });

  it('derives a fixed discount from the applied promotion', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.applyPromotion(promo({ value: 3 }));

    expect(cart.discount()).toBe(3);
    expect(cart.total()).toBe(7);
  });

  it('computes a percentage discount on the subtotal and follows cart changes', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.applyPromotion(promo({ type: 'percentage', value: 15 }));
    expect(cart.discount()).toBe(1.5);

    cart.updateQuantity('c1', 4);
    expect(cart.discount()).toBe(3);
  });

  it('caps the discount at the subtotal and rounds to cents', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem({ total_price: 2 }));
    cart.applyPromotion(promo({ value: 10 }));
    expect(cart.discount()).toBe(2);
    expect(cart.total()).toBe(0);

    cart.applyPromotion(promo({ type: 'percentage', value: 33.333 }));
    expect(cart.discount()).toBe(0.67);
  });

  it('removes the discount when the promotion is cleared', () => {
    const { cart } = createCart();
    cart.addToCart(makeItem());
    cart.applyPromotion(promo());
    cart.applyPromotion(null);

    expect(cart.discount()).toBe(0);
  });

  it('migrates the legacy cart to the demo restaurant', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify([makeItem()]));

    const { cart } = createCart('demo');
    TestBed.tick();

    expect(cart.items()).toEqual([makeItem()]);
    expect(stored()).toEqual([makeItem()]);
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull();
  });

  it('does not hand the legacy cart to another restaurant', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify([makeItem()]));

    expect(createCart('sushi-zen').cart.items()).toEqual([]);
    expect(localStorage.getItem(LEGACY_KEY)).not.toBeNull();
  });

  it('does not persist anything before a store is loaded', () => {
    const { cart } = createCart(null);
    cart.addToCart(makeItem());
    TestBed.tick();

    expect(localStorage.length).toBe(0);
  });
});

describe('CartStore merging identical lines', () => {
  const opt = (group_id: string, option_id: string) => ({
    group_id,
    option_id,
    label: option_id,
    price_delta: 0,
  });
  const line = (overrides: Partial<CartItem> = {}): CartItem =>
    makeItem({ id: 'n', quantity: 1, total_price: 5, ...overrides });

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('merges identical lines, keeping the original id and repricing', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'first' }));
    cart.addToCart(line({ id: 'second' }));

    expect(cart.items()).toEqual([line({ id: 'first', quantity: 2, total_price: 10 })]);
    expect(cart.count()).toBe(2);
    expect(cart.subtotal()).toBe(10);
  });

  it('removes only one of two lines with the same product and different options', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'a', selected_options: [opt('size', 'small')] }));
    cart.addToCart(line({ id: 'b', selected_options: [opt('size', 'large')] }));
    expect(cart.items()).toHaveLength(2);

    cart.removeFromCart('a');
    TestBed.tick();

    expect(cart.items().map((i) => i.id)).toEqual(['b']);
    expect(cart.count()).toBe(1);
    expect(stored().map((i) => i.id)).toEqual(['b']);
  });

  it('merges options selected in a different order', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'a', selected_options: [opt('g1', 'o1'), opt('g2', 'o2')] }));
    cart.addToCart(line({ id: 'b', selected_options: [opt('g2', 'o2'), opt('g1', 'o1')] }));

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].quantity).toBe(2);
  });

  it('keeps lines with another note or other options apart', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'a' }));
    cart.addToCart(line({ id: 'b', note: 'no ice' }));
    cart.addToCart(line({ id: 'c', selected_options: [opt('g1', 'o1')] }));

    expect(cart.items().map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('treats empty, undefined and blank notes as equivalent', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'a' }));
    cart.addToCart(line({ id: 'b', note: '' }));
    cart.addToCart(line({ id: 'c', note: '   ' }));

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].quantity).toBe(3);
  });

  it('caps the merged quantity at 20 without error or second line', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'a', quantity: 15, total_price: 75 }));
    cart.addToCart(line({ id: 'b', quantity: 10, total_price: 50 }));

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].quantity).toBe(20);
    expect(cart.items()[0].total_price).toBe(100);
  });

  it('does not drift on rounding (unit price 3.33)', () => {
    const { cart } = createCart();
    for (let i = 0; i < 3; i++) {
      cart.addToCart(line({ id: `x${String(i)}`, unit_base_price: 3.33, total_price: 3.33 }));
    }

    expect(cart.items()[0].quantity).toBe(3);
    expect(cart.items()[0].total_price).toBe(9.99);
  });

  it('persists the merged line with the original id', () => {
    const { cart } = createCart();
    cart.addToCart(line({ id: 'first' }));
    cart.addToCart(line({ id: 'second' }));
    TestBed.tick();

    expect(stored()).toEqual([line({ id: 'first', quantity: 2, total_price: 10 })]);
  });

  it('recomputes a percentage discount after a merge', () => {
    const { cart } = createCart();
    cart.applyPromotion(promo({ type: 'percentage', value: 10 }));
    cart.addToCart(line({ id: 'a' }));
    expect(cart.discount()).toBe(0.5);
    cart.addToCart(line({ id: 'b' }));

    expect(cart.subtotal()).toBe(10);
    expect(cart.discount()).toBe(1);
    expect(cart.total()).toBe(9);
  });
});
