import { expect, test } from '@playwright/test';

const WELCOME = '/store/demo/welcome';

test('the language switcher translates the UI without reload and survives a reload', async ({
  page,
}) => {
  await page.goto(WELCOME);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Select your order mode' })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  const french = main.getByRole('radio', { name: 'Français' });
  await french.check();
  await expect(
    main.getByRole('heading', { name: 'Choisissez votre mode de commande' }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(french).toBeFocused();
  await expect(main.getByRole('button', { name: 'À emporter' })).toBeVisible();

  await page.reload();
  await expect(
    main.getByRole('heading', { name: 'Choisissez votre mode de commande' }),
  ).toBeVisible({
    timeout: 15000,
  });
  await expect(main.getByRole('radio', { name: 'Français' })).toBeChecked();

  await main.getByRole('radio', { name: '繁體中文' }).check();
  await expect(main.getByRole('heading', { name: '請選擇用餐方式' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
});

test('the header switcher and the API requests follow the active language', async ({ page }) => {
  await page.goto(WELCOME);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toBeVisible({
    timeout: 15000,
  });

  await page.getByRole('banner').getByRole('radio', { name: 'Français' }).check();
  const request = page.waitForRequest(
    (req) => /\/(stores|menus|categories)/.test(req.url()) && req.method() === 'GET',
  );
  await page.reload();
  expect((await request).headers()['accept-language']).toBe('fr-FR');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Accueil' })).toBeVisible({
    timeout: 15000,
  });
});
