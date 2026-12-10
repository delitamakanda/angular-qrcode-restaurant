import { expect, test } from '@playwright/test';

test('shows the max rule and blocks extra options', async ({ page }) => {
  await page.goto('/store/demo/welcome');
  await page.getByRole('button', { name: 'Dine in' }).click();
  await page.getByRole('button', { name: 'Add to cart: Beef Noodle Soup' }).click();

  const dialog = page.getByRole('dialog', { name: 'Beef Noodle Soup' });
  const extras = dialog.getByRole('group', { name: /Extras/ });
  await expect(extras).toContainText('Choose up to 2');

  const boxes = extras.getByRole('checkbox');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(extras.getByText('Maximum of 2 reached')).toBeAttached();
  await expect(boxes.nth(2)).toBeDisabled();
});
