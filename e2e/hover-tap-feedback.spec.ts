import { expect, test } from '@playwright/test';

const background = (locator: import('@playwright/test').Locator) =>
  locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/store/demo/welcome');
  await page.getByRole('button', { name: 'Dine in' }).click();
  await expect(page).toHaveURL(/\/store\/demo\/menu$/);
});

test('inactive category chip changes background on hover', async ({ page }) => {
  const chip = page
    .locator('.menu-category-selection__chip:not(.menu-category-selection__chip--active)')
    .first();
  await expect(chip).toBeVisible();
  const before = await background(chip);
  await chip.hover();
  expect(await background(chip)).not.toBe(before);
});

test('category chip scales down while pressed, without changing its box', async ({ page }) => {
  const chip = page.locator('.menu-category-selection__chip').first();
  const box = await chip.boundingBox();
  await chip.hover();
  await page.mouse.down();
  await expect.poll(() => chip.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');
  expect((await chip.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await page.mouse.up();
});

test('no transform on press with prefers-reduced-motion: reduce', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const chip = page.locator('.menu-category-selection__chip').first();
  await chip.hover();
  await page.mouse.down();
  expect(await chip.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  expect(await chip.evaluate((el) => getComputedStyle(el).transitionProperty)).not.toContain(
    'transform',
  );
  await page.mouse.up();
});

test('favorite button disc darkens when pressed', async ({ page }) => {
  const fav = page.getByRole('button', { name: /Add to favorites/ }).first();
  const disc = () => fav.evaluate((el) => getComputedStyle(el, '::before').backgroundColor);
  const before = await disc();
  await fav.hover();
  await page.mouse.down();
  expect(await disc()).not.toBe(before);
  await page.mouse.up();
});
