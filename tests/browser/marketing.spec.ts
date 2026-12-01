import { test, expect } from '@playwright/test';
import { calculatePricing } from '../../shared/pricing.ts';
import { applyAdjustments } from '../../shared/coupons.ts';
import { DEFAULT_CONFIG } from '../../src/business.ts';

test('one-click theme toggle and labeled globe language selector persist, translate full site including reviews, and fit mobile without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.route('**/api/translate', async route => {
    const body = route.request().postDataJSON() as { target: string; texts: string[] };
    await route.fulfill({ json: { target: body.target, translations: body.texts.map(t => `[${body.target}] ${t}`) } });
  });
  await page.goto('/booking');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.starfield .twinkle').first()).toHaveCSS('animation-name', 'none');

  // Verify no old Appearance dropdown exists; one-click pill toggle switches immediately.
  await expect(page.locator('summary[aria-label=Appearance]')).toHaveCount(0);
  const toggle = page.locator('[data-theme-toggle]');
  await expect(toggle).toContainText('Dark');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(toggle).toContainText('Light');

  // Verify Globe language selector has visible label/code and NO guest-review restriction disclaimer.
  const langSummary = page.locator('summary[aria-label=Language]');
  await expect(langSummary.locator('.globe-icon')).toBeVisible();
  await expect(page.locator('.language-picker')).not.toContainText('Guest reviews keep their original wording');
  await langSummary.click();
  await page.locator('[data-language-select]').selectOption('ar');
  await expect(page.locator('.booking-main')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('[data-i18n=promo]')).toContainText('رمز ترويجي');
  await expect(page.locator('.booking-heading h1')).toContainText('[ar]');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.booking-main')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('full-website translation translates homepage content and guest reviews and restores exact English', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route('**/api/config?reviews=1', route => route.fulfill({
    json: {
      reviews: [{
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Nikki',
        text: 'Had a wonderful stay! Clean and comfortable room.',
        source: 'Airbnb',
        date: '2026-11-28',
        rating: 5,
        scale: 5,
        url: 'https://www.airbnb.com/rooms/1817049407925156122',
        featured: true,
        alt: '',
        cropX: 50,
        cropY: 50,
      }],
    },
  }));
  await page.route('**/api/translate', async route => {
    const body = route.request().postDataJSON() as { target: string; texts: string[] };
    await route.fulfill({ json: { target: body.target, translations: body.texts.map(t => `[ES] ${t}`) } });
  });

  await page.goto('/');
  await expect(page.locator('head link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/icon.svg?v=3');
  await expect(page.locator('head link[rel="icon"][type="image/png"]')).toHaveAttribute('href', '/icon.png?v=3');
  await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png?v=3');
  await expect(page.locator('#reviews .review-quote')).toContainText('Had a wonderful stay!');

  // Switch to Spanish: hero, FAQ, and guest review text all translate.
  await page.locator('summary[aria-label=Language]').click();
  await page.locator('[data-language-select]').selectOption('es');
  await expect(page.locator('[data-language-trigger-label]')).toHaveText('Español');
  await expect(page.locator('.hero-description')).toContainText('[ES]');
  await expect(page.locator('#reviews .review-quote')).toContainText('[ES]');

  // Switch back to English: exact original wording is restored.
  await page.locator('summary[aria-label=Language]').click();
  await page.locator('[data-language-select]').selectOption('en');
  await expect(page.locator('#reviews .review-quote')).toContainText('Had a wonderful stay!');
  await expect(page.locator('#reviews .review-quote')).not.toContainText('[ES]');
});

