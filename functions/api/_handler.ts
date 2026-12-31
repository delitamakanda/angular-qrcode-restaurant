import db from '../../mock-api/db.json';
import {
  createD1OrderRepository,
  createMemoryOrderRepository,
  type Env,
  type OrderRepository,
  type Row,
} from './_order-repository';
import { canTransition, isOrderStatus, type OrderStatusName } from './_order-status';
import { validateOrderPayload, type ValidationDb } from './_validation';

type DbOrder = (typeof db.orders)[number];

const MAX_BODY_CHARS = 32 * 1024;
const MAX_ITEMS = 100;

// Client-provided fields that are persisted; everything else is dropped.
const ORDER_FIELDS = ['store_id', 'mode', 'coupon_code', 'note', 'payment_mode'];
const ITEM_FIELDS = ['id', 'menu_item_id', 'quantity', 'name', 'note'];
const OPTION_FIELDS = ['group_id', 'option_id', 'label'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const pick = (source: Record<string, unknown>, keys: string[]): Record<string, unknown> =>
  Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));

// Fallback when no D1 binding is present (tests, `wrangler pages dev` without config).
const seedOrders = db.orders as unknown as Row[];
const fallbackRepository = createMemoryOrderRepository(seedOrders);

// Sold-out overrides written by `PATCH /menus/:id`. In memory only (lost on restart/redeploy,
// like the demo data itself); every read of `menus` and the order validation go through
// `menuRows()` so they always see the same data.
const soldOutOverrides = new Map<string, boolean>();

const menuRows = (): Row[] =>
  (db.menus as unknown as Row[]).map((menu) =>
    soldOutOverrides.has(menu.id) ? { ...menu, is_sold_out: soldOutOverrides.get(menu.id) } : menu,
  );

const collections = {
  stores: db.stores,
  categories: db.categories,
  menus: db.menus,
  groups: db.groups,
  options: db.options,
  promotions: db.promotions,
} as unknown as Record<string, Row[]>;

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

const notFound = () => json({ message: 'Not found' }, 404);
const badRequest = (message: string) => json({ message }, 400);

const parsePath = (url: URL): string[] =>
  url.pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean);

// Mirrors json-server v1: `_`-prefixed keys are reserved, every other key is a field filter.
const RESERVED_QUERY_KEYS = new Set(['_sort', '_page', '_per_page', '_embed', '_where']);

const filterByQuery = (items: Row[], query: URLSearchParams): Row[] => {
  let filtered = [...items];
  query.forEach((value, key) => {
    if (RESERVED_QUERY_KEYS.has(key)) {
      return;
    }
    filtered = filtered.filter((item) => String(item[key]) === value);
  });
  const sortBy = query.get('_sort');
  if (sortBy) {
    filtered.sort((a, b) => {
      const left = a[sortBy];
      const right = b[sortBy];
      if (typeof left === 'number' && typeof right === 'number') {
        return left - right;
      }
      return String(left).localeCompare(String(right));
    });
  }
  return filtered;
};

const createOrder = async (request: Request, repository: OrderRepository): Promise<Response> => {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return badRequest('Payload too large');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return badRequest('Invalid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return badRequest('Invalid order payload');
  }
  const rawItems = (parsed as { items?: unknown }).items;
  if (Array.isArray(rawItems) && rawItems.length > MAX_ITEMS) {
    return badRequest('Invalid order payload');
  }
  const { errors, totals } = validateOrderPayload(parsed, {
    ...db,
    menus: menuRows(),
  } as unknown as ValidationDb);
  if (errors.length > 0 || !totals) {
    return json({ message: 'Validation failed', errors }, 422);
  }
  const payload = parsed as Record<string, unknown> & { items: Array<Record<string, unknown>> };
  // Amounts are computed from db.menus/options; the ones sent by the client are ignored.
  const items = payload.items.map((item, index) => {
    const computed = totals.items[index];
    const selected = Array.isArray(item['selected_options']) ? item['selected_options'] : [];
    return {
      ...pick(item, ITEM_FIELDS),
      unit_base_price: computed.unit_base_price,
      total_price: computed.total_price,
      selected_options: selected.map((option: Record<string, unknown>, i: number) => ({
        ...pick(option, OPTION_FIELDS),
        price_delta: computed.option_deltas[i],
      })),
    };
  });
  // Allow-list: status, id, order_number, created_at, fees and unknown fields sent by the client
  // are dropped; the server owns them.
  const order = await repository.create(
    (sequence) =>
      ({
        ...pick(payload, ORDER_FIELDS),
        ...(isRecord(payload['customer'])
          ? { customer: pick(payload['customer'], ['name', 'phone']) }
          : {}),
        items,
        id: `order-${crypto.randomUUID()}`,
        status: 'pending',
        order_number: `A${String(sequence).padStart(3, '0')}`,
        subtotal: totals.subtotal,
        discount: totals.discount,
        fees: 0,
        total: totals.total,
        created_at: new Date().toISOString(),
      }) as unknown as DbOrder,
  );
  return json(order, 201);
};

