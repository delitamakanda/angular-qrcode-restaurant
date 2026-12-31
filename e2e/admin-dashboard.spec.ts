import { expect, test } from '@playwright/test';

const order = (id: string, status: string, total: number, created_at: string) => ({
  id,
  store_id: 'demo',
  order_number: id,
  status,
  mode: 'take_away',
  items: [],
  total,
  discount: 0,
  fees: 0,
  subtotal: total,
  created_at,
});

test('admin dashboard shows KPIs, status counters and latest orders', async ({ page }) => {
  await page.route(/\/orders\?store_id=demo$/, (route) =>
    route.fulfill({
      json: [
        order('D-1', 'pending', 10, '2026-01-01T10:00:00Z'),
        order('D-2', 'cancelled', 99, '2026-01-01T11:00:00Z'),
      ],
    }),
  );
  await page.goto('/store/demo/admin');

  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible({
    timeout: 15000,
  });
  for (const name of ['Key figures', 'Orders by status', 'Latest orders']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  await expect(page.getByText('$10.00').first()).toBeVisible();
  await expect(page.getByText('D-1')).toBeVisible();
});

test('admin dashboard offers a retry on error', async ({ page }) => {
  let fail = true;
  await page.route(/\/orders\?store_id=demo$/, (route) =>
    fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: [] }),
  );
  await page.goto('/store/demo/admin');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({ timeout: 15000 });
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByText('No orders')).toBeVisible();
});

test('admin can move an order from pending to accepted', async ({ page }) => {
  let current = order('D-1', 'pending', 10, '2026-01-01T10:00:00Z');
  await page.route(/\/orders\?store_id=demo$/, (route) => route.fulfill({ json: [current] }));
  await page.route(/\/orders\/D-1$/, (route) => {
    const { status } = route.request().postDataJSON() as { status: string };
    current = { ...current, status };
    return route.fulfill({ json: current });
  });
  await page.goto('/store/demo/admin');

  await page.getByRole('button', { name: 'Order D-1: mark as accepted' }).click({ timeout: 15000 });

  await expect(page.getByRole('button', { name: 'Order D-1: mark as preparing' })).toBeVisible();
  await expect(page.getByText('Accepted').first()).toBeVisible();
});

test('admin keeps the previous status and announces an error when the write is refused', async ({
  page,
}) => {
  await page.route(/\/orders\?store_id=demo$/, (route) =>
    route.fulfill({ json: [order('D-1', 'pending', 10, '2026-01-01T10:00:00Z')] }),
  );
  await page.route(/\/orders\/D-1$/, (route) =>
    route.fulfill({ status: 403, json: { message: 'Order updates are disabled' } }),
  );
  await page.goto('/store/demo/admin');

  await page.getByRole('button', { name: 'Order D-1: mark as accepted' }).click({ timeout: 15000 });

  await expect(page.getByRole('alert')).toContainText('read-only');
  await expect(page.getByRole('button', { name: 'Order D-1: mark as accepted' })).toBeEnabled();
});

const menuItem = (id: string, name: string, is_sold_out: boolean) => ({
  id,
  store_id: 'demo',
  category_id: 'cat-tea',
  name,
  base_price: 4.5,
  is_sold_out,
  mode_availability: { dine_in: true, take_away: true, delivery: true },
});

test('admin can mark a product as sold out and sees the error when the write is refused', async ({
  page,
}) => {
  let tea = menuItem('item-tea', 'Jasmine tea', false);
  let refuse = false;
  await page.route(/\/categories\?store_id=demo/, (route) =>
    route.fulfill({ json: [{ id: 'cat-tea', name: 'Teas', sort_order: 1 }] }),
  );
  await page.route(/\/menus\?store_id=demo$/, (route) => route.fulfill({ json: [tea] }));
  await page.route(/\/menus\/item-tea$/, (route) => {
    if (refuse) {
      return route.fulfill({ status: 403, json: { message: 'Order updates are disabled' } });
    }
    tea = { ...tea, ...(route.request().postDataJSON() as { is_sold_out: boolean }) };
    return route.fulfill({ json: tea });
  });
  await page.goto('/store/demo/admin/menu');

  const toggle = page.getByRole('switch', { name: 'Jasmine tea en rupture' });
  await expect(page.getByRole('heading', { level: 3, name: 'Teas' })).toBeVisible({
    timeout: 15000,
  });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();

  refuse = true;
  await toggle.click();
  await expect(page.getByRole('alert')).toContainText('read-only');
  await expect(toggle).toBeChecked();
});
