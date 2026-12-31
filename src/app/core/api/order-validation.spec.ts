import db from '../../../../mock-api/db.json';
import { handleRequest } from '../../../../functions/api/_handler';
import { validateOrderPayload, type ValidationDb } from '../../../../functions/api/_validation';

const validationDb = db as unknown as ValidationDb;

const sel = (group_id: string, option_id: string) => ({ group_id, option_id });
const milkTea = (overrides: Record<string, unknown> = {}) => ({
  menu_item_id: 'item-classic-milk-tea',
  quantity: 1,
  selected_options: [
    sel('mg-size', 'opt-size-l'),
    sel('mg-sugar', 'opt-sugar-50'),
    sel('mg-ice', 'opt-ice-regular'),
  ],
  ...overrides,
});
const payload = (overrides: Record<string, unknown> = {}) => ({
  store_id: 'demo',
  mode: 'dine_in',
  payment_mode: 'card',
  items: [milkTea()],
  ...overrides,
});
const fields = (p: unknown) => validateOrderPayload(p, validationDb).errors.map((e) => e.field);

const post = async (body: string) => {
  const before = (await (
    await handleRequest(new Request('https://x.test/api/orders'))
  ).json()) as unknown[];
  const response = await handleRequest(
    new Request('https://x.test/api/orders', { method: 'POST', body }),
  );
  const after = (await (
    await handleRequest(new Request('https://x.test/api/orders'))
  ).json()) as unknown[];
  return { response, created: after.length - before.length };
};

describe('validateOrderPayload', () => {
  it('accepts a valid payload and recomputes totals', () => {
    const { errors, totals } = validateOrderPayload(
      payload({ subtotal: 1, total: 1 }),
      validationDb,
    );
    expect(errors).toEqual([]);
    expect(totals).toMatchObject({ subtotal: 65, discount: 0, total: 65 });
  });

  it('rejects a non-object payload', () => {
    expect(fields(null)).toEqual(['body']);
    expect(fields([])).toEqual(['body']);
  });

  it('rejects unknown and closed stores, unsupported modes and payment modes', () => {
    expect(fields(payload({ store_id: 'nope' }))).toContain('store_id');
    const closed = {
      ...validationDb,
      stores: validationDb.stores.map((s) => ({ ...s, is_open: false })),
    };
    expect(validateOrderPayload(payload(), closed).errors.map((e) => e.field)).toContain(
      'store_id',
    );
    expect(fields(payload({ mode: 'drive' }))).toEqual(['mode']);
    const noDelivery = {
      ...validationDb,
      stores: validationDb.stores.map((s) => ({ ...s, supported_modes: ['dine_in'] })),
    };
    expect(
      validateOrderPayload(payload({ mode: 'delivery' }), noDelivery).errors.map((e) => e.field),
    ).toEqual(['mode']);
    expect(fields(payload({ payment_mode: 'bitcoin' }))).toEqual(['payment_mode']);
  });

  it('validates the customer phone like the client', () => {
    expect(fields(payload({ customer: { name: 'A', phone: '+33 6 06 78 70 45' } }))).toEqual([]);
    expect(fields(payload({ customer: { phone: '0606787045' } }))).toEqual(['customer.phone']);
    expect(fields(payload({ customer: { name: 3 } }))).toEqual(['customer.name']);
  });

  it('rejects empty items and bad quantities', () => {
    expect(fields(payload({ items: [] }))).toEqual(['items']);
    expect(fields(payload({ items: [milkTea({ quantity: 0 })] }))).toEqual(['items[0].quantity']);
    expect(fields(payload({ items: [milkTea({ quantity: 1.5 })] }))).toEqual(['items[0].quantity']);
  });

  it('rejects unknown, sold out and unavailable items', () => {
    expect(fields(payload({ items: [milkTea({ menu_item_id: 'nope' })] }))).toEqual([
      'items[0].menu_item_id',
    ]);
    expect(
      fields(payload({ items: [{ menu_item_id: 'item-fried-chicken', quantity: 1 }] })),
    ).toContain('items[0].menu_item_id');
    const unavailable = {
      ...validationDb,
      menus: validationDb.menus.map((m) => ({ ...m, mode_availability: { dine_in: false } })),
    };
    expect(validateOrderPayload(payload(), unavailable).errors.map((e) => e.field)).toEqual([
      'items[0].menu_item_id',
    ]);
  });

  it('rejects unknown, foreign-group and unavailable options', () => {
    const bad = (selected_options: unknown[]) =>
      fields(payload({ items: [milkTea({ selected_options })] }));
    const base = [sel('mg-sugar', 'opt-sugar-50'), sel('mg-ice', 'opt-ice-regular')];
    expect(bad([...base, sel('mg-size', 'nope')])).toContain(
      'items[0].selected_options[2].option_id',
    );
    expect(bad([...base, sel('mg-ice', 'opt-size-l')])).toContain(
      'items[0].selected_options[2].group_id',
    );
    const unavailable = {
      ...validationDb,
      options: validationDb.options.map((o) =>
        o.id === 'opt-size-l' ? { ...o, is_available: false } : o,
      ),
    };
    expect(validateOrderPayload(payload(), unavailable).errors.map((e) => e.field)).toContain(
      'items[0].selected_options[0].option_id',
    );
  });

  it('enforces min/max select and required groups', () => {
    expect(fields(payload({ items: [milkTea({ selected_options: [] })] }))).toHaveLength(3);
    const two = [sel('mg-size', 'opt-size-l'), sel('mg-size', 'opt-size-m')];
    const rest = [sel('mg-sugar', 'opt-sugar-50'), sel('mg-ice', 'opt-ice-regular')];
    expect(fields(payload({ items: [milkTea({ selected_options: [...two, ...rest] })] }))).toEqual([
      'items[0].selected_options',
    ]);
  });

  it('accumulates every error', () => {
    const errors = validateOrderPayload(
      payload({ store_id: 'nope', payment_mode: 'x', items: [] }),
      validationDb,
    ).errors;
    expect(errors.map((e) => e.field)).toEqual(['store_id', 'payment_mode', 'items']);
  });

  it('checks the coupon and applies its discount to the server total', () => {
    expect(fields(payload({ coupon_code: 'NOPE' }))).toEqual(['coupon_code']);
    expect(fields(payload({ coupon_code: 'ZEN5' }))).toEqual(['coupon_code']);
    const inactive = {
      ...validationDb,
      promotions: validationDb.promotions.map((p) => ({ ...p, is_active: false })),
    };
    expect(
      validateOrderPayload(payload({ coupon_code: 'WELCOME10' }), inactive).errors.map(
        (e) => e.field,
      ),
    ).toEqual(['coupon_code']);
    const { errors, totals } = validateOrderPayload(
      payload({ coupon_code: 'WELCOME10' }),
      validationDb,
    );
    expect(errors).toEqual([]);
    expect(totals).toMatchObject({ subtotal: 65, discount: 10, total: 55 });
  });
});

