import { test, expect, type Page } from '@playwright/test';
import { destinations } from '../../src/destinations.ts';

const carousel = (page: Page) => page.locator('[data-explore-carousel]');
const thumbnail = (page: Page, index: number) => carousel(page).getByRole('button', { name: `Show ${destinations[index].title}`, exact: true });

async function expectDestination(page: Page, index: number): Promise<void> {
  const root = carousel(page);
  await expect(root.locator('[data-carousel-count]')).toHaveText(`${String(index + 1).padStart(2, '0')} / 08`);
  await expect(root.locator('[data-carousel-title]')).toHaveText(destinations[index].title);
  await expect(thumbnail(page, index)).toHaveAttribute('aria-current', 'true');
  const active = root.locator('.island-carousel-slide').nth(index);
  await expect(active).toHaveJSProperty('inert', false);
  await expect(active.getByRole('link', { name: /discover this place/i })).toHaveAttribute('href', `/explore-siargao/${destinations[index].slug}`);
  await expect.poll(() => root.locator('.island-carousel-track').evaluate((track, position) => {
    const slides = track.querySelectorAll<HTMLElement>('.island-carousel-slide');
    return Math.abs(track.scrollLeft - (slides[position].offsetLeft - slides[0].offsetLeft));
  }, index)).toBeLessThan(2);
}

test('homepage carousel arrows, photo thumbnails and keyboard controls loop cleanly and open the corresponding guide', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const root = carousel(page);
  await expect(root).toHaveAttribute('role', 'region');
  await expect(root).toHaveAttribute('aria-roledescription', 'carousel');
  await expect(root.locator('.island-carousel-slide')).toHaveCount(8);
  await expectDestination(page, 0);
  const prevBtn = root.getByRole('button', { name: 'Previous destination', exact: true });
  const nextBtn = root.getByRole('button', { name: 'Next destination', exact: true });
  await expect(prevBtn).toBeEnabled();
  await expect(nextBtn).toBeEnabled();

  // Clicking Previous on 01 / 08 wraps to 08 / 08, and Next on 08 / 08 wraps to 01 / 08.
  await prevBtn.click();
  await expectDestination(page, 7);
  await nextBtn.click();
  await expectDestination(page, 0);

  await nextBtn.click();
  await expectDestination(page, 1);
  await thumbnail(page, 4).click();
  await expectDestination(page, 4);
  await expect(root.locator('.island-carousel-slide[inert]')).toHaveCount(7);
  const track = root.locator('.island-carousel-track');
  await track.focus();
  await page.keyboard.press('Home');
  await expectDestination(page, 0);
  await page.keyboard.press('ArrowLeft');
  await expectDestination(page, 7);
  await page.keyboard.press('ArrowRight');
  await expectDestination(page, 0);
  await page.keyboard.press('ArrowRight');
  await expectDestination(page, 1);
  await page.keyboard.press('End');
  await expectDestination(page, 7);
  await expect(nextBtn).toBeEnabled();
  await root.locator('.island-carousel-slide').nth(7).getByRole('link', { name: /discover this place/i }).click();
  await expect(page).toHaveURL('/explore-siargao/general-luna');
  await expect(page.getByRole('heading', { name: 'General Luna', exact: true, level: 1 })).toBeVisible();
});

test('explore carousel auto-plays every 5s, loops 08 -> 01, pauses on hover/manual click, and respects reduced motion', async ({ page }) => {
  const fixedTime = new Date('2026-12-02T12:00:00Z');
  await page.clock.install({ time: fixedTime });
  await page.clock.pauseAt(fixedTime.getTime() + 1000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const root = carousel(page);
  await root.scrollIntoViewIfNeeded();
  await expectDestination(page, 0);

  // Auto-advances after ~5s.
  await page.clock.runFor(5100);
  await expectDestination(page, 1);

  // Hovering pauses auto-play.
  await root.hover();
  await page.clock.runFor(6500);
  await expectDestination(page, 1);

  // Moving pointer away resumes auto-play.
  await page.mouse.move(0, 0);
  await page.clock.runFor(5200);
  await expectDestination(page, 2);

  // Selecting slide 08 / 08 manually pauses gently before resuming and wrapping back to 01 / 08.
  await thumbnail(page, 7).click();
  await expectDestination(page, 7);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0, 0);
  await page.clock.runFor(5100);
  await expectDestination(page, 7);
  await page.clock.runFor(3100);
  await expectDestination(page, 0);
});

test.describe('phone carousel', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('native horizontal scrolling updates the selected destination without page overflow', async ({ page }) => {
    await page.goto('/');
    const root = carousel(page);
    const track = root.locator('.island-carousel-track');
    await root.scrollIntoViewIfNeeded();
    await expectDestination(page, 0);
    await expect(track).toHaveCSS('scroll-snap-type', 'x mandatory');
    await track.evaluate(element => {
      const slides = element.querySelectorAll<HTMLElement>('.island-carousel-slide');
      element.scrollTo({ left: slides[3].offsetLeft - slides[0].offsetLeft, behavior: 'instant' });
    });
    await expectDestination(page, 3);
    await expect(root.locator('.island-carousel-slide').nth(3).locator('.explore-credit')).toContainText('CC BY-SA');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test('reduced-motion navigation remains aligned and disables auto-play', async ({ page }) => {
  const fixedTime = new Date('2026-12-02T12:00:00Z');
  await page.clock.install({ time: fixedTime });
  await page.clock.pauseAt(fixedTime.getTime() + 1000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.goto('/');
  const root = carousel(page);
  await root.scrollIntoViewIfNeeded();
  const track = root.locator('.island-carousel-track');
  await expect(track).toHaveCSS('scroll-behavior', 'auto');
  await page.clock.runFor(11000);
  await expectDestination(page, 0);
  await track.focus();
  await page.keyboard.press('ArrowRight');
  await expectDestination(page, 1);
  await expect(track).toBeFocused();
  await page.setViewportSize({ width: 1920, height: 1000 });
  await expectDestination(page, 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
