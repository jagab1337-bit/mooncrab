import { expect, test } from '@playwright/test';

for (const width of [360, 768, 1280, 1440]) {
  test(`both side-by-side Hero video cards (KASAG tour + Island Strada) autoplay silently at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');

    const kasagCard = page.locator('.hero-art-kasag');
    const islandCard = page.locator('.hero-art-island');
    await expect(kasagCard).toBeVisible();
    await expect(islandCard).toBeVisible();

    const kasagBox = await kasagCard.boundingBox();
    const islandBox = await islandCard.boundingBox();
    expect(Math.abs(kasagBox!.y - islandBox!.y)).toBeLessThan(2);
    expect(Math.abs(kasagBox!.width - islandBox!.width)).toBeLessThan(2);
    expect(Math.abs(kasagBox!.height - islandBox!.height)).toBeLessThan(2);

    const videos = page.locator('.hero-video');
    await expect(videos).toHaveCount(2);
    await expect(videos.nth(0)).toHaveAttribute('data-video-hdr', '/videos/kasag-tour-hdr.mp4');
    await expect(videos.nth(0)).toHaveAttribute('data-video-sdr', '/videos/kasag-tour.mp4');
    await expect(videos.nth(1)).toHaveAttribute('data-video-hdr', '/videos/kasag-hero-hdr.mp4');
    await expect(videos.nth(1)).toHaveAttribute('data-video-sdr', '/videos/kasag-hero-sdr.mp4');

    for (let i = 0; i < 2; i++) {
      const video = videos.nth(i);
      const card = video.locator('xpath=ancestor::figure[contains(@class,"hero-art")]');
      await expect(video).toHaveJSProperty('muted', true);
      await expect(video).toHaveJSProperty('playsInline', true);
      await expect(video).toHaveJSProperty('loop', true);
      await expect(video).toHaveAttribute('preload', 'metadata');
      await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
      await expect(video).toHaveJSProperty('paused', false);
      await expect(video).toHaveJSProperty('controls', false);
      await expect(video).toHaveCSS('opacity', '1');
      await expect(video).toHaveCSS('filter', 'none');
      await expect(video).toHaveCSS('mix-blend-mode', 'normal');
      await expect(card.getByRole('link', { name: 'View full video' })).toBeVisible();
    }

    // Verify Airport Transfer, Tours & Island Days, and Motorbike Rentals route directly to pre-filled WhatsApp
    for (const [selector, phrase] of [
      ['a[data-airport-transfer]', 'airport pickup/drop-off transfer'],
      ['a[data-tours-inquiry]', 'island tours and activities'],
      ['a[data-motorbike-inquiry]', 'motorbike rental'],
    ] as const) {
      const link = page.locator(selector);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
      const href = await link.getAttribute('href');
      expect(href).toContain('https://wa.me/639625284264');
      expect(new URL(href!).searchParams.get('text')).toContain(phrase);
    }
  });
}

test('reduced motion shows posters without loading or shifting either hero video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const videos = page.locator('.hero-video');
  await expect(videos).toHaveCount(2);
  await expect(videos.nth(0)).toHaveAttribute('poster', '/images/kasag-tour-poster.webp');
  await expect(videos.nth(1)).toHaveAttribute('poster', '/videos/kasag-hero-poster.webp');
  const before = await videos.nth(0).boundingBox();
  await expect(videos.nth(0)).not.toHaveAttribute('src', /.+/);
  await expect(videos.nth(1)).not.toHaveAttribute('src', /.+/);
  await expect(videos.nth(0)).toHaveJSProperty('paused', true);
  await expect(videos.nth(1)).toHaveJSProperty('paused', true);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => videos.nth(0).evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  await expect.poll(() => videos.nth(1).evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  expect(await videos.nth(0).boundingBox()).toEqual(before);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(videos.nth(0)).toHaveJSProperty('paused', true);
  await expect(videos.nth(0)).toHaveCSS('opacity', '0');
});

test('View full video opens dialog controls for both KASAG and Island cards and returns to inline playback', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto('/');

  // Test Card 1 (KASAG room tour)
  const kasagVideo = page.locator('.hero-art-kasag .hero-video');
  await expect(kasagVideo).toHaveJSProperty('paused', false);
  const expandKasag = page.locator('.hero-art-kasag').getByRole('link', { name: 'View full video' });
  await expandKasag.click();
  const kasagViewer = page.getByRole('dialog', { name: 'KASAG room tour' });
  await expect(kasagViewer).toBeVisible();
  await expect(kasagViewer.locator('video')).toHaveJSProperty('controls', true);
  await expect(kasagVideo).toHaveJSProperty('paused', true);
  await page.keyboard.press('Escape');
  await expect(kasagViewer).not.toBeVisible();
  await expect(expandKasag).toBeFocused();
  await expect(kasagVideo).toHaveJSProperty('paused', false);

  // Test Card 2 (Island Strada)
  const islandVideo = page.locator('.hero-art-island .hero-video');
  await expect(islandVideo).toHaveJSProperty('paused', false);
  const expandIsland = page.locator('.hero-art-island').getByRole('link', { name: 'View full video' });
  await expandIsland.click();
  const islandViewer = page.getByRole('dialog', { name: 'Siargao in motion' });
  await expect(islandViewer).toBeVisible();
  await expect(islandViewer.locator('video')).toHaveJSProperty('controls', true);
  await expect(islandVideo).toHaveJSProperty('paused', true);
  await page.keyboard.press('Escape');
  await expect(islandViewer).not.toBeVisible();
  await expect(islandVideo).toHaveJSProperty('paused', false);
});
