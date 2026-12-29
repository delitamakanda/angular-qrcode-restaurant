import { expect, test } from '@playwright/test';
import { addClassicMilkTea } from './helpers/add-classic-milk-tea';

test('checkout shows the server validation errors and keeps the cart', async ({ page }) => {
  // Avoid writing to mock-api/db.json: order creation is stubbed with a 422.
  let posted: Record<string, unknown> | null = null;
  await page.route(/\/orders(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    posted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 422,
      json: {
        message: 'Validation failed',
        errors: [
          { field: 'customer.phone', message: 'Phone rejected by the server' },
          { field: 'items[0].menu_item_id', message: 'Sold out' },
        ],
      },
    });
  });

  await page.goto('/');
  await expect(page).toHaveURL(/\/store\/demo\/welcome$/);
  await page.getByRole('button', { name: 'Dine in' }).click();
  await addClassicMilkTea(page);
  await page.getByRole('button', { name: /View cart/ }).click();
  await page
    .getByRole('dialog', { name: 'Panier' })
    .getByRole('button', { name: 'Checkout' })
    .click();

  await page.getByLabel('Name').fill('Jane Doe');
  await page.getByLabel('Phone number').fill('+33612345678');
  await page.getByRole('button', { name: 'Submit' }).click();

  const summary = page.getByRole('alert').filter({ hasText: 'Sold out' });
  await expect(summary).toContainText('Classic Milk Tea: Sold out');
  await expect(summary).toBeFocused();
  await expect(page.getByText('Phone rejected by the server')).toBeVisible();
  await expect(page).toHaveURL(/\/store\/demo\/checkout$/);
  await expect(page.getByText('An error occurred')).toHaveCount(0);

  expect(posted).not.toBeNull();
  for (const key of ['status', 'order_number', 'created_at', 'subtotal', 'discount', 'total']) {
    expect(posted).not.toHaveProperty(key);
  }
});
