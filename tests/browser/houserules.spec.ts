import { test, expect } from '@playwright/test';

test('brand palette, animated tropical botanicals, strict /houserules booking-only nav, and full /houserules page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  // 1. Official Moon Crab palette tokens active.
  const tokens = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return {
      cream: s.getPropertyValue('--cream').trim().toLowerCase(),
      cocoa: s.getPropertyValue('--cocoa').trim().toLowerCase(),
      sage: s.getPropertyValue('--sage').trim().toLowerCase(),
      ochre: s.getPropertyValue('--ochre').trim().toLowerCase(),
      sand: s.getPropertyValue('--sand').trim().toLowerCase(),
    };
  });
  expect(tokens).toEqual({
    cream: '#f7eee3',
    cocoa: '#472f29',
    sage: '#839689',
    ochre: '#deb52d',
    sand: '#b7b09e',
  });

  // 2. Generous tropical banana leaf & bird-of-paradise background mounted behind content with pointer-events: none.
  expect(await page.locator('.botanical-scene').count()).toBeGreaterThanOrEqual(6);
  expect(await page.locator('.tropical-motif').count()).toBeGreaterThanOrEqual(30);
  await expect(page.locator('.botanical-scene').first()).toHaveCSS('pointer-events', 'none');
  expect(await page.locator('.bl-half-l').count()).toBeGreaterThanOrEqual(10);
  expect(await page.locator('.bp-petal').count()).toBeGreaterThanOrEqual(15);

  // 3. Strict navigation rule: /houserules is NOT in header navbar or footer links.
  expect(await page.locator('header a[href="/houserules"]').count()).toBe(0);
  expect(await page.locator('footer a[href="/houserules"]').count()).toBe(0);

  // 4. Booking page has the dedicated bottom callout linking to /houserules.
  await page.goto('/booking');
  expect(await page.locator('header a[href="/houserules"]').count()).toBe(0);
  const callout = page.locator('.booking-houserules-callout');
  await expect(callout).toContainText('Please make sure to review our house rules before checking in.');
  const reviewBtn = callout.getByRole('link', { name: /Review House Rules/ });
  await expect(reviewBtn).toHaveAttribute('href', '/houserules');

  // 5. Navigating to /houserules shows all 4 required sections cleanly, edge-to-edge on wide desktop.
  await page.setViewportSize({ width: 1440, height: 900 });
  await reviewBtn.click();
  await expect(page).toHaveURL(/\/houserules$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('House Rules');
  await expect(page.locator('.houserules-subtitle')).toHaveText('Make yourself at home.');
  await expect(page.locator('.houserule-card')).toHaveCount(9);
  await expect(page.locator('#rules')).toContainText('Footwear outside');
  await expect(page.locator('#rules')).toContainText('Bathroom cleanliness');
  await expect(page.locator('#rules')).toContainText('Do not flush toilet paper, tissues, wipes, or any other items—please use the bin instead.');
  await expect(page.locator('#rules')).toContainText('₱1,500 fee');
  await expect(page.locator('#rules')).toContainText('₱500 penalty');
  await expect(page.locator('#checkout')).toContainText('11:00 AM');
  await expect(page.locator('#checkout')).toContainText('₱200 per hour');
  await expect(page.locator('#care-fees')).toContainText('Complimentary weekly housekeeping is provided for long-term stays only (minimum of 2 weeks stay)');
  await expect(page.locator('#care-fees')).toContainText('Extra Cleaning & Deodorizing');
  await expect(page.locator('#care-fees')).toContainText('Linens, Bedding & Soft Furnishings');
  await expect(page.locator('#care-fees')).toContainText('Missing or Broken Items');
  await expect(page.locator('#stay-connected')).toContainText('0962 528 4264 (SMART)');
  await expect(page.locator('#stay-connected')).toContainText('Thank you for making Moon Crab feel like home.');
  expect(await page.locator('.tropical-motif').count()).toBeGreaterThanOrEqual(8);
  const hrSceneBox = await page.locator('.houserules-main > .botanical-scene').boundingBox();
  expect(hrSceneBox).not.toBeNull();
  expect(hrSceneBox!.width).toBeGreaterThanOrEqual(1438);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // 6. Mobile fit (zero overflow) + prefers-reduced-motion disables sway & inner animations.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.tropical-motif svg').first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.bp-petal').first()).toHaveCSS('animation-name', 'none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
