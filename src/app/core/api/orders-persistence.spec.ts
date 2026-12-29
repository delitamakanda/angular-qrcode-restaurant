import db from '../../../../mock-api/db.json';
import { handleRequest } from '../../../../functions/api/_handler';
import {
  createD1OrderRepository,
  createMemoryOrderRepository,
  type D1Like,
  type OrderRepository,
  type Row,
} from '../../../../functions/api/_order-repository';

interface Order {
  id: string;
  order_number: string;
}

const validOrder = {
  store_id: 'demo',
  mode: 'dine_in',
  payment_mode: 'cash',
  items: [
    {
      menu_item_id: 'item-classic-milk-tea',
      quantity: 1,
      selected_options: [
        { group_id: 'mg-size', option_id: 'opt-size-m' },
        { group_id: 'mg-sugar', option_id: 'opt-sugar-50' },
        { group_id: 'mg-ice', option_id: 'opt-ice-regular' },
      ],
    },
  ],
};
const valid = (extra: Record<string, unknown> = {}) => JSON.stringify({ ...validOrder, ...extra });

const seed = db.orders as unknown as Row[];

const post = (body: string, env: OrderRepository | { ORDERS_DB: D1Like }) =>
  handleRequest(new Request('https://example.test/api/orders', { method: 'POST', body }), env);

const get = (path: string, env: OrderRepository | { ORDERS_DB: D1Like }) =>
  handleRequest(new Request(`https://example.test/api${path}`), env);

// Minimal in-memory D1 double handling the four statements used by the repository.
const createFakeD1 = (failUpdates = false): D1Like => {
  const stored: { id: string; data: string }[] = [];
  let counter = 0;
  return {
    prepare: (query) => {
      const statement = (values: unknown[]) => ({
        all: () => Promise.resolve({ results: stored.map((row) => ({ data: row.data })) } as never),
        first: () => {
          if (query.startsWith('UPDATE orders')) {
            // compare-and-set: SET data = ? WHERE id = ? AND data = ? RETURNING id
            if (failUpdates) return Promise.reject(new Error('db down'));
            const row = stored.find((entry) => entry.id === values[1] && entry.data === values[2]);
            if (row) row.data = values[0] as string;
            return Promise.resolve((row ? { id: row.id } : null) as never);
          }
          if (query.startsWith('UPDATE')) {
            return Promise.resolve({ value: ++counter } as never);
          }
          const row = stored.find((entry) => entry.id === values[0]);
          return Promise.resolve((row ? { data: row.data } : null) as never);
        },
        run: () => {
          stored.push({ id: values[0] as string, data: values[1] as string });
          return Promise.resolve();
        },
      });
      return { bind: (...values) => statement(values), all: statement([]).all };
    },
  };
};

