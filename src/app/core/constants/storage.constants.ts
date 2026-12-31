/**
 * `localStorage` keys. Values are persisted on users' devices: never change them
 * without a migration.
 */

/** Prefix of the per-store cart key (`cashier-cart:{storeId}`); also the legacy single-cart key. */
export const CART_STORAGE_PREFIX = 'cashier-cart';
export const FAVORITES_STORAGE_KEY = 'cashier-favorites';
export const ORDER_HISTORY_STORAGE_KEY = 'cashier-order-history';
/** Duplicated in the inline anti-flash script of `src/index.html`, which cannot import it. */
export const THEME_STORAGE_KEY = 'app-theme';
export const LANGUAGE_STORAGE_KEY = 'app-language';
