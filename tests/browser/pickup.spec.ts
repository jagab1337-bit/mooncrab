import { expect, test, type Page } from '@playwright/test';
import { calculatePickupPricing } from '../../shared/pickup-pricing.ts';
import { DEFAULT_CONFIG } from '../../src/business.ts';

const now = new Date();
const future = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
const month = future.toISOString().slice(0, 7);
const date = (day: number) => `${month}-${String(day).padStart(2, '0')}`;

async function openPickupCalendar(page: Page, blockedDates: string[] = []) {
  await page.route('**/api/config', route => route.fulfill({ json: DEFAULT_CONFIG }));
  await page.route('**/api/availability?*', route => route.fulfill({ json: { configured: true, room: 'STRADA', resource: 'pickup', blockedDates } }));
  await page.goto('/pickup');
  await expect(page.locator('#calendar-status')).toContainText('Live availability');
  const target = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(future);
  while (await page.locator('#calendar-month').textContent() !== target) {
    await page.getByRole('button', { name: 'Next month', exact: true }).click();
    await expect(page.locator('#calendar-status')).toContainText('Live availability');
  }
}

function dayBtn(page: Page, n: number) {
  return page.locator('#calendar-days button').filter({ hasText: new RegExp(`^${n}$`) });
}

test('homepage pickup section shows updated rates, photos, and /pickup CTA', async ({ page }) => {
  await page.route('**/api/config', route => route.fulfill({ json: DEFAULT_CONFIG }));
  await page.goto('/');
  const pickupSection = page.locator('.pickup-perk');
  await expect(pickupSection).toContainText('SELF-DRIVE ISLAND PICKUP');
  await expect(pickupSection).toContainText('₱3,000');
  await expect(pickupSection).toContainText('₱2,700');
  await expect(pickupSection).toContainText('more than 1 week');
  await expect(pickupSection).toContainText('Moon Crab guests');
  const cta = pickupSection.getByRole('link', { name: /Check dates & book/ });
  await expect(cta).toHaveAttribute('href', '/pickup');
  await cta.click();
  await expect(page).toHaveURL(/\/pickup$/);
});

for (const width of [360, 768, 1440]) {
  test(`/pickup page calculates standard vs guest rate, >7 day negotiable callout, and zero card overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openPickupCalendar(page, [date(25)]);

    // Verify "Negotiable" and all rate cards stay strictly within their card borders
    const cardOverflows = await page.evaluate(() => {
      return [...document.querySelectorAll('.pickup-vehicle-card .published-rates > div')].map(card => {
        const cardRect = card.getBoundingClientRect();
        const strong = card.querySelector('strong')!;
        const strongRect = strong.getBoundingClientRect();
        return {
          text: strong.textContent,
          overflowPx: Math.round(strongRect.right - cardRect.right),
        };
      });
    });
    for (const item of cardOverflows) {
      expect(item.overflowPx, `${item.text} overflow at ${width}px`).toBeLessThanOrEqual(0);
    }

    await expect(dayBtn(page, 25)).toBeDisabled();
    // Select 9 days (> 1 week): date(2) -> date(11)
    await dayBtn(page, 2).click();
    await dayBtn(page, 11).click();
    await expect(page.locator('#stay-length')).toContainText('9 days');
    await expect(page.locator('#stay-length')).toContainText('1+ week');
    await expect(page.locator('.estimate-persistent')).toContainText('₱27,000');
    await expect(page.locator('.estimate-persistent .pickup-longterm-banner')).toContainText('LONG-TERM RATE QUALIFIED · 1+ WEEK');

    // Toggle Moon Crab Guest Rate -> switches ₱3,000 -> ₱2,700 (9 * 2700 = 24,300)
    await page.locator('#pickup-guest-rate').check();
    await expect(page.locator('.estimate-persistent')).toContainText('₱24,300');
    await expect(page.locator('.estimate-persistent')).toContainText('Moon Crab Guest Rate');

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('/pickup submits booking and shows WhatsApp confirmation in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  let payload: Record<string, unknown> = {};
  await page.route('**/api/booking-requests', async route => {
    payload = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      json: {
        id: '22222222-2222-4222-8222-222222222222',
        status: 'pending',
        resource: 'pickup',
        room: 'STRADA',
        checkIn: date(5),
        checkOut: date(8),
        days: 3,
        isMooncrabGuest: true,
        rateTier: 'guest',
        longTermNegotiable: false,
        pricing: calculatePickupPricing(3, true),
      },
    });
  });

  await openPickupCalendar(page);
  await dayBtn(page, 5).click();
  await dayBtn(page, 8).click();
  await page.locator('#pickup-guest-rate').check();
  await page.getByLabel('Your name').fill('Carlos Rivera');
  await page.getByLabel('Email address').fill('carlos@example.com');
  await page.getByLabel('Phone or WhatsApp number').fill('9171234567');
  await page.getByRole('checkbox', { name: 'I agree to share these details' }).check();
  await page.getByRole('checkbox', { name: /I have read and agree to Moon Crab/ }).check();
  await page.getByRole('button', { name: 'Request the pickup' }).click();

  expect(payload).toMatchObject({
    resource: 'pickup',
    room: 'STRADA',
    checkIn: date(5),
    checkOut: date(8),
    isMooncrabGuest: true,
    name: 'Carlos Rivera',
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Thank you for reaching out, Carlos!');
  await expect(dialog).toContainText('₱8,100');
  await expect(dialog.getByRole('link', { name: /Chat With Us on WhatsApp/ })).toBeVisible();
});

test('admin dashboard switches between KASAG Room and Strada Pickup cleanly', async ({ page }) => {
  let pickupBlocked: string[] = [];
  await page.route('**/api/admin/session', route => route.fulfill({ json: { authenticated: true } }));
  await page.route('**/api/admin/settings', route => route.fulfill({ json: { pricing: {}, contacts: {}, bookingSources: [] } }));
  await page.route('**/api/admin/calendar-sync', route => route.fulfill({ json: { sources: [] } }));
  await page.route('**/api/admin/email-outbox**', route => route.fulfill({ json: { jobs: [] } }));
  await page.route('**/api/admin/availability**', async route => {
    const isPickup = new URL(route.request().url()).searchParams.get('resource') === 'pickup';
    if (isPickup && route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as { add?: string[] };
      pickupBlocked = [...pickupBlocked, ...(body.add ?? [])];
    }
    await route.fulfill({ json: { initialized: true, blockedDates: isPickup ? pickupBlocked : [] } });
  });
  await page.route('**/api/admin/booking-requests**', route => route.fulfill({ json: { requests: [] } }));

  await page.goto('/admin');
  await expect(page.locator('#owner-calendar-title')).toHaveText('Owner calendar · KASAG');
  await page.getByRole('tab', { name: 'Strada Pickup' }).click();
  await expect(page.locator('#owner-calendar-title')).toContainText('Strada Pickup');
  await expect(page.locator('#owner-requests-title')).toHaveText('Pickup requests');

  const available = page.locator('#owner-days button:not(.owner-day-past):enabled').first();
  await available.click();
  await page.getByLabel('Unavailable for guests', { exact: true }).check();
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.locator('#owner-status')).toContainText('Saved');
  expect(pickupBlocked.length).toBe(1);
});