test('admin Guest Reviews Refresh Reviews Now button triggers sync and updates reviews immediately', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({ json: { authenticated: true, mustChangePassword: false } }));
  await page.route('**/api/admin/workspace?section=reviews', route => route.fulfill({
    json: {
      reviews: [],
      maxImageBytes: 2 * 1024 * 1024,
      imageUploads: false,
    },
  }));
  await page.route('**/api/reviews/sync', async route => {
    const isPost = route.request().method() === 'POST';
    const sync = {
      lastSyncedAt: isPost ? '2026-12-01T04:00:00.000Z' : null,
      busy: false,
      totalImported: isPost ? 1 : 0,
      sources: {
        airbnb: 'https://www.airbnb.com/rooms/1817049407925156122',
        booking: 'https://www.booking.com/hotel/ph/moon-crab-homestay.en-gb.html',
        agoda: 'https://www.agoda.com/moon-crab-homestay/hotel/siargao-island-ph.html',
        facebook: 'https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr',
      },
      platforms: [
        { platform: 'airbnb', source: 'Airbnb', label: 'Airbnb', url: 'https://www.airbnb.com/rooms/1817049407925156122', status: isPost ? 'ok' : 'unconfigured', adapter: isPost ? 'Apify' : 'pending', lastAttempt: isPost ? '2026-12-01T04:00:00.000Z' : null, lastSuccess: isPost ? '2026-12-01T04:00:00.000Z' : null, fetchedCount: isPost ? 1 : 0, importedCount: isPost ? 1 : 0, message: isPost ? 'Imported 1 new review (checked 1).' : 'Ready to sync.' },
        { platform: 'booking', source: 'Booking.com', label: 'Booking.com', url: 'https://www.booking.com/hotel/ph/moon-crab-homestay.en-gb.html', status: isPost ? 'ok' : 'unconfigured', adapter: isPost ? 'Direct HTML/JSON-LD' : 'pending', lastAttempt: null, lastSuccess: null, fetchedCount: 0, importedCount: 0, message: 'Up to date.' },
        { platform: 'agoda', source: 'Agoda', label: 'Agoda', url: 'https://www.agoda.com/moon-crab-homestay/hotel/siargao-island-ph.html', status: isPost ? 'blocked' : 'unconfigured', adapter: 'Direct HTML', lastAttempt: null, lastSuccess: null, fetchedCount: 0, importedCount: 0, message: 'Agoda blocked direct fetch.' },
        { platform: 'facebook', source: 'Facebook', label: 'Facebook', url: 'https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr', status: isPost ? 'blocked' : 'unconfigured', adapter: 'Direct HTML', lastAttempt: null, lastSuccess: null, fetchedCount: 0, importedCount: 0, message: 'Facebook requires Graph API.' },
      ],
      configuredAdapters: { apify: false, facebookGraph: false, scrapingBee: false, scraperApi: false, customFeed: false },
    };
    if (isPost) {
      await route.fulfill({
        json: {
          sync,
          reviews: [{
            id: '99999999-9999-4999-8999-999999999999',
            revision: 'rev-1',
            name: 'Elena',
            text: 'Freshly synced Airbnb review from Siargao!',
            source: 'Airbnb',
            date: '2026-11-30',
            rating: 5,
            scale: 5,
            url: 'https://www.airbnb.com/rooms/1817049407925156122',
            featured: false,
            status: 'Published',
            approved: true,
            notes: 'Synced automatically',
            alt: '',
            cropX: 50,
            cropY: 50,
          }],
        },
      });
    } else {
      await route.fulfill({ json: { sync } });
    }
  });

  await page.goto('/admin/reviews');
  await expect(page.getByRole('button', { name: 'Refresh Reviews Now' })).toBeVisible();
  await expect(page.locator('[data-last-synced]')).toHaveText('Never synced yet');
  await expect(page.locator('[data-sync-platforms] [data-platform]')).toHaveCount(4);

  await page.getByRole('button', { name: 'Refresh Reviews Now' }).click();
  await expect(page.locator('[data-sync-status]')).toContainText('Imported 1 new guest review');
  await expect(page.locator('[data-last-synced]')).not.toHaveText('Never synced yet');
  await expect(page.locator('[data-list]')).toContainText('Elena');
  await expect(page.locator('[data-list]')).toContainText('Freshly synced Airbnb review from Siargao!');
});

test('an applied offer changes the quote and removal restores the server rate', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-19T08:00:00Z'));
  const base = calculatePricing(7, 2);
  await page.route('**/api/config', route => route.fulfill({ json: DEFAULT_CONFIG }));
  await page.route('**/api/availability?*', route => route.fulfill({ json: { configured: true, blockedDates: [] } }));
  await page.route('**/api/quote**', route => {
    const codes = route.request().method() === 'POST' ? route.request().postDataJSON().codes : [];
    return route.fulfill({ json: { pricing: codes.length ? applyAdjustments(base, [{ code: 'ISLAND10', name: 'Island stay', revision: 'v1', discountCents: 80000 }]) : base } });
  });
  await page.goto('/booking');
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: /Dec 1, 2026, available/ }).click();
  await page.getByRole('button', { name: /Dec 8, 2026, available/ }).click();
  await page.getByLabel('Have a promo code?').fill('island10');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.locator('.estimate-persistent')).toContainText('₱7,200');
  await expect(page.locator('.estimate-persistent')).toContainText('₱3,600');
  await page.getByRole('button', { name: 'Remove ISLAND10' }).click();
  await expect(page.locator('.estimate-persistent')).toContainText('₱8,000');
});
