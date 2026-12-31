import db from '../../../../mock-api/db.json';
import { handleRequest } from '../../../../functions/api/_handler';
import { createMemoryOrderRepository } from '../../../../functions/api/_order-repository';

const get = async (path: string) => {
  const response = await handleRequest(new Request(`https://example.test/api${path}`));
  return { status: response.status, body: (await response.json()) as unknown };
};

describe('Cloudflare Function parity with db.json', () => {
  it('GET /stores/:id returns the store, 404 when unknown', async () => {
    const store = db.stores[0];
    expect(await get(`/stores/${store.id}`)).toEqual({ status: 200, body: store });
    expect((await get('/stores/unknown')).status).toBe(404);
  });

  it('GET /categories filters by store_id and sorts by sort_order', async () => {
    const expected = db.categories
      .filter((c) => c.store_id === 'demo')
      .sort((a, b) => a.sort_order - b.sort_order);
    expect(await get('/categories?store_id=demo&_sort=sort_order')).toEqual({
      status: 200,
      body: expected,
    });
    expect((await get('/categories?store_id=unknown')).body).toEqual([]);
  });

  it('serves every store by id and filters categories and menus per store', async () => {
    expect(db.stores.length).toBeGreaterThanOrEqual(2);
    for (const store of db.stores) {
      expect(await get(`/stores/${store.id}`)).toEqual({ status: 200, body: store });
      const categories = db.categories
        .filter((c) => c.store_id === store.id)
        .sort((a, b) => a.sort_order - b.sort_order);
      expect(await get(`/categories?store_id=${store.id}&_sort=sort_order`)).toEqual({
        status: 200,
        body: categories,
      });
      expect((await get(`/menus?store_id=${store.id}`)).body).toEqual(
        db.menus.filter((m) => m.store_id === store.id),
      );
    }
  });

  it('GET /categories/:id returns the category, 404 when unknown', async () => {
    const category = db.categories[0];
    expect(await get(`/categories/${category.id}`)).toEqual({ status: 200, body: category });
    expect((await get('/categories/unknown')).status).toBe(404);
  });

  it('GET /menus filters by store_id and category_id', async () => {
    const all = db.menus.filter((m) => m.store_id === 'demo');
    expect((await get('/menus?store_id=demo')).body).toEqual(all);
    const categoryId = db.categories[0].id;
    expect((await get(`/menus?store_id=demo&category_id=${categoryId}`)).body).toEqual(
      all.filter((m) => m.category_id === categoryId),
    );
  });

  it('GET /menus/:id returns the item, 404 when unknown', async () => {
    const item = db.menus[0];
    expect(await get(`/menus/${item.id}`)).toEqual({ status: 200, body: item });
    expect((await get('/menus/unknown')).status).toBe(404);
  });

  it('GET /groups filters by menu_item_id and /groups/:id works', async () => {
    const group = db.groups[0];
    expect((await get(`/groups?menu_item_id=${group.menu_item_id}`)).body).toEqual(
      db.groups.filter((g) => g.menu_item_id === group.menu_item_id),
    );
    expect(await get(`/groups/${group.id}`)).toEqual({ status: 200, body: group });
    expect((await get('/groups/unknown')).status).toBe(404);
  });

  it('GET /options filters by group_id and /options/:id works', async () => {
    const option = db.options[0];
    expect((await get(`/options?group_id=${option.group_id}`)).body).toEqual(
      db.options.filter((o) => o.group_id === option.group_id),
    );
    expect(await get(`/options/${option.id}`)).toEqual({ status: 200, body: option });
    expect((await get('/options/unknown')).status).toBe(404);
  });

  it('GET /promotions filters by store_id and is_active like json-server', async () => {
    for (const store of db.stores) {
      const expected = db.promotions.filter((p) => p.store_id === store.id && p.is_active);
      expect(await get(`/promotions?store_id=${store.id}&is_active=true`)).toEqual({
        status: 200,
        body: expected,
      });
    }
    expect((await get('/promotions?store_id=unknown&is_active=true')).body).toEqual([]);
  });

  it('GET /promotions serves the collection', async () => {
    expect(await get('/promotions')).toEqual({ status: 200, body: db.promotions });
  });

  it('GET /promotions?store_id&code (PromotionApiService request) finds the store coupon only', async () => {
    const welcome = db.promotions.filter((p) => p.code === 'WELCOME10' && p.store_id === 'demo');
    expect(welcome).toHaveLength(1);
    expect((await get('/promotions?store_id=demo&code=WELCOME10')).body).toEqual(welcome);
    expect((await get('/promotions?store_id=demo&code=UNKNOWN')).body).toEqual([]);
    expect((await get('/promotions?store_id=demo&code=ZEN5')).body).toEqual([]);
  });

  it('GET /stores serves the collection and unknown resources are 404', async () => {
    expect((await get('/stores')).body).toEqual(db.stores);
    expect((await get('/unknown')).status).toBe(404);
    expect((await get('/constructor')).status).toBe(404);
  });

  it('GET /orders filters by store_id', async () => {
    expect((await get('/orders?store_id=demo')).body).toEqual(
      db.orders.filter((o) => o.store_id === 'demo'),
    );
    expect((await get('/orders?store_id=unknown')).body).toEqual([]);
  });

  const validItem = {
    id: 'cart-1',
    menu_item_id: 'item-classic-milk-tea',
    name: 'Classic Milk Tea',
    quantity: 2,
    unit_base_price: 1,
    selected_options: [
      { group_id: 'mg-size', option_id: 'opt-size-l', label: 'L', price_delta: 0 },
      { group_id: 'mg-sugar', option_id: 'opt-sugar-50', label: '50%', price_delta: 0 },
      { group_id: 'mg-ice', option_id: 'opt-ice-regular', label: 'Regular', price_delta: 0 },
    ],
    total_price: 1,
  };

  it('POST /orders creates an order retrievable by id, with server-side totals', async () => {
    const response = await handleRequest(
      new Request('https://example.test/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          store_id: 'demo',
          mode: 'dine_in',
          payment_mode: 'cash',
          items: [validItem],
          total: 1,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const order = (await response.json()) as { id: string; order_number: string; total: number };
    expect(order.total).toBe(130);
    expect(order.order_number).toMatch(/^A\d{3}$/);
    expect((await get(`/orders/${order.id}`)).body).toEqual(order);
    expect((await get('/orders/unknown')).status).toBe(404);
  });

  it('POST /orders keeps the allow-listed fields and generates the server metadata', async () => {
    const payload = {
      store_id: 'demo',
      mode: 'take_away',
      payment_mode: 'cash',
      items: [{ ...validItem, quantity: 1, unit_base_price: 55, total_price: 65 }],
      order_number: 'A042',
      status: 'completed',
      id: 'order-forged',
      subtotal: 1,
      discount: 0,
      fees: 9,
      total: 1,
      created_at: '2026-05-01T10:00:00.000Z',
      note: 'Ring the bell',
      is_admin: true,
    };
    const response = await handleRequest(
      new Request('https://example.test/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    );
    expect(response.status).toBe(201);
    const order = (await response.json()) as Record<string, unknown>;
    expect(order).toEqual({
      store_id: 'demo',
      mode: 'take_away',
      payment_mode: 'cash',
      note: 'Ring the bell',
      id: expect.stringMatching(/^order-[0-9a-f-]{36}$/) as string,
      order_number: expect.stringMatching(/^A\d{3}$/) as string,
      status: 'pending',
      subtotal: 65,
      discount: 0,
      fees: 0,
      total: 65,
      created_at: expect.any(String) as string,
      items: [
        {
          ...payload.items[0],
          selected_options: validItem.selected_options.map((o, i) => ({
            ...o,
            price_delta: i === 0 ? 10 : 0,
          })),
        },
      ],
    });
    expect(order['order_number']).not.toBe('A042');
    expect(order['created_at']).not.toBe(payload.created_at);
    expect((await get(`/orders/${String(order['id'])}`)).body).toEqual(order);
  });

  describe('GET /orders/:id/ws', () => {
    const ws = (headers: Record<string, string> = {}) =>
      new Request('https://example.test/api/orders/order-1001/ws', { headers });

    it('answers 501 without the ORDER_ROOM binding so the client polls', async () => {
      expect((await handleRequest(ws({ Upgrade: 'websocket' }))).status).toBe(501);
    });

    describe('with a Durable Object namespace', () => {
      const fetchRoom = vi.fn<(request: Request) => Promise<Response>>();
      const idFromName = vi.fn((name: string) => `id:${name}`);
      const getRoom = vi.fn((id: unknown) => ({ id, fetch: fetchRoom }));
      const env = { ORDER_ROOM: { idFromName, get: getRoom } };

      beforeEach(() => {
        fetchRoom.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
        idFromName.mockClear();
        getRoom.mockClear();
      });

      it('answers 426 to a request that is not a WebSocket upgrade', async () => {
        expect((await handleRequest(ws(), env)).status).toBe(426);
        expect(fetchRoom).not.toHaveBeenCalled();
      });

      it('answers 404 for an unknown order', async () => {
        const request = new Request('https://example.test/api/orders/unknown/ws', {
          headers: { Upgrade: 'websocket' },
        });
        expect((await handleRequest(request, env)).status).toBe(404);
      });

      it('re-syncs the room with the stored order, then forwards the upgrade to the order room', async () => {
        const request = ws({ Upgrade: 'websocket' });
        const response = await handleRequest(request, env);

        expect(response.status).toBe(204);
        expect(idFromName).toHaveBeenCalledWith('order-1001');
        expect(getRoom).toHaveBeenCalledWith('id:order-1001');
        const [seed, upgrade] = fetchRoom.mock.calls.map(([r]) => r);
        expect(new URL(seed.url).pathname).toBe('/sync');
        expect(await seed.json()).toEqual(db.orders[0]);
        expect(upgrade).toBe(request);
      });
    });
  });

  describe('POST /orders/:id/status', () => {
    const fetchRoom = vi.fn<(request: Request) => Promise<Response>>();
    const env = {
      ORDER_STATUS_TOKEN: 's3cret',
      ORDER_ROOM: { idFromName: (name: string) => name, get: () => ({ fetch: fetchRoom }) },
    };
    const post = (id: string, body: unknown, token = 's3cret') =>
      new Request(`https://example.test/api/orders/${id}/status`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
    // These seed orders are `pending` and only touched by this block (the fallback repository is shared).
    const [first, second, fourth] = ['ktBo_f_8iWg', 'N2pfIgQ7fiM', '8HmqhL0kczs'];

    beforeEach(() => {
      fetchRoom.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });
    afterEach(() => vi.restoreAllMocks());

    it('is open without any binding or secret (local)', async () => {
      const response = await handleRequest(post('WS6TrLY6Bik', { status: 'accepted' }, ''));
      expect(response.status).toBe(200);
    });

    it('refuses writes without a valid credential in deployment', async () => {
      expect((await handleRequest(post(first, { status: 'accepted' }, 'nope'), env)).status).toBe(
        401,
      );
      const noSecret = { ORDER_ROOM: env.ORDER_ROOM };
      expect((await handleRequest(post(first, { status: 'accepted' }), noSecret)).status).toBe(403);
      expect(fetchRoom).not.toHaveBeenCalled();
    });

    it('rejects an unknown status (400), an unknown order (404) and a bad transition (409)', async () => {
      expect((await handleRequest(post(first, { status: 'burnt' }), env)).status).toBe(400);
      expect((await handleRequest(post('unknown', { status: 'accepted' }), env)).status).toBe(404);
      expect((await handleRequest(post(first, { status: 'ready' }), env)).status).toBe(409);
      expect(fetchRoom).not.toHaveBeenCalled();
    });

    it('persists the status, then publishes it to the room', async () => {
      const response = await handleRequest(post(first, { status: 'accepted' }), env);
      const stored = db.orders.find((order) => order.id === first);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ...stored, status: 'accepted' });
      const [publish] = fetchRoom.mock.calls[0];
      expect(new URL(publish.url).pathname).toBe('/publish');
      expect(await publish.json()).toEqual({ ...stored, status: 'accepted' });
      const polled = await handleRequest(new Request(`https://example.test/api/orders/${first}`));
      expect(((await polled.json()) as { status: string }).status).toBe('accepted');
    });

    it('keeps the persisted status and answers 200 when the broadcast throws or is not 2xx', async () => {
      fetchRoom.mockRejectedValueOnce(new Error('boom'));
      expect((await handleRequest(post(second, { status: 'accepted' }), env)).status).toBe(200);
      fetchRoom.mockResolvedValueOnce(new Response(null, { status: 500 }));
      expect((await handleRequest(post(second, { status: 'preparing' }), env)).status).toBe(200);

      const polled = await handleRequest(new Request(`https://example.test/api/orders/${second}`));
      expect(((await polled.json()) as { status: string }).status).toBe('preparing');
      expect(console.error).toHaveBeenCalledTimes(2);
    });

    it('refuses to leave a final status', async () => {
      await handleRequest(post(fourth, { status: 'cancelled' }), env);
      expect((await handleRequest(post(fourth, { status: 'pending' }), env)).status).toBe(409);
      expect((await handleRequest(post(fourth, { status: 'cancelled' }), env)).status).toBe(409);
    });
  });

  describe('PATCH /orders/:id', () => {
    const patch = (
      repository: ReturnType<typeof createMemoryOrderRepository>,
      id: string,
      body: string,
    ) =>
      handleRequest(
        new Request(`https://example.test/api/orders/${id}`, { method: 'PATCH', body }),
        repository,
      );

    it('updates the status, returns the order and persists it for a later GET', async () => {
      const repository = createMemoryOrderRepository(db.orders);
      const response = await patch(
        repository,
        'order-1001',
        JSON.stringify({ status: 'preparing' }),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ...db.orders[0], status: 'preparing' });
      const next = await handleRequest(
        new Request('https://example.test/api/orders/order-1001'),
        repository,
      );
      expect(await next.json()).toEqual({ ...db.orders[0], status: 'preparing' });
    });

    it('rejects a forbidden transition with 409 and leaves the order untouched', async () => {
      const repository = createMemoryOrderRepository(db.orders);
      for (const status of ['ready', 'pending', 'accepted', 'completed']) {
        expect((await patch(repository, 'order-1001', JSON.stringify({ status }))).status).toBe(
          409,
        );
      }
      expect((await repository.get('order-1001'))?.['status']).toBe('accepted');
      await patch(repository, 'order-1001', '{"status":"cancelled"}');
      expect((await patch(repository, 'order-1001', '{"status":"accepted"}')).status).toBe(409);
    });

    it('rejects an invalid status and invalid JSON with 400', async () => {
      const repository = createMemoryOrderRepository(db.orders);
      expect((await patch(repository, 'order-1001', '{"status":"burnt"}')).status).toBe(400);
      expect((await patch(repository, 'order-1001', 'nope')).status).toBe(400);
      expect((await patch(repository, 'order-1001', '[]')).status).toBe(400);
    });

    it('returns 404 for an unknown id', async () => {
      const repository = createMemoryOrderRepository(db.orders);
      expect((await patch(repository, 'unknown', '{"status":"ready"}')).status).toBe(404);
    });
  });

  describe('PATCH /menus/:id', () => {
    const item = db.menus.find((m) => m.store_id === 'demo' && !m.is_sold_out) ?? db.menus[0];
    const env = { ORDER_STATUS_TOKEN: 's3cret' };
    const patch = (id: string, body: unknown, token = 's3cret') =>
      new Request(`https://example.test/api/menus/${id}`, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}` },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });

    afterEach(async () => {
      await handleRequest(patch(item.id, { is_sold_out: item.is_sold_out }, ''));
    });

    it('updates is_sold_out, then GET /menus and GET /menus/:id return it', async () => {
      const response = await handleRequest(patch(item.id, { is_sold_out: true }), env);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ...item, is_sold_out: true });
      expect(await get(`/menus/${item.id}`)).toEqual({
        status: 200,
        body: { ...item, is_sold_out: true },
      });
      const list = (await get(`/menus?store_id=${item.store_id}`)).body as { id: string }[];
      expect(list.find((m) => m.id === item.id)).toMatchObject({ is_sold_out: true });
    });

    it('rejects other fields or types (400) and unknown ids (404)', async () => {
      expect((await handleRequest(patch(item.id, { base_price: 1 }), env)).status).toBe(400);
      expect(
        (await handleRequest(patch(item.id, { is_sold_out: true, base_price: 1 }), env)).status,
      ).toBe(400);
      expect((await handleRequest(patch(item.id, { is_sold_out: 'yes' }), env)).status).toBe(400);
      expect((await handleRequest(patch(item.id, 'nope'), env)).status).toBe(400);
      expect((await handleRequest(patch('unknown', { is_sold_out: true }), env)).status).toBe(404);
      expect(await get(`/menus/${item.id}`)).toEqual({ status: 200, body: item });
    });

    it('refuses writes without a valid credential in deployment', async () => {
      const body = { is_sold_out: true };
      expect((await handleRequest(patch(item.id, body, 'nope'), env)).status).toBe(401);
      expect(
        (
          await handleRequest(patch(item.id, body), {
            ORDER_ROOM: { idFromName: String, get: vi.fn() },
          })
        ).status,
      ).toBe(403);
    });
  });
});