describe('orders persistence', () => {
  it('finds an order again through a later handleRequest sharing the repository', async () => {
    const repository = createMemoryOrderRepository();
    const created = (await (await post(valid(), repository)).json()) as Order;
    const response = await get(`/orders/${created.id}`, repository);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(created);
  });

  it('lists seed and created orders, with filters and _sort', async () => {
    const repository = createMemoryOrderRepository(seed);
    const b = (await (await post(valid(), repository)).json()) as Order;
    const a = (await (await post(valid(), repository)).json()) as Order;
    const all = (await (await get('/orders', repository)).json()) as Order[];
    expect(all.map((order) => order.id)).toEqual([...seed.map((o) => o.id), b.id, a.id]);
    const filtered = (await (await get(`/orders?id=${a.id}`, repository)).json()) as Order[];
    expect(filtered.map((order) => order.id)).toEqual([a.id]);
    const sorted = (await (await get('/orders?_sort=id', repository)).json()) as Order[];
    expect(sorted.map((order) => order.id)).toEqual(
      all.map((order) => order.id).sort((a, b) => a.localeCompare(b)),
    );
  });

  it('gives distinct order numbers to parallel creations', async () => {
    const repository = createMemoryOrderRepository();
    const responses = await Promise.all(Array.from({ length: 5 }, () => post(valid(), repository)));
    const orders = await Promise.all(responses.map((r) => r.json() as Promise<Order>));
    expect(new Set(orders.map((order) => order.order_number)).size).toBe(5);
  });

  it.each(['not json', '[]', JSON.stringify({ items: Array(101).fill({}) })])(
    'rejects invalid payload %s with 400',
    async (body) => {
      expect((await post(body, createMemoryOrderRepository())).status).toBe(400);
    },
  );

  it('rejects a payload over 32 KB with 400', async () => {
    const body = JSON.stringify({ note: 'x'.repeat(33 * 1024) });
    expect((await post(body, createMemoryOrderRepository())).status).toBe(400);
  });

  describe('Cloudflare D1 repository', () => {
    it('persists through the ORDERS_DB binding, merged with the seed', async () => {
      const env = { ORDERS_DB: createFakeD1() };
      const first = (await (await post(valid(), env)).json()) as Order;
      const second = (await (await post(valid(), env)).json()) as Order;
      expect(first.order_number).not.toBe(second.order_number);

      expect(await (await get(`/orders/${first.id}`, env)).json()).toEqual(first);
      expect((await get('/orders/unknown', env)).status).toBe(404);
      const all = (await (await get('/orders', env)).json()) as Order[];
      expect(all.map((order) => order.id)).toEqual([...seed.map((o) => o.id), first.id, second.id]);
    });

    it('updates a created order and refuses seed orders with 409', async () => {
      const env = { ORDERS_DB: createFakeD1(), ORDER_STATUS_TOKEN: 't' };
      const created = (await (await post(valid(), env)).json()) as Order;
      const patch = (id: string, token = 't') =>
        handleRequest(
          new Request(`https://example.test/api/orders/${id}`, {
            method: 'PATCH',
            headers: { authorization: `Bearer ${token}` },
            body: JSON.stringify({ status: 'accepted' }),
          }),
          env,
        );
      expect((await patch(created.id)).status).toBe(200);
      expect(await (await get(`/orders/${created.id}`, env)).json()).toEqual({
        ...created,
        status: 'accepted',
      });
      expect((await patch(seed[0].id)).status).toBe(409);
      expect((await patch('unknown')).status).toBe(404);
      expect((await patch(created.id, 'bad')).status).toBe(401);
    });

    it('refuses an invalid transition and rolls nothing forward', async () => {
      const env = { ORDERS_DB: createFakeD1(), ORDER_STATUS_TOKEN: 't' };
      const created = (await (await post(valid(), env)).json()) as Order;
      const patch = (status: string) =>
        handleRequest(
          new Request(`https://example.test/api/orders/${created.id}`, {
            method: 'PATCH',
            headers: { authorization: 'Bearer t' },
            body: JSON.stringify({ status }),
          }),
          env,
        );
      expect((await patch('ready')).status).toBe(409);
      expect(
        ((await (await get(`/orders/${created.id}`, env)).json()) as { status: string }).status,
      ).toBe('pending');
    });

    it('reports a concurrent update as 409 (compare-and-set)', async () => {
      const repository = createD1OrderRepository(createFakeD1(), seed);
      const created = await repository.create((n) => ({ id: 'cas', status: 'pending', n }));
      expect(await repository.update(created.id, { status: 'accepted' }, 'pending')).toMatchObject({
        kind: 'updated',
      });
      expect(await repository.update(created.id, { status: 'accepted' }, 'pending')).toEqual({
        kind: 'conflict',
      });
      expect(
        await repository.update(created.id, { status: 'cancelled' }, 'accepted'),
      ).toMatchObject({ kind: 'updated' });
    });

    it('broadcasts nothing and fails when persistence fails', async () => {
      const fetchRoom = vi.fn<(request: Request) => Promise<Response>>();
      const d1 = createFakeD1();
      const created = (await (await post(valid(), { ORDERS_DB: d1 })).json()) as Order;
      const failing = createFakeD1(true);
      // Reuse the created row in a D1 whose UPDATE fails.
      const rows = await d1.prepare('SELECT data FROM orders').all<{ data: string }>();
      await failing.prepare('INSERT').bind(created.id, rows.results[0].data).run();
      const env = {
        ORDERS_DB: failing,
        ORDER_STATUS_TOKEN: 't',
        ORDER_ROOM: { idFromName: (n: string) => n, get: () => ({ fetch: fetchRoom }) },
      };
      await expect(
        handleRequest(
          new Request(`https://example.test/api/orders/${created.id}`, {
            method: 'PATCH',
            headers: { authorization: 'Bearer t' },
            body: JSON.stringify({ status: 'accepted' }),
          }),
          env,
        ),
      ).rejects.toThrow('db down');
      expect(fetchRoom).not.toHaveBeenCalled();
    });

    it('numbers orders after the seed, like the in-memory repository', async () => {
      const d1 = createFakeD1();
      const fromD1 = await createD1OrderRepository(d1, seed).create((n) => ({ id: 'x', n }));
      const fromMemory = await createMemoryOrderRepository(seed).create((n) => ({ id: 'x', n }));
      expect(fromD1['n']).toBe(fromMemory['n']);
    });
  });
});
