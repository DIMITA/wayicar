import { test, expect } from '@playwright/test';

// Form submit tests run on desktop-chrome only.
// Rate limit is 3 req/IP/hr (in-process state). When desktop + mobile projects share
// the same server process submissions from localhost accumulate against the same
// rate-limit bucket. Skipping mobile avoids that flakiness.
test.beforeEach(async ({}, testInfo) => {
  if (testInfo.project.name === 'mobile-chrome') {
    test.skip();
  }
});

// Test 1 of 3 rate-limit slots: non-AOF number → errorInvalidPhone from server.
// "+33612345678" is a valid French number (outside AOF).
test('shows error on invalid phone', async ({ page }) => {
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill('+33612345678');
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/Numéro invalide/)).toBeVisible({ timeout: 10_000 });
});

// Tests 2 and 3 of 3 rate-limit slots: submit a new phone (success) then
// re-submit the same phone (duplicate). Bundled in one test to stay within the limit.
test('submits waitlist and shows success; re-submit shows duplicate message', async ({ page }) => {
  const phone = `+22177${Math.floor(Math.random() * 9000000 + 1000000)}`;

  // First submission — new phone
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill(phone);
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/Vous êtes sur la liste/)).toBeVisible({ timeout: 10_000 });

  // Second submission �� same phone → duplicate
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill(phone);
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/déjà sur la liste/)).toBeVisible({ timeout: 10_000 });
});