const resolveRepository = (env: Env | OrderRepository): OrderRepository => {
  if ('create' in env) {
    return env;
  }
  return env.ORDERS_DB ? createD1OrderRepository(env.ORDERS_DB, seedOrders) : fallbackRepository;
};

const roomFor = (env: Env, orderId: string) =>
  env.ORDER_ROOM?.get(env.ORDER_ROOM.idFromName(orderId));

const sendToRoom = (room: NonNullable<ReturnType<typeof roomFor>>, path: string, order: Row) =>
  room.fetch(
    new Request(`https://order-room${path}`, { method: 'POST', body: JSON.stringify(order) }),
  );

// `GET /orders/:id/ws`: hands the WebSocket upgrade to the order's Durable Object.
// 501 without the ORDER_ROOM binding (the client then polls), 426 for a non-upgrade request.
const connectToRoom = async (
  request: Request,
  env: Env,
  repository: OrderRepository,
  id: string,
): Promise<Response> => {
  const room = roomFor(env, id);
  if (!room) {
    return json({ message: 'WebSocket not available' }, 501);
  }
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return json({ message: 'Expected a WebSocket upgrade' }, 426);
  }
  const order = await repository.get(id);
  if (!order) {
    return notFound();
  }
  // The repository is the source of truth: re-sync the room (without closing open sockets
  // on a terminal status) so that the first message equals what polling returns.
  await sendToRoom(room, '/sync', order);
  return room.fetch(request);
};

// Deployed = at least one Cloudflare binding/secret is present. Without any (tests, local
// `wrangler pages dev` without config) writes stay open, like json-server.
const isDeployed = (env: Env): boolean =>
  Boolean(env.ORDERS_DB || env.ORDER_ROOM || env.ORDER_STATUS_TOKEN);

// Status writes in deployment need `Authorization: Bearer <ORDER_STATUS_TOKEN>`. Fail closed:
// a deployment without the secret refuses every write (403). The secret never reaches the
// Angular bundle; the public demo dashboard is therefore read-only until access is configured.
const authorizeWrite = (request: Request, env: Env): Response | undefined => {
  if (!isDeployed(env)) {
    return undefined;
  }
  if (!env.ORDER_STATUS_TOKEN) {
    return json({ message: 'Order updates are disabled' }, 403);
  }
  if (request.headers.get('authorization') !== `Bearer ${env.ORDER_STATUS_TOKEN}`) {
    return json({ message: 'Unauthorized' }, 401);
  }
  return undefined;
};

const readStatus = async (request: Request): Promise<Response | { status: OrderStatusName }> => {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return badRequest('Payload too large');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return badRequest('Invalid JSON');
  }
  const status = isRecord(parsed) ? parsed['status'] : undefined;
  return isOrderStatus(status) ? { status } : badRequest('Invalid status');
};

