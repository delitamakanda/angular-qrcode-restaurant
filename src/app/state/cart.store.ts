import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { MAX_QUANTITY } from '@app/core/constants/quantity.constants';
import { CART_STORAGE_PREFIX } from '@app/core/constants/storage.constants';
import { DEFAULT_STORE_ID } from '@app/core/constants/store.constants';
import { CartItem } from '@app/core/models/cart.model';
import { Promotion } from '@app/core/models/promotion.model';
import { cartLineKey } from '@app/core/utils/cart-line.util';
import { ShopStore } from './shop.store';

/** Legacy single-cart key, migrated to the `demo` restaurant on first load. */
const cartStorageKey = (storeId: string): string => `${CART_STORAGE_PREFIX}:${storeId}`;

@Injectable({
  providedIn: 'root',
})
export class CartStore {
  private readonly shopStore = inject(ShopStore);
  private activeStoreId: string | null = null;

  readonly items = signal<CartItem[]>([]);
  readonly appliedPromotion = signal<Promotion | null>(null);
  readonly fees = signal<number>(0);

  readonly count = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));

  readonly subtotal = computed(() => this.items().reduce((sum, item) => sum + item.total_price, 0));

  /** Discount of the applied promotion: follows the subtotal, capped at it, rounded to cents. */
  readonly discount = computed(() => {
    const promotion = this.appliedPromotion();
    if (!promotion) {
      return 0;
    }
    const subtotal = this.subtotal();
    const raw =
      promotion.type === 'percentage' ? (subtotal * promotion.value) / 100 : promotion.value;
    return Math.round(Math.min(Math.max(raw, 0), subtotal) * 100) / 100;
  });

  readonly total = computed(() => this.subtotal() + this.fees() - this.discount());

  constructor() {
    effect(() => {
      const storeId = this.shopStore.store()?.id ?? null;
      untracked(() => {
        this.switchStore(storeId);
      });
    });

    effect(() => {
      this.persistCart(this.items());
    });
  }

  addToCart(item: CartItem): void {
    const key = cartLineKey(item);
    const existing = this.items().find((line) => cartLineKey(line) === key);
    if (!existing) {
      this.items.update((items) => [...items, item]);
      return;
    }
    this.setQuantity(existing.id, Math.min(MAX_QUANTITY, existing.quantity + item.quantity));
  }

  removeFromCart(itemId: string): void {
    this.items.update((items) => items.filter((item) => item.id !== itemId));
  }

  /**
   * `quantity <= 0` removes the line, a value above `MAX_QUANTITY` is capped and a
   * non-integer value is ignored. The line total is recomputed from the unit price
   * (base price + option deltas), never derived from the previous total.
   */
  updateQuantity(itemId: string, quantity: number): void {
    if (!Number.isInteger(quantity)) {
      return;
    }
    if (quantity <= 0) {
      this.removeFromCart(itemId);
      return;
    }
    this.setQuantity(itemId, Math.min(quantity, MAX_QUANTITY));
  }

  /** Sets a line quantity and reprices it from its rounded unit price (no rounding drift). */
  private setQuantity(itemId: string, quantity: number): void {
    this.items.update((items) =>
      items.map((item) => {
        if (item.id !== itemId) {
          return item;
        }
        const unitCents = Math.max(
          0,
          Math.round(
            (item.unit_base_price +
              (item.selected_options ?? []).reduce((sum, option) => sum + option.price_delta, 0) +
              Number.EPSILON) *
              100,
          ),
        );
        return {
          ...item,
          quantity,
          total_price: (unitCents * quantity) / 100,
        };
      }),
    );
  }

  applyPromotion(promotion: Promotion | null): void {
    this.appliedPromotion.set(promotion);
  }

  clearCart(): void {
    this.items.set([]);
    this.appliedPromotion.set(null);
    this.fees.set(0);
  }

  /** Each restaurant owns its cart: swap the in-memory items when the store changes. */
  private switchStore(storeId: string | null): void {
    if (storeId === this.activeStoreId) {
      return;
    }
    this.activeStoreId = storeId;
    this.appliedPromotion.set(null);
    this.fees.set(0);
    this.items.set(storeId ? this.restoreCart(storeId) : []);
  }

  private restoreCart(storeId: string): CartItem[] {
    try {
      let stored = localStorage.getItem(cartStorageKey(storeId));
      if (stored === null && storeId === DEFAULT_STORE_ID) {
        stored = localStorage.getItem(CART_STORAGE_PREFIX);
        localStorage.removeItem(CART_STORAGE_PREFIX);
      }
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed.filter(isCartItem) : [];
    } catch {
      return [];
    }
  }

  private persistCart(items: CartItem[]): void {
    const storeId = this.activeStoreId;
    if (!storeId) {
      return;
    }
    try {
      localStorage.setItem(cartStorageKey(storeId), JSON.stringify(items));
    } catch {
      // Storage unavailable or quota exceeded: the cart simply stays in memory.
    }
  }
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item['id'] === 'string' &&
    typeof item['menu_item_id'] === 'string' &&
    typeof item['name'] === 'string' &&
    Number.isInteger(item['quantity']) &&
    (item['quantity'] as number) > 0 &&
    Number.isFinite(item['unit_base_price']) &&
    Number.isFinite(item['total_price'])
  );
}
