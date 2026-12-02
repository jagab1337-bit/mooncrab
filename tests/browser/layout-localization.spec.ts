import { expect, test } from '@playwright/test';
import { locales, translation } from '../../shared/locale-data.ts';
import { DEFAULT_CONFIG } from '../../src/business.ts';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/config*', route => route.fulfill({ json: { ...DEFAULT_CONFIG, reviews: [] } }));
  await page.route('**/api/availability?*', route => route.fulfill({ json: { configured: true, room: 'KASAG', blockedDates: [] } }));
  await page.route('**/api/pickup-availability?*', route => route.fulfill({ json: { configured: true, blockedDates: [] } }));
  await page.route('**/api/translate', async route => {
    const body = route.request().postDataJSON() as { target: string; texts: string[] };
    await route.fulfill({ json: { target: body.target, translations: body.texts } });
  });
});

test('sticky header fits without left dead space or right-edge clipping across all 20 languages', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const viewports = [1440, 1280, 1024, 768, 390];
  await page.goto('/');

  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    const results = await page.evaluate((list) => {
      const sel = document.querySelector('[data-language-select]') as HTMLSelectElement;
      const vw = window.innerWidth;
      return list.map(locale => {
        sel.value = locale.code;
        sel.dispatchEvent(new Event('change'));
        const header = document.querySelector('.header-inner') as HTMLElement;
        const brand = document.querySelector('.brand') as HTMLElement;
        const items = Array.from(document.querySelectorAll('.header nav a, .appearance-controls .button, .theme-toggle, .language-trigger, .nav-drawer-trigger'))
          .filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetParent !== null);
        const clipped = items
          .map(el => {
            const r = el.getBoundingClientRect();
            return { text: el.textContent?.trim() || el.className, left: r.left, right: r.right };
          })
          .filter(r => r.right > vw + 0.5 || r.left < -0.5);
        const brandRect = brand.getBoundingClientRect();
        const isRtl = getComputedStyle(header).direction === 'rtl';
        return {
          code: locale.code,
          expectedName: locale.name,
          label: document.querySelector('[data-language-trigger-label]')?.textContent?.trim(),
          scrollOverflow: document.documentElement.scrollWidth > vw,
          leadingGap: isRtl ? vw - brandRect.right : brandRect.left,
          clipped,
        };
      });
    }, locales);

    for (const metrics of results) {
      expect(metrics.label, `${metrics.code} trigger label`).toBe(metrics.expectedName);
      expect(metrics.scrollOverflow, `${metrics.code} @ ${width}px scrollOverflow`).toBe(false);
      expect(metrics.clipped, `${metrics.code} @ ${width}px clipped items`).toEqual([]);
      if (width === 1440) {
        expect(metrics.leadingGap, `${metrics.code} @ ${width}px leading padding`).toBeLessThanOrEqual(40);
      }
    }
  }
});

test('compact nav drawer opens cleanly below 1280px and stays within viewport', async ({ page }) => {
  for (const width of [1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.header nav')).toBeHidden();
    const trigger = page.locator('.nav-drawer-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();
    const panel = page.locator('.nav-drawer-panel');
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.5);
  }
});

test('Filipino Hero card footers stay on a single row and translate Meet KASAG, From, / night, and / day', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mooncrab-language', 'fil'));
  await page.goto('/');

  await expect(page.locator('[data-i18n="meetKasag"]')).toHaveText(translation('fil', 'meetKasag'));
  await expect(page.locator('.hero-art-kasag [data-i18n="viewVideo"]')).toHaveText(translation('fil', 'viewVideo'));
  await expect(page.locator('.hero-art-kasag [data-i18n="perNight"]')).toHaveText('/ gabi');
  await expect(page.locator('.hero-art-island [data-i18n="from"]')).toHaveText('Mula');
  await expect(page.locator('.hero-art-island [data-i18n="perDay"]')).toHaveText('/ araw');

  for (const width of [1440, 1280, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const cardSelector of ['.hero-art-kasag', '.hero-art-island']) {
      const row = await page.evaluate((sel) => {
        const footer = document.querySelector(`${sel} .hero-media-actions`) as HTMLElement;
        const link = footer.querySelector('a:first-child') as HTMLElement;
        const linkSpan = link.querySelector('span') as HTMLElement;
        const pill = footer.querySelector('.hero-rate-pill') as HTMLElement;
        const lr = link.getBoundingClientRect();
        const pr = pill.getBoundingClientRect();
        const fr = footer.getBoundingClientRect();
        return {
          linkMidY: lr.top + lr.height / 2,
          pillMidY: pr.top + pr.height / 2,
          linkRight: lr.right,
          pillLeft: pr.left,
          pillRight: pr.right,
          footerRight: fr.right,
          lineCount: linkSpan.getClientRects().length,
          pillLineCount: pill.getClientRects().length,
        };
      }, cardSelector);
      expect(Math.abs(row.linkMidY - row.pillMidY), `${cardSelector} @ ${width}px single row`).toBeLessThan(6);
      expect(row.pillLeft, `${cardSelector} @ ${width}px gap`).toBeGreaterThanOrEqual(row.linkRight - 1);
      expect(row.pillRight, `${cardSelector} @ ${width}px inside footer`).toBeLessThanOrEqual(row.footerRight + 1);
      expect(row.lineCount, `${cardSelector} @ ${width}px link single line`).toBe(1);
      expect(row.pillLineCount, `${cardSelector} @ ${width}px pill single line`).toBe(1);
    }
  }
});

test('site-wide alignment and zero horizontal overflow across routes in Light and Dark mode, plus animated botanicals on /admin', async ({ page }) => {
  test.setTimeout(60000);
  await page.route('**/api/admin/session', route => route.fulfill({ json: { authenticated: true, mustChangePassword: false } }));
  await page.route('**/api/admin/workspace?*', route => route.fulfill({ json: { calendar: [], bookings: [], blockedDates: [], reviews: [], sources: {}, settings: DEFAULT_CONFIG } }));

  const routes = ['/', '/booking', '/pickup', '/houserules', '/admin'];
  const viewports = [1440, 1280, 1024, 768, 390];

  for (const theme of ['light', 'dark'] as const) {
    await page.addInitScript((t) => localStorage.setItem('mooncrab-theme', t), theme);
    for (const routePath of routes) {
      await page.goto(routePath);
      await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);

      for (const width of viewports) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        expect(overflow, `${routePath} (${theme}) @ ${width}px horizontal overflow`).toBe(false);
      }

      if (routePath === '/admin') {
        const scene = page.locator('.manage-root > .botanical-scene');
        await expect(scene).toBeAttached();
        await expect(scene).toHaveCSS('pointer-events', 'none');
        expect(await scene.locator('.tropical-motif svg').count()).toBeGreaterThanOrEqual(1);
        const layering = await page.evaluate(() => {
          const s = document.querySelector('.manage-root > .botanical-scene') as HTMLElement;
          const panel = document.querySelector('.manage-root > .owner-panel') as HTMLElement;
          return {
            sceneZ: Number(getComputedStyle(s).zIndex) || 0,
            panelZ: Number(getComputedStyle(panel).zIndex) || 0,
            sceneOpacity: Number(getComputedStyle(s).opacity),
          };
        });
        expect(layering.panelZ).toBeGreaterThan(layering.sceneZ);
        expect(layering.sceneOpacity).toBeGreaterThan(0.2);
        expect(layering.sceneOpacity).toBeLessThanOrEqual(0.65);
      }
    }
  }
});
