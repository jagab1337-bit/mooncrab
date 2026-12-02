import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { createReviewHandler } from '../../server/reviews.ts';
import { reviewHeaders, reviewResponse, reviewStorage } from '../review-fixtures.ts';

test('admin publishing updates the live homepage data with no build, including a redacted photo', async ({ page, context }) => {
  test.slow();
  const { options } = reviewStorage();
  const admin = createReviewHandler(true,options);
  const publicReviews = createReviewHandler(false,options);
  await context.route('**/api/admin/session', route => route.fulfill({ json:{authenticated:true,mustChangePassword:false} }));
  await context.route(url => (url.pathname === '/api/admin/workspace' && url.searchParams.get('section') === 'reviews')
    || (url.pathname === '/api/config' && (url.searchParams.has('reviews') || url.searchParams.has('reviewImage'))), async route => {
    const request = route.request();
    const url = new URL(request.url());
    const isAdmin = url.pathname.includes('/admin/');
    const response = reviewResponse();
    const handler = isAdmin ? admin : publicReviews;
    await handler({ method:request.method(), headers:isAdmin ? reviewHeaders : {},
      query:Object.fromEntries(url.searchParams), ...(request.method()==='POST' ? {body:request.postDataJSON()} : {}) }, response);
    const { code, headers, body } = response;
    await route.fulfill(Buffer.isBuffer(body) ? {status:code,headers,body} : {status:code,headers,json:body});
  });

  await page.goto('/admin/reviews');
  await expect(page.getByRole('heading',{name:'Guest Reviews'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Nikki'})).toBeVisible();
  await page.getByRole('button',{name:'Add Review'}).click();
  await page.getByLabel('Guest display name').fill('Sample Guest');
  await page.getByLabel('Review text').fill('A quiet, lovely stay.');
  await page.locator('[data-editor]').getByLabel('Private notes').fill('Internal review note.');
  await page.getByRole('button',{name:'Save draft'}).click();

  const home = await context.newPage();
  await home.setViewportSize({width:390,height:844});
  await home.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await home.goto('/');
  const reviews = home.locator('#reviews');
  await expect(reviews.getByText('Nikki')).toBeVisible();
  await expect(reviews.getByText('Sample Guest')).toHaveCount(0);
  await expect(home.locator('html')).toHaveAttribute('data-theme','dark');
  await home.emulateMedia({colorScheme:'light'});
  await expect(home.locator('html')).toHaveAttribute('data-theme','light');

  const row = page.locator('[data-list] article').filter({hasText:'Sample Guest'});
  await expect(row.getByText('Draft',{exact:true})).toBeVisible();
  await row.getByRole('button',{name:'Edit'}).click();
  const bytes = await sharp({create:{width:1000,height:500,channels:3,background:'#ffd139'}}).png().toBuffer();
  await page.locator('input[type=file]').setInputFiles({name:'review.png',mimeType:'image/png',buffer:bytes});
  await page.getByLabel('Image description').fill('Guest review screenshot');
  await page.getByRole('button',{name:'Redact private details'}).click();
  const canvas = page.locator('.review-redaction-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * .08, box.y + box.height * .08);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .3, box.y + box.height * .26,{steps:4});
  await page.mouse.up();
  await expect(page.getByRole('button',{name:'Undo redaction'})).toBeVisible();
  await page.getByRole('checkbox',{name:'Featured'}).check();
  await page.getByRole('button',{name:'Preview',exact:true}).click();
  await expect(page.locator('.review-admin-preview').getByRole('img',{name:'Guest review screenshot'})).toBeVisible();
  await page.getByRole('checkbox',{name:/I have permission/}).check();
  await page.locator('[data-editor]').getByRole('button',{name:'Publish Review'}).click();
  await expect(row.getByText('Published',{exact:true})).toBeVisible();

  await home.reload();
  const published = reviews.locator('.review-card').first();
  await expect(published.getByText('A quiet, lovely stay.',{exact:false})).toBeVisible();
  await expect(published.getByText('Internal review note.')).toHaveCount(0);
  await expect(published.locator('img')).toHaveCount(0);
  const quoteSize = await published.locator('.review-quote').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  expect(quoteSize).toBeGreaterThanOrEqual(15);
  expect(quoteSize).toBeLessThanOrEqual(16);
  await expect(reviews.getByRole('button',{name:'Next review'})).toBeVisible();
  await reviews.getByRole('button',{name:'Next review'}).click();
  await expect(reviews.getByRole('button',{name:'Previous review'})).toBeEnabled();
  await reviews.getByRole('button',{name:'Previous review'}).click();
  const image = published.getByRole('link',{name:/View original screenshot/});
  await image.click();
  await expect(home.getByRole('dialog')).toBeVisible();
  await expect(home.locator('.photo-viewer-image')).toHaveJSProperty('naturalWidth',1000);
  await home.getByRole('button',{name:'Close photo viewer'}).click();
  expect(await home.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await row.getByRole('button',{name:'Edit'}).click();
  await page.getByLabel('Review text').fill('An updated review excerpt.');
  await page.getByRole('checkbox',{name:/I have permission/}).check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(row.getByText('An updated review excerpt.')).toBeVisible();
  await home.reload();
  await expect(reviews.getByText('An updated review excerpt.',{exact:false})).toBeVisible();

  await row.getByRole('button',{name:'Unpublish'}).click();
  await expect(row.getByText('Hidden',{exact:true})).toBeVisible();
  await home.reload();
  await expect(reviews.getByText('Nikki')).toBeVisible();
  await expect(reviews.getByText('Sample Guest')).toHaveCount(0);
  await row.getByRole('button',{name:'Archive'}).click();
  await expect(row.getByText('Archived',{exact:true})).toBeVisible();
  await row.getByRole('button',{name:'Restore to draft'}).click();
  await expect(row.getByText('Draft',{exact:true})).toBeVisible();
});

test('three-column testimonials enforce identical card anatomy, equal height, line clamping, and no embedded screenshots', async ({ page }) => {
  const sampleImage = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#f4f0e8' } }).webp().toBuffer();
  const mockReviews = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Bea',
      source: 'Airbnb',
      date: '2026-11-28',
      rating: 5,
      scale: 5,
      featured: true,
      url: 'https://www.airbnb.com/rooms/1817049407925156122',
      text: 'Had a nice and comfortable stay! The place was spacious enough for us, clean, and well-maintained. The room was tidy, also had all the essentials we needed, including a kitchen, ref, and other appliances. Hosts were very responsive and friendly too!! Would definitely come back and recommend this place to anyone looking for a comfortable stay.',
      photo: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', width: 800, height: 600 },
      alt: 'Airbnb 5-star review screenshot from Bea',
      cropX: 50,
      cropY: 50,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Nikki',
      source: 'Airbnb',
      date: '',
      rating: 5,
      scale: 5,
      featured: false,
      url: 'https://www.airbnb.com/rooms/1817049407925156122',
      text: 'Had a wonderful stay! The place was clean and comfortable. Kile was incredibly accommodating and communication was excellent from booking until check-out. Everything was smooth and hassle-free.\n\nYou can tell the host put thought and effort into making guests feel welcome. Definitely a great place to stay and I’m happy to be among the first guests to experience it. Looking forward to seeing this Airbnb grow! Highly recommended and thank you Kile I can’t wait to be back 🤍',
      alt: '',
      cropX: 50,
      cropY: 50,
    },
    {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Micah',
      source: 'Airbnb',
      date: '2026-11-29',
      rating: 5,
      scale: 5,
      featured: false,
      url: '',
      text: '',
      photo: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', width: 800, height: 600 },
      alt: 'We had a wonderful 2-night stay in Siargao! The accommodation was clean, cozy, and comfortable.',
      cropX: 50,
      cropY: 50,
    },
  ];
  await page.route('**/api/config?reviews=1', route => route.fulfill({ json: { reviews: mockReviews } }));
  await page.route('**/api/config?reviewImage=*', route => route.fulfill({ status: 200, contentType: 'image/webp', body: sampleImage }));

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  const cards = page.locator('#reviews .review-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.locator('img')).toHaveCount(0);

  // Every card has header, body, footer and equal height with aligned bottoms.
  const metrics = await cards.evaluateAll(elements => elements.map(card => {
    const rect = card.getBoundingClientRect();
    const footer = card.querySelector('.review-footer')!.getBoundingClientRect();
    const quoteStyle = getComputedStyle(card.querySelector('.review-quote')!);
    return {
      height: Math.round(rect.height),
      bottom: Math.round(rect.bottom),
      footerBottom: Math.round(footer.bottom),
      fontSize: parseFloat(quoteStyle.fontSize),
    };
  }));
  expect(metrics[0].height).toBeCloseTo(metrics[1].height, -1);
  expect(metrics[1].height).toBeCloseTo(metrics[2].height, -1);
  expect(Math.abs(metrics[0].footerBottom - metrics[2].footerBottom)).toBeLessThanOrEqual(2);
  for (const m of metrics) {
    expect(m.fontSize).toBeGreaterThanOrEqual(15);
    expect(m.fontSize).toBeLessThanOrEqual(16);
  }

  // Long review (Nikki) shows Read more and expands cleanly.
  const readMore = cards.nth(1).getByRole('button', { name: 'Read more' });
  await expect(readMore).toBeVisible();
  await readMore.click();
  await expect(cards.nth(1).getByRole('button', { name: 'Show less' })).toBeVisible();

  // Clicking "View original screenshot ↗" opens the full screenshot in the lightbox modal.
  await cards.nth(0).getByRole('link', { name: /View original screenshot/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.photo-viewer-image')).toHaveJSProperty('naturalWidth', 800);
  await page.getByRole('button', { name: 'Close photo viewer' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.locator('#reviews .review-dots')).toBeHidden();
});

test('4+ reviews activate adaptive horizontal snap-scroll carousel with looping arrows and pagination dots', async ({ page }) => {
  const mockReviews = [
    { id: '11111111-1111-4111-8111-111111111111', name: 'Maxxine', source: 'Airbnb', date: '2026-11-30', rating: 5, scale: 5, featured: true, url: '', text: 'Spacious, clean, and well-maintained stay.', alt: '', cropX: 50, cropY: 50 },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Nikki', source: 'Airbnb', date: '', rating: 5, scale: 5, featured: false, url: 'https://www.airbnb.com/rooms/1817049407925156122', text: 'Had a wonderful stay! Kile was incredibly accommodating.', alt: '', cropX: 50, cropY: 50 },
    { id: '33333333-3333-4333-8333-333333333333', name: 'Micah', source: 'Airbnb', date: '2026-11-19', rating: 5, scale: 5, featured: false, url: '', text: 'Clean, cozy, and comfortable.', alt: '', cropX: 50, cropY: 50 },
    { id: '44444444-4444-4444-8444-444444444444', name: 'Camille', source: 'Airbnb', date: '2026-12-01', rating: 5, scale: 5, featured: false, url: 'https://www.airbnb.com/rooms/1817049407925156122', text: 'Super peaceful corner of General Luna, loved every morning here!', alt: '', cropX: 50, cropY: 50 },
  ];
  await page.route('**/api/config?reviews=1', route => route.fulfill({ json: { reviews: mockReviews } }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');

  const reviews = page.locator('#reviews');
  await expect(reviews.locator('.review-card')).toHaveCount(4);
  await expect(reviews.getByText('Camille')).toBeAttached();
  await expect(reviews.locator('.review-navigation')).toBeVisible();
  const prevBtn = reviews.getByRole('button', { name: 'Previous review' });
  const nextBtn = reviews.getByRole('button', { name: 'Next review' });
  const dots = reviews.locator('.review-dot');
  await expect(dots).toHaveCount(2);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');
  await expect(prevBtn).toBeEnabled();
  await expect(nextBtn).toBeEnabled();

  // Previous on first stop wraps to last stop; Next on last stop wraps back to first stop.
  await prevBtn.click();
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await nextBtn.click();
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  await dots.nth(1).click();
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(prevBtn).toBeEnabled();
});

test('reviews carousel auto-plays every 5.5s, pauses on hover or Read more, and disables auto-play for reduced motion', async ({ page }) => {
  const fixedTime = new Date('2026-12-02T12:00:00Z');
  await page.clock.install({ time: fixedTime });
  await page.clock.pauseAt(fixedTime);
  const longText = 'Had a wonderful stay! The place was clean and comfortable. Kile was incredibly accommodating and communication was excellent from booking until check-out.\n\nYou can tell the host put thought and effort into making guests feel welcome. Definitely a great place to stay in General Luna and I cannot wait to be back for another surf trip!';
  const mockReviews = [
    { id: '11111111-1111-4111-8111-111111111111', name: 'Maxxine', source: 'Airbnb', date: '2026-11-30', rating: 5, scale: 5, featured: true, url: '', text: longText, alt: '', cropX: 50, cropY: 50 },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Nikki', source: 'Airbnb', date: '', rating: 5, scale: 5, featured: false, url: '', text: 'Warm hospitality and peaceful mornings.', alt: '', cropX: 50, cropY: 50 },
    { id: '33333333-3333-4333-8333-333333333333', name: 'Micah', source: 'Google', date: '2026-11-19', rating: 5, scale: 5, featured: false, url: '', text: 'Clean, cozy, and comfortable.', alt: '', cropX: 50, cropY: 50 },
    { id: '44444444-4444-4444-8444-444444444444', name: 'Camille', source: 'Booking.com', date: '2026-12-01', rating: 9.6, scale: 10, featured: false, url: '', text: 'Super peaceful corner of General Luna, loved every morning here!', alt: '', cropX: 50, cropY: 50 },
  ];
  await page.route('**/api/config?reviews=1', route => route.fulfill({ json: { reviews: mockReviews } }));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');

  const reviews = page.locator('#reviews');
  await reviews.scrollIntoViewIfNeeded();
  const dots = reviews.locator('.review-dot');
  await expect(dots).toHaveCount(2);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  // Auto-advances after ~5.5s and loops back to dot 0 after another ~5.5s.
  await page.clock.runFor(6100);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
  await page.clock.runFor(6100);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  // Clicking "Read more" pauses auto-play.
  await reviews.locator('.review-card').first().getByRole('button', { name: 'Read more' }).click();
  await expect(reviews.locator('.review-card').first().getByRole('button', { name: 'Show less' })).toBeVisible();
  await page.clock.runFor(7000);
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true');

  // Collapsing and moving pointer/focus away resumes auto-play.
  await reviews.locator('.review-card').first().getByRole('button', { name: 'Show less' }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0, 0);
  await page.clock.runFor(6100);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');

  // Reduced motion disables auto-play.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(10000);
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true');
});

test('compact contact card sits in the sidebar on /booking and /pickup without bookings@ email', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  for (const path of ['/booking', '/pickup'] as const) {
    await page.goto(path);
    const sidebarCard = page.locator('.booking-sidebar .contact-card');
    await expect(sidebarCard).toBeVisible();
    await expect(sidebarCard.getByRole('heading', { name: 'Have questions? Reach us directly' })).toBeVisible();
    const waHref = await sidebarCard.locator('.contact-whatsapp').getAttribute('href');
    expect(waHref).toContain('https://wa.me/');
    expect(waHref).toContain(path === '/booking' ? 'KASAG' : 'Strada');
    await expect(sidebarCard.getByText('+63 962 528 4264')).toBeVisible();
    await expect(sidebarCard.getByText('greetings@mooncrabsiargao.com')).toBeVisible();
    await expect(sidebarCard.getByText('Instagram')).toBeVisible();
    await expect(sidebarCard.getByText('Facebook')).toBeVisible();
    await expect(sidebarCard.getByText('bookings@mooncrabsiargao.com')).toHaveCount(0);

    // Card width matches sibling .booking-room width inside the left sidebar.
    const [roomBox, contactBox] = await Promise.all([
      page.locator('.booking-sidebar .booking-room').boundingBox(),
      sidebarCard.boundingBox(),
    ]);
    expect(roomBox).toBeTruthy();
    expect(contactBox).toBeTruthy();
    expect(Math.abs(roomBox!.width - contactBox!.width)).toBeLessThanOrEqual(2);
    expect(contactBox!.y).toBeGreaterThanOrEqual(roomBox!.y + roomBox!.height);
  }
});
