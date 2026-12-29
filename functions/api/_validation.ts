/**
 * Server-side validation of `POST /api/orders`. Pure module (no I/O): the `_` prefix keeps
 * Pages Functions from routing it. Payload is `unknown` and narrowed with type guards.
 */

export interface ValidationError {
  field: string;
  message: string;
}

interface StoreRow {
  id: string;
  is_open: boolean;
  supported_modes: string[];
}
interface MenuRow {
  id: string;
  store_id: string;
  base_price: number;
  is_sold_out: boolean;
  mode_availability: Record<string, boolean>;
}
interface GroupRow {
  id: string;
  menu_item_id: string;
  required: boolean;
  min_select: number;
  max_select: number;
}
interface OptionRow {
  id: string;
  group_id: string;
  price_delta: number;
  is_available: boolean;
}
interface PromotionRow {
  store_id: string;
  code: string;
  type: string;
  value: number;
  is_active: boolean;
}

export interface ValidationDb {
  stores: readonly StoreRow[];
  menus: readonly MenuRow[];
  groups: readonly GroupRow[];
  options: readonly OptionRow[];
  promotions: readonly PromotionRow[];
}

export interface ComputedItem {
  unit_base_price: number;
  total_price: number;
  option_deltas: number[];
}

export interface ComputedTotals {
  subtotal: number;
  discount: number;
  total: number;
  items: ComputedItem[];
}

export interface ValidationResult {
  errors: ValidationError[];
  /** Only set when `errors` is empty. */
  totals?: ComputedTotals;
}

const MODES = ['dine_in', 'take_away', 'delivery'];
const PAYMENT_MODES = ['card', 'cash', 'paypal', 'applePay'];
// Same rule as `src/app/shared/validators/phone.validator.ts` (E.164 after normalisation).
const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toCents = (amount: number): number => Math.round(amount * 100);

