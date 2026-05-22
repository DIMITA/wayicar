import { test, expect } from '@playwright/test';

// TabSwitcher is desktop-only (hidden md:flex) — skip on mobile-chrome
test('navigating from host FR to guest FR via tab', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'mobile-chrome') {
    test.skip();
  }
  await page.goto('/fr');
  // Use the tablist persona switcher in the navbar (desktop view)
  await page.getByRole('tablist').getByRole('link', { name: 'Locataire' }).click();
  await expect(page).toHaveURL('/fr/locataire');
  await expect(page.getByRole('heading', { name: /Louez sans galère/ })).toBeVisible();
});

test('switching language preserves persona — FR guest to EN guest', async ({ page }) => {
  await page.goto('/fr/locataire');
  // Scope to the nav language group to avoid strict mode violation with footer links
  await page.getByLabel('Language').getByRole('link', { name: 'EN' }).click();
  await expect(page).toHaveURL('/en/guest');
});

test('switching language preserves persona — EN host to FR host', async ({ page }) => {
  await page.goto('/en');
  // Scope to the nav language group to avoid strict mode violation with footer links
  await page.getByLabel('Language').getByRole('link', { name: 'FR' }).click();
  await expect(page).toHaveURL('/fr');
});

test('FR guest URL on EN returns 404', async ({ page }) => {
  const res = await page.goto('/en/locataire');
  expect(res?.status()).toBe(404);
});