describe('POST /api/orders validation', () => {
  it.each(['', 'not json', '[]', '"text"', 'null'])('returns 400 for body %j', async (body) => {
    const { response, created } = await post(body);
    expect(response.status).toBe(400);
    expect(created).toBe(0);
  });

  it('returns 422 with the error list and creates nothing', async () => {
    const { response, created } = await post(JSON.stringify(payload({ items: [], mode: 'x' })));
    expect(response.status).toBe(422);
    const body = (await response.json()) as { message: string; errors: { field: string }[] };
    expect(body.message).toBe('Validation failed');
    expect(body.errors.map((e) => e.field)).toEqual(['mode', 'items']);
    expect(created).toBe(0);
  });

  it('returns 201 and ignores client amounts', async () => {
    const { response, created } = await post(
      JSON.stringify(payload({ subtotal: 1, total: 1, discount: 99, coupon_code: 'WELCOME10' })),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ subtotal: 65, discount: 10, total: 55 });
    expect(created).toBe(1);
  });

  describe('server-owned fields', () => {
    const create = async (overrides: Record<string, unknown>) => {
      const { response } = await post(JSON.stringify(payload(overrides)));
      expect(response.status).toBe(201);
      return (await response.json()) as Record<string, unknown>;
    };

    it('forces the pending status', async () => {
      expect((await create({ status: 'completed' }))['status']).toBe('pending');
    });

    it('ignores id, order_number and created_at sent by the client', async () => {
      const order = await create({
        id: 'order-1001',
        order_number: 'Z999',
        created_at: '2000-01-01T00:00:00.000Z',
      });
      expect(order['id']).toMatch(/^order-[0-9a-f-]{36}$/);
      expect(order['order_number']).toMatch(/^A\d{3}$/);
      expect(order['created_at']).not.toBe('2000-01-01T00:00:00.000Z');
    });

    it('drops unknown fields, in the response and in storage', async () => {
      const order = await create({
        is_admin: true,
        foo: 'bar',
        customer: { name: 'Jane', role: 'admin' },
      });
      expect(order).not.toHaveProperty('is_admin');
      expect(order).not.toHaveProperty('foo');
      expect(order['customer']).toEqual({ name: 'Jane' });
      const stored = (await (
        await handleRequest(new Request(`https://x.test/api/orders/${String(order['id'])}`))
      ).json()) as Record<string, unknown>;
      expect(stored).toEqual(order);
    });

    it('recomputes fees and totals', async () => {
      const order = await create({ fees: 3.5, subtotal: 1, discount: 50, total: 1 });
      expect(order).toMatchObject({ fees: 0, subtotal: 65, discount: 0, total: 65 });
    });

    it('increments the server order number', async () => {
      const first = await create({});
      const second = await create({});
      const n = (o: Record<string, unknown>) => Number(String(o['order_number']).slice(1));
      expect(n(second)).toBe(n(first) + 1);
    });
  });

  describe('sold-out menu item toggled by the admin', () => {
    const toggle = (is_sold_out: boolean) =>
      handleRequest(
        new Request('https://x.test/api/menus/item-classic-milk-tea', {
          method: 'PATCH',
          body: JSON.stringify({ is_sold_out }),
        }),
      );
    afterEach(() => toggle(false));

    it('refuses an order (422) containing an item marked sold out after the cart was filled', async () => {
      await toggle(true);
      const response = await handleRequest(
        new Request('https://x.test/api/orders', {
          method: 'POST',
          body: JSON.stringify(payload()),
        }),
      );
      expect(response.status).toBe(422);
      expect(JSON.stringify(await response.json())).toContain('Menu item is sold out');
    });

    it('accepts the order again once the item is back on sale', async () => {
      await toggle(true);
      await toggle(false);
      const response = await handleRequest(
        new Request('https://x.test/api/orders', {
          method: 'POST',
          body: JSON.stringify(payload()),
        }),
      );
      expect(response.status).toBe(201);
    });
  });
});