export const validateOrderPayload = (payload: unknown, db: ValidationDb): ValidationResult => {
  const errors: ValidationError[] = [];
  const fail = (field: string, message: string) => errors.push({ field, message });

  if (!isRecord(payload)) {
    return { errors: [{ field: 'body', message: 'Must be a JSON object' }] };
  }

  // store
  let store: StoreRow | undefined;
  if (typeof payload['store_id'] !== 'string' || payload['store_id'] === '') {
    fail('store_id', 'Must be a non-empty string');
  } else {
    store = db.stores.find((s) => s.id === payload['store_id']);
    if (!store) {
      fail('store_id', 'Unknown store');
    } else if (!store.is_open) {
      fail('store_id', 'Store is closed');
    }
  }

  // mode
  const mode = payload['mode'];
  if (typeof mode !== 'string' || !MODES.includes(mode)) {
    fail('mode', `Must be one of: ${MODES.join(', ')}`);
  } else if (store && !store.supported_modes.includes(mode)) {
    fail('mode', 'Mode not supported by this store');
  }

  // payment
  const paymentMode = payload['payment_mode'];
  if (typeof paymentMode !== 'string' || !PAYMENT_MODES.includes(paymentMode)) {
    fail('payment_mode', `Must be one of: ${PAYMENT_MODES.join(', ')}`);
  }

  // customer
  const customer = payload['customer'];
  if (customer !== undefined) {
    if (!isRecord(customer)) {
      fail('customer', 'Must be an object');
    } else {
      if (customer['name'] !== undefined && typeof customer['name'] !== 'string') {
        fail('customer.name', 'Must be a string');
      }
      const phone = customer['phone'];
      if (phone !== undefined) {
        if (typeof phone !== 'string') {
          fail('customer.phone', 'Must be a string');
        } else if (phone !== '' && !E164_PATTERN.test(phone.replace(/[\s.-]/g, ''))) {
          fail('customer.phone', 'Invalid phone number');
        }
      }
    }
  }

  // items
  const computedItems: ComputedItem[] = [];
  let subtotalCents = 0;
  const items = payload['items'];
  if (!Array.isArray(items) || items.length === 0) {
    fail('items', 'Must be a non-empty array');
  } else {
    items.forEach((item: unknown, index) => {
      const path = `items[${index}]`;
      if (!isRecord(item)) {
        fail(path, 'Must be an object');
        return;
      }
      const before = errors.length;
      const quantity = item['quantity'];
      if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
        fail(`${path}.quantity`, 'Must be an integer greater than or equal to 1');
      }

      const menuId = item['menu_item_id'];
      const menu = typeof menuId === 'string' ? db.menus.find((m) => m.id === menuId) : undefined;
      if (!menu || (store && menu.store_id !== store.id)) {
        fail(`${path}.menu_item_id`, 'Unknown menu item');
        return;
      }
      if (menu.is_sold_out) {
        fail(`${path}.menu_item_id`, 'Menu item is sold out');
      }
      if (MODES.includes(mode as string) && menu.mode_availability[mode as string] !== true) {
        fail(`${path}.menu_item_id`, 'Menu item is not available for this mode');
      }

      const selected = item['selected_options'] ?? [];
      const deltas: number[] = [];
      const countByGroup = new Map<string, number>();
      if (!Array.isArray(selected)) {
        fail(`${path}.selected_options`, 'Must be an array');
      } else {
        selected.forEach((sel: unknown, optIndex) => {
          const optPath = `${path}.selected_options[${optIndex}]`;
          if (!isRecord(sel)) {
            fail(optPath, 'Must be an object');
            return;
          }
          const option =
            typeof sel['option_id'] === 'string'
              ? db.options.find((o) => o.id === sel['option_id'])
              : undefined;
          if (!option) {
            fail(`${optPath}.option_id`, 'Unknown option');
            return;
          }
          if (sel['group_id'] !== option.group_id) {
            fail(`${optPath}.group_id`, 'Option does not belong to this group');
            return;
          }
          const group = db.groups.find((g) => g.id === option.group_id);
          if (!group || group.menu_item_id !== menu.id) {
            fail(`${optPath}.group_id`, 'Group does not belong to this menu item');
            return;
          }
          if (!option.is_available) {
            fail(`${optPath}.option_id`, 'Option is not available');
            return;
          }
          countByGroup.set(group.id, (countByGroup.get(group.id) ?? 0) + 1);
          deltas.push(option.price_delta);
        });

        for (const group of db.groups.filter((g) => g.menu_item_id === menu.id)) {
          const count = countByGroup.get(group.id) ?? 0;
          // Same rule as the client (`minSelect`): optional groups have no minimum, and the
          // minimum is capped by max_select and by the available options.
          const available = db.options.filter((o) => o.group_id === group.id && o.is_available);
          const min = group.required
            ? Math.min(Math.max(group.min_select, 1), group.max_select, available.length)
            : 0;
          if (count < min) {
            fail(
              `${path}.selected_options`,
              `Select at least ${min} option(s) in group ${group.id}`,
            );
          } else if (count > group.max_select) {
            fail(
              `${path}.selected_options`,
              `Select at most ${group.max_select} option(s) in group ${group.id}`,
            );
          }
        }
      }

      if (errors.length === before) {
        const unitCents = toCents(menu.base_price) + deltas.reduce((s, d) => s + toCents(d), 0);
        const lineCents = unitCents * (quantity as number);
        subtotalCents += lineCents;
        computedItems.push({
          unit_base_price: menu.base_price,
          total_price: lineCents / 100,
          option_deltas: deltas,
        });
      }
    });
  }

  // coupon
  let promotion: PromotionRow | undefined;
  const coupon = payload['coupon_code'];
  if (coupon !== undefined) {
    if (typeof coupon !== 'string') {
      fail('coupon_code', 'Must be a string');
    } else {
      promotion = db.promotions.find(
        (p) => p.code === coupon && p.is_active && (!store || p.store_id === store.id),
      );
      if (!promotion) {
        fail('coupon_code', 'Invalid or inactive coupon code');
      }
    }
  }

  if (errors.length > 0) {
    return { errors };
  }

  // Mirrors `CartStore.discount`: capped at the subtotal, rounded to cents.
  let discountCents = 0;
  if (promotion) {
    const raw =
      promotion.type === 'percentage'
        ? (subtotalCents * promotion.value) / 100
        : toCents(promotion.value);
    discountCents = Math.round(Math.min(Math.max(raw, 0), subtotalCents));
  }
  return {
    errors,
    totals: {
      subtotal: subtotalCents / 100,
      discount: discountCents / 100,
      total: (subtotalCents - discountCents) / 100,
      items: computedItems,
    },
  };
};
