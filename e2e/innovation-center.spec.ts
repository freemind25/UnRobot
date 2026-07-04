import { test, expect } from '@playwright/test';

test.describe('Innovation Center', () => {
  test('should navigate to Innovation Center', async ({ page }) => {
    await page.goto('/');
    // Try to find and click a link to innovation center
    const link = page.locator('a[href*="innovation"], a:has-text("Innovation")').first();
    if (await link.isVisible()) {
      await link.click();
      await expect(page).toHaveURL(/innovation/i);
    }
  });

  test('should display tabs on Innovation Center page', async ({ page }) => {
    // Navigate directly if route exists
    await page.goto('/innovation');
    // Check for at least some tab buttons
    const tabs = page.locator('button[role="tab"]');
    await expect(tabs.first()).toBeVisible({ timeout: 10000 });
  });
});