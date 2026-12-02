import { expect, test } from '@playwright/test';
import { DEFAULT_CONFIG } from '../../src/business.ts';
import { PICKUP_FAQS } from '../../shared/seo.ts';

test('SEO metadata, canonicals, JSON-LD, internal links, and robots directives across /, /booking, /pickup, /houserules, and /admin', async ({ page }) => {
  await page.route('**/api/config', route => route.fulfill({ json: DEFAULT_CONFIG }));
  await page.route('**/api/availability?*', route => route.fulfill({ json: { configured: true, room: 'KASAG', blockedDates: [] } }));
  await page.route('**/api/admin/session', route => route.fulfill({ json: { authenticated: false } }));

  // 1. Homepage
  await page.goto('/');
  await expect(page).toHaveTitle(/Moon Crab Siargao/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mooncrabsiargao.com/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
  await expect(page.locator('.hero-art-kasag .hero-video')).toHaveAttribute('preload', 'metadata');
  await expect(page.locator('.hero-art-kasag .hero-video')).toHaveAttribute('poster', '/images/kasag-tour-poster.webp');
  await expect(page.locator('.hero-art-island .hero-video')).toHaveAttribute('preload', 'metadata');
  await expect(page.locator('.hero-art-island .hero-video')).toHaveAttribute('poster', '/videos/kasag-hero-poster.webp');
  const homeLd = JSON.parse((await page.locator('#seo-structured-data').textContent()) || '{}');
  expect(homeLd['@graph'][0]['@type']).toEqual(['Hostel', 'LodgingBusiness']);
  await expect(page.locator('.pickup-perk a[href="/pickup"]')).toBeVisible();

  // 2. Booking page + internal link to /pickup
  await page.goto('/booking');
  await expect(page).toHaveTitle('Book KASAG Private Room in General Luna | Moon Crab Siargao');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mooncrabsiargao.com/booking');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://mooncrabsiargao.com/images/mooncrab-siargao-share-v2.jpg');
  const bookingLd = JSON.parse((await page.locator('#seo-structured-data').textContent()) || '{}');
  expect(bookingLd['@graph'][0]['@type']).toEqual(['Hostel', 'LodgingBusiness']);
  const bookingPickupLink = page.locator('.booking-pickup-perk a[href="/pickup"]');
  await expect(bookingPickupLink).toBeVisible();
  await bookingPickupLink.click();
  await expect(page).toHaveURL(/\/pickup$/);

  // 3. Pickup page: metadata, AutoRental/Car/FAQPage JSON-LD, 5-question accordion, and /booking link
  await expect(page).toHaveTitle('Siargao Pickup & Car Rental | 2023 Mitsubishi Strada GLS — Moon Crab Siargao');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mooncrabsiargao.com/pickup');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://mooncrabsiargao.com/images/pickup-share.jpg');
  await expect(page.locator('h1')).toHaveCount(1);
  const pickupLd = JSON.parse((await page.locator('#seo-structured-data').textContent()) || '{}');
  expect(pickupLd['@graph'].map((item: { '@type': string }) => item['@type'])).toEqual(['AutoRental', 'Car', 'FAQPage']);

  const faqDetails = page.locator('#pickup-faq .faq details');
  await expect(faqDetails).toHaveCount(5);
  for (let i = 0; i < PICKUP_FAQS.length; i++) {
    await expect(faqDetails.nth(i).locator('summary')).toContainText(PICKUP_FAQS[i].question);
  }
  // Toggle 2nd FAQ item open and verify answer is visible
  await faqDetails.nth(1).locator('summary').click();
  await expect(faqDetails.nth(1)).toHaveAttribute('open', '');
  await expect(faqDetails.nth(1)).toContainText('₱3,000/day');
  await expect(page.locator('.pickup-book-room-link[href="/booking"]')).toBeVisible();

  // 4. House Rules & Admin have noindex, nofollow
  await page.goto('/houserules');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');

  await page.goto('/admin');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [360, 1440]) {
    test(`/pickup FAQ & layout render cleanly in ${scheme} mode at ${width}px with zero overflow`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: scheme });
      await page.route('**/api/config', route => route.fulfill({ json: DEFAULT_CONFIG }));
      await page.route('**/api/availability?*', route => route.fulfill({ json: { configured: true, room: 'STRADA', resource: 'pickup', blockedDates: [] } }));
      await page.goto('/pickup');
      await expect(page.locator('#pickup-faq')).toBeVisible();
      await expect(page.locator('#pickup-faq .faq details')).toHaveCount(5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