// Single path for every status change: validate the transition, persist, then broadcast.
// A broadcast failure never fails the request: the repository is the source of truth and the
// room is re-synced on the next connection.
const changeStatus = async (
  env: Env,
  repository: OrderRepository,
  id: string,
  status: OrderStatusName,
): Promise<Response> => {
  const current = await repository.get(id);
  if (!current) {
    return notFound();
  }
  // Seed orders may have no status: they count as `pending` (no compare-and-set for them).
  const stored = typeof current['status'] === 'string' ? current['status'] : undefined;
  const from = stored ?? 'pending';
  if (!canTransition(from, status)) {
    return json({ message: `Cannot change an order from "${from}" to "${status}"` }, 409);
  }
  const result = await repository.update(id, { status }, stored);
  if (result.kind === 'not_found') {
    return notFound();
  }
  if (result.kind === 'read_only') {
    return json({ message: 'This order cannot be modified' }, 409);
  }
  if (result.kind === 'conflict') {
    return json({ message: 'The order was modified meanwhile, reload it' }, 409);
  }
  const room = roomFor(env, id);
  if (room) {
    try {
      const response = await sendToRoom(room, '/publish', result.order);
      if (!response.ok) {
        console.error(`Order room broadcast failed for ${id}: HTTP ${response.status}`);
      }
    } catch (error) {
      console.error(`Order room broadcast failed for ${id}`, error);
    }
  }
  return json(result.order);
};

// `POST /orders/:id/status` and `PATCH /orders/:id`: same authenticated, validated path.
const updateOrderStatus = async (
  request: Request,
  env: Env,
  repository: OrderRepository,
  id: string,
): Promise<Response> => {
  const denied = authorizeWrite(request, env);
  if (denied) {
    return denied;
  }
  const parsed = await readStatus(request);
  if (parsed instanceof Response) {
    return parsed;
  }
  return changeStatus(env, repository, id, parsed.status);
};

// `PATCH /menus/:id`: only the boolean `is_sold_out` can be written (allow-list), same
// authentication as the order status. Answers with the whole menu item, like json-server.
const updateMenuItem = async (request: Request, env: Env, id: string): Promise<Response> => {
  const denied = authorizeWrite(request, env);
  if (denied) {
    return denied;
  }
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) {
    return badRequest('Payload too large');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return badRequest('Invalid JSON');
  }
  if (
    !isRecord(parsed) ||
    Object.keys(parsed).length !== 1 ||
    typeof parsed['is_sold_out'] !== 'boolean'
  ) {
    return badRequest('Only a boolean "is_sold_out" can be updated');
  }
  if (!menuRows().some((menu) => menu.id === id)) {
    return notFound();
  }
  soldOutOverrides.set(id, parsed['is_sold_out']);
  return json(menuRows().find((menu) => menu.id === id));
};

/** `env` is the Pages Function environment, or directly an `OrderRepository` (tests). */
export const handleRequest = async (
  request: Request,
  env: Env | OrderRepository = {},
): Promise<Response> => {
  const url = new URL(request.url);
  const [resource, id, action] = parsePath(url);
  const repository = resolveRepository(env);

  if (!resource || (resource !== 'orders' && !Object.hasOwn(collections, resource))) {
    return notFound();
  }

  if (resource === 'orders' && id && action) {
    const roomEnv: Env = 'create' in env ? {} : env;
    if (action === 'ws' && request.method === 'GET') {
      return connectToRoom(request, roomEnv, repository, id);
    }
    if (action === 'status' && request.method === 'POST') {
      return updateOrderStatus(request, roomEnv, repository, id);
    }
    return notFound();
  }

  if (request.method === 'GET') {
    if (resource === 'orders' && id) {
      const order = await repository.get(id);
      return order ? json(order) : notFound();
    }
    const rows =
      resource === 'orders'
        ? await repository.list()
        : resource === 'menus'
          ? menuRows()
          : collections[resource];
    if (id) {
      const row = rows.find((entry) => entry.id === id);
      return row ? json(row) : notFound();
    }
    return json(filterByQuery(rows, url.searchParams));
  }

  if (request.method === 'PATCH' && resource === 'orders' && id) {
    return updateOrderStatus(request, 'create' in env ? {} : env, repository, id);
  }

  if (request.method === 'PATCH' && resource === 'menus' && id) {
    return updateMenuItem(request, 'create' in env ? {} : env, id);
  }

  if (request.method === 'POST' && resource === 'orders') {
    return createOrder(request, repository);
  }

  return notFound();
};
