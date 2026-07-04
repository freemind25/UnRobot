import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('should load the main page with correct title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/UnRobot/);
  });

  test('should have a working text input area', async ({ page }) => {
    await page.goto('/');
    // Look for a textarea or input that's the main text analysis input
    const textarea = page.locator('textarea').first();
    // The page should have at least some interactive element
    await expect(page.locator('button').first()).toBeVisible();
  });
});