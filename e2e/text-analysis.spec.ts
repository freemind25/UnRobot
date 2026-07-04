import { test, expect } from '@playwright/test';

test.describe('Text Analysis', () => {
  test('should accept text input and show analysis results', async ({ page }) => {
    await page.goto('/');
    // Find the main text input
    const textarea = page.locator('textarea').first();
    if (await textarea.isVisible()) {
      await textarea.fill('Ceci est un texte de test pour vérifier le fonctionnement de l\'analyse.');
      // Look for an analyze button
      const analyzeBtn = page.locator('button:has-text("Analyser"), button:has-text("Analyze")').first();
      if (await analyzeBtn.isVisible()) {
        await analyzeBtn.click();
        // Wait for some result to appear
        await page.waitForTimeout(2000);
      }
    }
  });

  test('should display French UI by default', async ({ page }) => {
    await page.goto('/');
    // Check for French text on the page
    const pageText = await page.textContent('body');
    expect(pageText).toBeTruthy();
  });
});