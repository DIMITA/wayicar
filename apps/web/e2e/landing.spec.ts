import { test, expect } from '@playwright/test';

test('FR root renders host hero', async ({ page }) => {
  await page.goto('/fr');
  await expect(page.getByRole('heading', { name: /Votre voiture dort/ })).toBeVisible();
  // Wave payment logo is present in the TrustBand
  await expect(page.getByAltText('wave')).toBeVisible();
});

test('EN root renders host hero', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByRole('heading', { name: /Your car is sleeping/ })).toBeVisible();
});

test('FR guest renders guest hero', async ({ page }) => {
  await page.goto('/fr/locataire');
  await expect(page.getByRole('heading', { name: /Louez sans galère/ })).toBeVisible();
});

test('EN guest renders guest hero', async ({ page }) => {
  await page.goto('/en/guest');
  await expect(page.getByRole('heading', { name: /Rent without/ })).toBeVisible();
});
