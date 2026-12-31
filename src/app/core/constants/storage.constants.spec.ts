import {
  CART_STORAGE_PREFIX,
  FAVORITES_STORAGE_KEY,
  LANGUAGE_STORAGE_KEY,
  ORDER_HISTORY_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from './storage.constants';

describe('storage constants', () => {
  it('keeps the persisted key values unchanged', () => {
    expect(CART_STORAGE_PREFIX).toBe('cashier-cart');
    expect(FAVORITES_STORAGE_KEY).toBe('cashier-favorites');
    expect(ORDER_HISTORY_STORAGE_KEY).toBe('cashier-order-history');
    expect(THEME_STORAGE_KEY).toBe('app-theme');
    expect(LANGUAGE_STORAGE_KEY).toBe('app-language');
  });

  it('uses unique keys', () => {
    const keys = [
      CART_STORAGE_PREFIX,
      FAVORITES_STORAGE_KEY,
      ORDER_HISTORY_STORAGE_KEY,
      THEME_STORAGE_KEY,
      LANGUAGE_STORAGE_KEY,
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
});
