import { test, expect } from '@playwright/test';

test.describe('Landing sections (post-Sprint 00 extension)', () => {
  test('FR home renders all 7 new section headings', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.locator('#counter-banner-heading')).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('#how-it-works-heading')).toBeVisible();
    await expect(page.locator('#features-heading')).toBeVisible();
    await expect(page.locator('#for-whom-heading')).toBeVisible();
    await expect(page.locator('#manifesto-heading')).toBeVisible();
    await expect(page.locator('#pricing-heading')).toBeVisible();
    await expect(page.locator('#faq-heading')).toBeVisible();
  });

  test('FAQ summary click toggles open', async ({ page }) => {
    await page.goto('/fr');
    const firstDetails = page.locator('section[aria-labelledby="faq-heading"] details').first();
    const initiallyOpen = await firstDetails.evaluate((el) => (el as HTMLDetailsElement).open);
    expect(initiallyOpen).toBe(false);
    await firstDetails.locator('summary').click();
    const afterClick = await firstDetails.evaluate((el) => (el as HTMLDetailsElement).open);
    expect(afterClick).toBe(true);
  });

  test('HowItWorks shows host steps on /fr', async ({ page }) => {
    await page.goto('/fr');
    const section = page.locator('section[aria-labelledby="how-it-works-heading"]');
    await expect(section.getByText('Liste ta voiture')).toBeVisible();
    await expect(section.getByText('Sois payé en Mobile Money')).toBeVisible();
  });

  test('HowItWorks shows guest steps on /fr/locataire', async ({ page }) => {
    await page.goto('/fr/locataire');
    const section = page.locator('section[aria-labelledby="how-it-works-heading"]');
    await expect(section.getByText('Trouve ta voiture')).toBeVisible();
    await expect(section.getByText('Roule en confiance')).toBeVisible();
    await expect(section.getByText('Liste ta voiture')).toHaveCount(0);
  });

  test('EN home renders Manifesto and Pricing in English', async ({ page }) => {
    await page.goto('/en');
    const manifesto = page.locator('section[aria-labelledby="manifesto-heading"]');
    await expect(manifesto).toBeVisible({ timeout: 5_000 });
    // Find one of the EN manifesto phrases — body1 starts with "We believe"
    await expect(manifesto.getByText(/We believe peer-to-peer/i)).toBeVisible();

    const pricing = page.locator('section[aria-labelledby="pricing-heading"]');
    await expect(pricing.getByText(/Transparent commission/i)).toBeVisible();
  });

  test('Sections appear in the correct vertical order on /fr', async ({ page }) => {
    await page.goto('/fr');
    const ids = [
      'counter-banner-heading',
      'how-it-works-heading',
      'features-heading',
      'for-whom-heading',
      'manifesto-heading',
      'pricing-heading',
      'faq-heading',
    ];
    let prevY = -Infinity;
    for (const id of ids) {
      const box = await page.locator(`#${id}`).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThan(prevY);
      prevY = box!.y;
    }
  });
});
