import { expect, test } from '@playwright/test';

test('tracking page shows the order status', async ({ page }) => {
  await page.goto('/store/demo/tracking/order-1001');

  await expect(page.getByRole('heading', { level: 1, name: 'Order tracking' })).toBeVisible();
  await expect(page.getByText('A001')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to Menu' })).toHaveAttribute(
    'href',
    '/store/demo/menu',
  );
});

test('tracking page shows the status timeline', async ({ page }) => {
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({ json: { id: 'order-1001', order_number: 'A001', status: 'preparing' } }),
  );

  await page.goto('/store/demo/tracking/order-1001');

  const timeline = page.getByRole('list', { name: 'Order progress' });
  await expect(timeline.getByRole('listitem')).toHaveCount(5);
  await expect(timeline.getByRole('listitem').filter({ hasText: 'Preparing' })).toHaveAttribute(
    'aria-current',
    'step',
  );
});

test('tracking page updates the status automatically', async ({ page }) => {
  let status = 'accepted';
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({ json: { id: 'order-1001', order_number: 'A001', status } }),
  );
  await page.clock.install();

  await page.goto('/store/demo/tracking/order-1001');
  const statusText = page.getByRole('status').filter({ hasText: /Accepted|Preparing/ });
  await expect(statusText).toHaveText('Accepted');

  status = 'preparing';
  await page.clock.runFor(6000);

  await expect(statusText).toHaveText('Preparing');
});

test('tracking page shows a Live badge for an in-progress order only', async ({ page }) => {
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({ json: { id: 'order-1001', order_number: 'A001', status: 'preparing' } }),
  );
  await page.route('**/orders/order-1002', (route) =>
    route.fulfill({ json: { id: 'order-1002', order_number: 'A002', status: 'completed' } }),
  );

  await page.goto('/store/demo/tracking/order-1001');
  await expect(page.locator('app-order-live-banner')).toHaveText('Live');

  await page.goto('/store/demo/tracking/order-1002');
  await expect(page.locator('app-order-live-banner')).toHaveText('Completed');
});

test('tracking page shows an error state with retry', async ({ page }) => {
  await page.route('**/orders/unknown-order', (route) =>
    route.fulfill({ status: 404, json: { message: 'Not found' } }),
  );

  await page.goto('/store/demo/tracking/unknown-order');

  await expect(page.getByRole('heading', { name: 'Order not found' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to Menu' })).toBeVisible();
});

test('tracking timeline fills the connector after a status change and honors reduced motion', async ({
  page,
}) => {
  let status = 'accepted';
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({ json: { id: 'order-1001', order_number: 'A001', status } }),
  );
  await page.clock.install();

  await page.goto('/store/demo/tracking/order-1001');
  const timeline = page.getByRole('list', { name: 'Order progress' });
  await expect(timeline).toHaveClass(/order-status-timeline_animated/);
  const accepted = timeline.getByRole('listitem').filter({ hasText: 'Accepted' });

  status = 'preparing';
  await page.clock.runFor(6000);

  await expect(accepted).toContainText('Completed');
  await expect(accepted.locator('.order-status-timeline__marker')).toHaveCSS(
    'transition-duration',
    '0.25s, 0.25s, 0.25s',
  );

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(accepted.locator('.order-status-timeline__marker')).toHaveCSS(
    'transition-duration',
    '0s',
  );
});

test('tracking page shows a countdown to the estimated time that turns late', async ({ page }) => {
  const now = new Date('2026-04-09T18:30:00.000Z');
  await page.clock.install({ time: now });
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({
      json: {
        id: 'order-1001',
        order_number: 'A001',
        status: 'preparing',
        estimated_delivery_time: '2026-04-09T18:42:00.000Z',
      },
    }),
  );

  await page.goto('/store/demo/tracking/order-1001');
  const estimate = page.locator('dd', { has: page.locator('time') });
  await expect(estimate).toContainText(/in (11|12) min/);

  await page.clock.fastForward(20 * 60_000);
  await expect(estimate).toContainText(/\d+ min late/);
});

test('tracking page shows no countdown once the order is ready', async ({ page }) => {
  await page.route('**/orders/order-1001', (route) =>
    route.fulfill({
      json: {
        id: 'order-1001',
        order_number: 'A001',
        status: 'ready',
        estimated_delivery_time: '2026-04-09T18:42:00.000Z',
      },
    }),
  );

  await page.goto('/store/demo/tracking/order-1001');
  await expect(page.getByText('Estimated Time')).toBeVisible();
  await expect(page.locator('time')).toHaveCount(0);
  await expect(page.getByText(/in \d+ min|min late/)).toHaveCount(0);
});
