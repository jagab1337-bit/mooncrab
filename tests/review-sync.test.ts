import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApifyActorInput,
  createReviewSyncHandler,
  extractReviewsFromHtml,
  loadSyncSources,
  mapApifyItems,
  MAX_APIFY_REVIEWS_PER_PLATFORM,
  shouldAutoPublishRating,
  validatePlatformUrl,
} from '../server/review-sync.ts';
import { createReviewHandler, initialReview } from '../server/reviews.ts';
import { createTranslateHandler } from '../server/translate.ts';
import { reviewHeaders, reviewResponse, reviewStorage } from './review-fixtures.ts';
import type { ApiRequest } from '../server/availability.ts';
import { DEFAULT_REVIEW_SYNC_SOURCES, type ReviewRecord, type ReviewSyncSummary } from '../shared/reviews.ts';

function fakeRes() {
  const r = reviewResponse();
  return r;
}

test('review sync rejects unauthenticated requests and allows valid CRON_SECRET', async () => {
  const { options } = reviewStorage();
  const env = { ...options.env, CRON_SECRET: 'cron-secret-123456' };
  const handler = createReviewSyncHandler({
    ...options,
    env,
    fetcher: async (input) => {
      const url = String(input);
      if (url.includes('airbnb.com')) {
        return new Response(`<script type="application/ld+json">${JSON.stringify({
          '@type': 'Review',
          author: { name: 'Elena' },
          reviewBody: 'Peaceful corner in General Luna with super kind hosts.',
          reviewRating: { ratingValue: 5, bestRating: 5 },
          datePublished: '2026-11-25',
        })}</script>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      if (url.includes('booking.com')) {
        return new Response(`<div data-testid="review-card"><div data-testid="review-avatar"><div>Marco</div></div><div data-testid="review-score">9.5</div><div data-testid="review-date">Reviewed: 2026-11-26</div><div data-testid="review-positive-text">Clean room and hot shower.</div></div>`, { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      if (url.includes('agoda.com')) {
        return new Response('<html><title>Access Denied</title>captcha</html>', { status: 403 });
      }
      return new Response('<html>Log in to Facebook</html>', { status: 403 });
    },
  });

  const unauthRes = fakeRes();
  await handler({ method: 'GET', headers: {} } as ApiRequest, unauthRes);
  assert.equal(unauthRes.code, 401);

  const cronRes = fakeRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-123456' } } as ApiRequest, cronRes);
  assert.equal(cronRes.code, 200);
  const payload = cronRes.body as { ok: boolean; totalImported: number; platforms: Array<{ platform: string; status: string; importedCount: number }> };
  assert.equal(payload.ok, true);
  assert.equal(payload.totalImported, 2);
  assert.equal(payload.platforms.find(p => p.platform === 'airbnb')?.importedCount, 1);
  assert.equal(payload.platforms.find(p => p.platform === 'booking')?.importedCount, 1);
  assert.equal(payload.platforms.find(p => p.platform === 'google')?.status, 'blocked');
  assert.equal(payload.platforms.find(p => p.platform === 'agoda')?.status, 'blocked');
  assert.equal(payload.platforms.find(p => p.platform === 'facebook')?.status, 'blocked');
  assert.equal(payload.platforms.find(p => p.platform === 'tripadvisor')?.status, 'unconfigured');
  assert.equal(payload.platforms.find(p => p.platform === 'tripcom')?.status, 'unconfigured');
  assert.equal(payload.platforms.find(p => p.platform === 'traveloka')?.status, 'unconfigured');

  // Re-running sync deduplicates previously imported reviews.
  const cronRes2 = fakeRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-123456' } } as ApiRequest, cronRes2);
  assert.equal(cronRes2.code, 200);
  assert.equal((cronRes2.body as { totalImported: number }).totalImported, 0);
});

test('dedicated /api/cron/sync-reviews route enforces GET and strict CRON_SECRET auth', async () => {
  const { options } = reviewStorage();
  const env = { ...options.env, CRON_SECRET: 'super-secret-cron-token', APIFY_API_TOKEN: 'apify_test_token' };
  const handler = createReviewSyncHandler({
    ...options,
    env,
    fetcher: async () => new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  });

  // Reject missing auth
  const noAuth = fakeRes();
  await handler({ method: 'GET', query: { cron: '1' }, headers: {} } as ApiRequest, noAuth);
  assert.equal(noAuth.code, 401);

  // Reject wrong secret
  const wrongSecret = fakeRes();
  await handler({ method: 'GET', query: { cron: '1' }, headers: { authorization: 'Bearer wrong-token' } } as ApiRequest, wrongSecret);
  assert.equal(wrongSecret.code, 401);

  // Reject admin token on cron-only route without CRON_SECRET
  const adminTokenRes = fakeRes();
  await handler({ method: 'GET', query: { cron: '1' }, headers: reviewHeaders } as ApiRequest, adminTokenRes);
  assert.equal(adminTokenRes.code, 401);

  // Reject POST even with valid CRON_SECRET
  const postRes = fakeRes();
  await handler({ method: 'POST', query: { cron: '1' }, headers: { authorization: 'Bearer super-secret-cron-token' } } as ApiRequest, postRes);
  assert.equal(postRes.code, 405);
  assert.equal(postRes.headers.Allow, 'GET');

  // Accept GET with valid CRON_SECRET
  const okRes = fakeRes();
  await handler({ method: 'GET', query: { cron: '1' }, headers: { authorization: 'Bearer super-secret-cron-token' } } as ApiRequest, okRes);
  assert.equal(okRes.code, 200);
  assert.equal((okRes.body as { ok: boolean }).ok, true);
});

test('Apify sync calls configured actors capped at 20, skips unconfigured platforms, auto-publishes 4-5 stars, and drafts lower ratings', async () => {
  const { options } = reviewStorage();
  const env = {
    ...options.env,
    APIFY_API_TOKEN: 'apify_live_test_key',
    CRON_SECRET: 'cron-secret-apify',
  };
  const apifyCalls: Array<{ actor: string; url: string; auth: string | null; body: Record<string, unknown> }> = [];

  const handler = createReviewSyncHandler({
    ...options,
    env,
    fetcher: async (input, init) => {
      const url = String(input);
      assert.ok(url.startsWith('https://api.apify.com/v2/acts/'), `Unexpected non-Apify URL: ${url}`);
      const parsed = new URL(url);
      assert.equal(parsed.searchParams.get('limit'), String(MAX_APIFY_REVIEWS_PER_PLATFORM));
      const actor = decodeURIComponent(parsed.pathname.split('/')[3]);
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      apifyCalls.push({ actor, url, auth: headers.get('authorization'), body });

      if (actor === 'tri_angle~airbnb-reviews-scraper') {
        assert.equal(body.maxReviews, 20);
        return new Response(JSON.stringify([
          // Duplicate of existing manual Nikki review (slightly different name + straight apostrophe)
          {
            id: 'ab-nikki-dup',
            comments: initialReview.text.replace(/’/g, "'").replace('🤍', ''),
            rating: 5,
            createdAt: '2026-11-15T10:00:00Z',
            reviewer: { firstName: 'Nikki Santos' },
          },
          // New 5-star review -> Published
          {
            id: 'ab-new-5',
            comments: 'Spotless room and super responsive host in General Luna!',
            rating: 5,
            createdAt: '2026-11-28T10:00:00Z',
            reviewer: { firstName: 'Camille' },
          },
          // New 3-star review -> Draft
          {
            id: 'ab-new-3',
            comments: 'Nice room overall, though the road outside had brief daytime construction.',
            rating: 3,
            createdAt: '2026-11-27T10:00:00Z',
            reviewer: { firstName: 'Noah' },
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (actor === 'compass~google-maps-reviews-scraper') {
        assert.equal(body.maxReviews, 20);
        assert.equal(body.reviewsSort, 'newest');
        assert.equal(body.personalData, true);
        assert.deepEqual(body.startUrls, [{ url: DEFAULT_REVIEW_SYNC_SOURCES.google }]);
        return new Response(JSON.stringify([
          {
            reviewId: 'gm-101',
            title: 'MoonCrab Siargao',
            name: 'Daniel Reyes',
            text: 'Super peaceful stay close to General Luna cafes.',
            textTranslated: null,
            stars: 4,
            publishedAtDate: '2026-11-29T08:00:00.000Z',
            reviewUrl: 'https://www.google.com/maps/reviews/data=!4m8!14m7!1m6!2m5!1sgm-101',
          },
          {
            reviewId: 'gm-102',
            title: 'MoonCrab Siargao',
            name: 'Star Only Guest',
            text: null,
            textTranslated: null,
            stars: 5,
            publishedAtDate: '2026-11-29T08:00:00.000Z',
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (actor === 'voyager~booking-reviews-scraper') {
        assert.equal(body.maxReviewsPerHotel, 20);
        return new Response(JSON.stringify([
          {
            id: 'bk-201',
            userName: 'Lukas',
            rating: 9.2,
            Liked: 'Super clean homestay and fast Wi-Fi.',
            Disliked: '',
            reviewDate: '2026-11-26T00:00:00Z',
          },
          {
            id: 'bk-202',
            userName: 'Jonas',
            rating: 6.5,
            likedText: 'Friendly host.',
            dislikedText: 'Wi-Fi dipped briefly during a storm.',
            reviewDate: '2026-11-25T00:00:00Z',
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (actor === 'apify~facebook-reviews-scraper') {
        assert.equal(body.resultsLimit, 20);
        return new Response(JSON.stringify([
          {
            feedbackId: 'fb-301',
            user: { name: 'Mikaela Tan' },
            text: 'Felt right at home at Moon Crab Siargao!',
            isRecommended: true,
            date: '2026-11-24T12:00:00Z',
          },
          {
            feedbackId: 'fb-302',
            user: { name: 'Critique Guest' },
            text: 'Could use more hangers in the closet.',
            isRecommended: false,
            date: '2026-11-23T12:00:00Z',
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (actor === 'knagymate~fast-agoda-reviews-scraper') {
        assert.equal(body.maxReviewsPerHotel, 20);
        assert.equal(body.hotelUrl, 'https://www.agoda.com/moon-crab-homestay/hotel/siargao-island-ph.html');
        return new Response(JSON.stringify([
          {
            hotelReviewId: 554433,
            reviewerName: 'Hannah',
            reviewComments: 'Quiet corner of General Luna with comfy bed.',
            rating: 8.4,
            reviewDate: '2026-11-22T00:00:00Z',
          },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      throw new Error(`Unexpected actor called: ${actor}`);
    },
  });

  // Trigger via Admin manual refresh ("Refresh Reviews Now")
  const manualRes = fakeRes();
  await handler({ method: 'POST', headers: reviewHeaders, body: { action: 'sync' } } as ApiRequest, manualRes);
  assert.equal(manualRes.code, 200);

  // Only the 5 configured platforms should call Apify; Tripadvisor/Trip.com/Traveloka have no URL and are skipped
  assert.equal(apifyCalls.length, 5);
  assert.ok(apifyCalls.every(c => c.auth === 'Bearer apify_live_test_key'));
  assert.deepEqual(
    apifyCalls.map(c => c.actor).sort(),
    [
      'apify~facebook-reviews-scraper',
      'compass~google-maps-reviews-scraper',
      'knagymate~fast-agoda-reviews-scraper',
      'tri_angle~airbnb-reviews-scraper',
      'voyager~booking-reviews-scraper',
    ],
  );

  const { sync, reviews } = manualRes.body as { sync: ReviewSyncSummary; reviews: ReviewRecord[] };
  // 8 new reviews total (Camille 5★, Noah 3★, Daniel 4★, Lukas 9.2/10, Jonas 6.5/10, Mikaela rec, Critique !rec, Hannah 8.4/10)
  // Nikki duplicate and star-only Google review must be skipped
  assert.equal(sync.totalImported, 8);
  assert.equal(sync.publishedCount, 5);
  assert.equal(sync.draftCount, 3);
  assert.equal(reviews.filter(r => r.name.startsWith('Nikki')).length, 1);

  const byName = (name: string) => reviews.find(r => r.name === name)!;
  assert.equal(byName('Camille').status, 'Published');
  assert.equal(byName('Camille').approved, true);
  assert.equal(byName('Daniel Reyes').status, 'Published');
  assert.equal(byName('Daniel Reyes').source, 'Google');
  assert.equal(byName('Lukas').status, 'Published');
  assert.equal(byName('Mikaela Tan').status, 'Published');
  assert.equal(byName('Hannah').status, 'Published');

  assert.equal(byName('Noah').status, 'Draft');
  assert.equal(byName('Noah').approved, false);
  assert.equal(byName('Jonas').status, 'Draft');
  assert.equal(byName('Jonas').approved, false);
  assert.equal(byName('Critique Guest').status, 'Draft');
  assert.equal(byName('Critique Guest').approved, false);

  // Public reviews endpoint only exposes Published reviews (1 seed + 5 auto-published = 6)
  const publicHandler = createReviewHandler(false, options);
  const pubRes = fakeRes();
  await publicHandler({ method: 'GET', headers: {} } as ApiRequest, pubRes);
  assert.equal(pubRes.code, 200);
  const publicReviews = (pubRes.body as { reviews: Array<{ name: string }> }).reviews;
  assert.equal(publicReviews.length, 6);
  assert.ok(!publicReviews.some(r => ['Noah', 'Jonas', 'Critique Guest'].includes(r.name)));

  // Re-running sync deduplicates all 8 newly synced reviews cleanly
  const secondRes = fakeRes();
  await handler({ method: 'POST', headers: reviewHeaders, body: { action: 'sync' } } as ApiRequest, secondRes);
  assert.equal(secondRes.code, 200);
  assert.equal((secondRes.body as { sync: ReviewSyncSummary }).sync.totalImported, 0);
});

test('Apify parallel sync isolates per-platform failures via Promise.allSettled and supports optional channels when configured', async () => {
  const { options } = reviewStorage();
  const env = {
    ...options.env,
    APIFY_API_TOKEN: 'apify_token_optional',
    REVIEWS_TRIPADVISOR_URL: 'https://www.tripadvisor.com/Hotel_Review-g676684-d123456-Reviews-Moon_Crab_Siargao.html',
    REVIEWS_TRIPCOM_URL: 'https://www.trip.com/hotels/general-luna-hotel-detail-123456/moon-crab-siargao/',
    REVIEWS_TRAVELOKA_URL: 'https://www.traveloka.com/en-ph/hotel/philippines/moon-crab-siargao-123456',
  };

  const handler = createReviewSyncHandler({
    ...options,
    env,
    fetcher: async (input) => {
      const url = String(input);
      if (url.includes('maps.app.goo.gl')) return new Response(null, { status: 404 });
      if (url.includes('voyager~booking-reviews-scraper')) {
        return new Response('rate limit', { status: 502 });
      }
      if (url.includes('apify~facebook-reviews-scraper')) {
        throw new Error('socket_hang_up');
      }
      if (url.includes('maxcopell~tripadvisor-reviews')) {
        return new Response(JSON.stringify([
          { id: 'ta-1', user: { name: 'Sophie' }, text: 'Warm hosts and serene tropical vibe!', rating: 5, publishedDate: '2026-11-20' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('knagymate~trip-com-reviews-scraper')) {
        return new Response(JSON.stringify([
          { reviewId: 'tc-1', userNickName: 'Kenji', content: 'Clean room and smooth check-in.', rating: 9.0, createTime: '2026-11-21' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (url.includes('knagymate~traveloka-reviews-scraper')) {
        return new Response(JSON.stringify([
          { reviewId: 'tv-1', reviewerName: 'Ayu', reviewText: 'Cozy homestay with friendly staff.', score: 8.6, timestamp: '2026-11-22' },
        ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });

  const res = fakeRes();
  await handler({ method: 'POST', headers: reviewHeaders, body: { action: 'sync' } } as ApiRequest, res);
  assert.equal(res.code, 200);
  const { sync } = res.body as { sync: ReviewSyncSummary };

  assert.equal(sync.totalImported, 3);
  assert.equal(sync.platforms.find(p => p.platform === 'airbnb')?.status, 'error');
  assert.match(sync.platforms.find(p => p.platform === 'airbnb')?.message ?? '', /returned 0 items/i);
  assert.equal(sync.platforms.find(p => p.platform === 'booking')?.status, 'error');
  assert.match(sync.platforms.find(p => p.platform === 'booking')?.message ?? '', /apify_http_502/);
  assert.equal(sync.platforms.find(p => p.platform === 'facebook')?.status, 'error');
  assert.match(sync.platforms.find(p => p.platform === 'facebook')?.message ?? '', /socket_hang_up/);
  assert.equal(sync.platforms.find(p => p.platform === 'tripadvisor')?.status, 'ok');
  assert.equal(sync.platforms.find(p => p.platform === 'tripadvisor')?.importedCount, 1);
  assert.equal(sync.platforms.find(p => p.platform === 'tripcom')?.importedCount, 1);
  assert.equal(sync.platforms.find(p => p.platform === 'traveloka')?.importedCount, 1);
});

test('loadSyncSources backfills missing, blank, or legacy shortlink google URLs from Redis and preserves canonical URL', async () => {
  const { options, values } = reviewStorage();
  const cmd = options.command!;

  // Case 1: Redis saved prior to Google Maps support (no `google` key)
  values.set('mooncrab:reviews:sync-config:v1', JSON.stringify({
    airbnb: 'https://www.airbnb.com/rooms/1817049407925156122',
    booking: 'https://www.booking.com/hotel/ph/moon-crab-homestay.en-gb.html',
  }));
  const backfilledMissing = await loadSyncSources(cmd, options.env ?? {});
  assert.equal(backfilledMissing.google, DEFAULT_REVIEW_SYNC_SOURCES.google);

  // Case 2: Redis has blank `google: ""`
  values.set('mooncrab:reviews:sync-config:v1', JSON.stringify({
    airbnb: 'https://www.airbnb.com/rooms/1817049407925156122',
    google: '',
  }));
  const backfilledBlank = await loadSyncSources(cmd, options.env ?? {});
  assert.equal(backfilledBlank.google, DEFAULT_REVIEW_SYNC_SOURCES.google);

  // Case 3: Redis has legacy shortlink `https://maps.app.goo.gl/RwCRdtYfqmGDei1e8`
  values.set('mooncrab:reviews:sync-config:v1', JSON.stringify({
    google: 'https://maps.app.goo.gl/RwCRdtYfqmGDei1e8',
  }));
  const upgradedShortlink = await loadSyncSources(cmd, options.env ?? {});
  assert.equal(upgradedShortlink.google, DEFAULT_REVIEW_SYNC_SOURCES.google);

  // Google Maps mapping ignores `title` (place name) when text/textTranslated are empty, and prefers textTranslated if text is null.
  const mappedGoogle = mapApifyItems([
    {
      reviewId: 'gm-trans',
      title: 'MoonCrab Siargao',
      name: 'Kenji',
      text: null,
      textTranslated: 'Peaceful place near General Luna.',
      stars: 5,
      publishedAtDate: '2026-11-30T09:00:00Z',
      reviewUrl: 'https://www.google.com/maps/reviews/data=!4m8!14m7!1m6!2m5!1sgm-trans',
    },
    {
      reviewId: 'gm-notext',
      title: 'MoonCrab Siargao',
      name: 'Silent Rater',
      text: null,
      textTranslated: null,
      stars: 5,
    },
  ], 'google');
  assert.equal(mappedGoogle.length, 1);
  assert.equal(mappedGoogle[0].name, 'Kenji');
  assert.equal(mappedGoogle[0].text, 'Peaceful place near General Luna.');
  assert.equal(mappedGoogle[0].externalId, 'google:gm-trans');
  assert.equal(mappedGoogle[0].rating, 5);
  assert.equal(mappedGoogle[0].url, 'https://www.google.com/maps/reviews/data=!4m8!14m7!1m6!2m5!1sgm-trans');
});

test('mapApifyItems enforces 20-review cap and shouldAutoPublishRating enforces 4-star threshold across 5- and 10-point scales', () => {
  const oversized = Array.from({ length: 35 }, (_, idx) => ({
    id: `r-${idx}`,
    reviewer: { firstName: `Guest ${idx}` },
    comments: `Review body number ${idx} for Moon Crab Siargao.`,
    rating: 5,
  }));
  const mapped = mapApifyItems(oversized, 'airbnb');
  assert.equal(mapped.length, MAX_APIFY_REVIEWS_PER_PLATFORM);
  assert.equal(buildApifyActorInput('airbnb', 'https://www.airbnb.com/rooms/1').maxReviews, 20);
  assert.equal(buildApifyActorInput('google', 'https://maps.app.goo.gl/abc').maxReviews, 20);
  assert.equal(buildApifyActorInput('booking', 'https://www.booking.com/hotel/ph/x.html').maxReviewsPerHotel, 20);
  assert.equal(buildApifyActorInput('facebook', 'https://www.facebook.com/x').resultsLimit, 20);
  assert.equal(buildApifyActorInput('agoda', 'https://www.agoda.com/x').maxReviewsPerHotel, 20);
  assert.equal(buildApifyActorInput('tripadvisor', 'https://www.tripadvisor.com/x').maxReviews, 20);
  assert.equal(buildApifyActorInput('tripcom', 'https://www.trip.com/hotels/x').maxReviews, 20);
  assert.equal(buildApifyActorInput('traveloka', 'https://www.traveloka.com/x').maxReviewsPerPage, 20);

  assert.equal(shouldAutoPublishRating(5, 5), true);
  assert.equal(shouldAutoPublishRating(4, 5), true);
  assert.equal(shouldAutoPublishRating(3.9, 5), false);
  assert.equal(shouldAutoPublishRating(3, 5), false);
  assert.equal(shouldAutoPublishRating(10, 10), true);
  assert.equal(shouldAutoPublishRating(8, 10), true);
  assert.equal(shouldAutoPublishRating(7.9, 10), false);
  assert.equal(shouldAutoPublishRating(null, 5), false);
});

test('review sync config updates persist validated URLs and reject arbitrary hosts', async () => {
  const { options } = reviewStorage();
  const handler = createReviewSyncHandler(options);

  const badRes = fakeRes();
  await handler({
    method: 'POST',
    headers: reviewHeaders,
    body: { action: 'config', sources: { agoda: 'https://evil.example.com/steal' } },
  } as ApiRequest, badRes);
  assert.equal(badRes.code, 400);

  const okRes = fakeRes();
  await handler({
    method: 'POST',
    headers: reviewHeaders,
    body: {
      action: 'config',
      sources: {
        airbnb: 'https://www.airbnb.com/rooms/1817049407925156122?source_impression_id=abc',
        google: 'https://maps.app.goo.gl/RwCRdtYfqmGDei1e8',
        agoda: 'https://www.agoda.com/moon-crab-homestay-kasag/hotel/siargao-island-ph.html',
        tripadvisor: 'https://www.tripadvisor.com/Hotel_Review-g676684-d123-Reviews-Moon_Crab.html',
        tripcom: 'https://www.trip.com/hotels/detail-123/moon-crab/',
        traveloka: 'https://www.traveloka.com/en-ph/hotel/philippines/moon-crab-123',
      },
    },
  } as ApiRequest, okRes);
  assert.equal(okRes.code, 200);
  const body = okRes.body as { sync: { sources: Record<string, string> } };
  assert.equal(body.sync.sources.airbnb, 'https://www.airbnb.com/rooms/1817049407925156122');
  assert.equal(body.sync.sources.google, DEFAULT_REVIEW_SYNC_SOURCES.google);
  assert.equal(body.sync.sources.agoda, 'https://www.agoda.com/moon-crab-homestay-kasag/hotel/siargao-island-ph.html');
  assert.equal(body.sync.sources.tripadvisor, 'https://www.tripadvisor.com/Hotel_Review-g676684-d123-Reviews-Moon_Crab.html');
  assert.equal(body.sync.sources.tripcom, 'https://www.trip.com/hotels/detail-123/moon-crab/');
  assert.equal(body.sync.sources.traveloka, 'https://www.traveloka.com/en-ph/hotel/philippines/moon-crab-123');
  assert.equal(validatePlatformUrl('booking', 'http://booking.com/hotel/ph/x'), null);
  assert.equal(validatePlatformUrl('tripadvisor', 'https://evil.invalid/tripadvisor'), null);
  assert.equal(
    validatePlatformUrl('google', 'https://www.google.com/maps/place/MoonCrab+Siargao/@9.79,126.15,17z?entry=tts&g_ep=abc&skid=123'),
    'https://www.google.com/maps/place/MoonCrab+Siargao/@9.79,126.15,17z',
  );
});

test('HTML review extraction handles Agoda embedded payloads cleanly', () => {
  const html = `{"reviewComments":"Lovely homestay near General Luna!","reviewerInfo":{"displayMemberName":"Sora"}}`;
  const extracted = extractReviewsFromHtml(html, 'agoda');
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].name, 'Sora');
  assert.equal(extracted[0].text, 'Lovely homestay near General Luna!');
});

test('Airbnb JS-only review shell reports blocked instead of misleading ok status', async () => {
  const { options } = reviewStorage();
  const env = { ...options.env, CRON_SECRET: 'cron-secret-123456' };
  const handler = createReviewSyncHandler({
    ...options,
    env,
    fetcher: async (input) => {
      const url = String(input);
      if (url.includes('airbnb.com')) {
        return new Response('<html><script id="data-deferred-state">{"__typename":"StayPdpReviewsSection","reviewCount":4}</script></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
      }
      return new Response('<html>blocked</html>', { status: 403 });
    },
  });
  const res = fakeRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-123456' } } as ApiRequest, res);
  assert.equal(res.code, 200);
  const airbnb = (res.body as { platforms: Array<{ platform: string; status: string; message: string }> }).platforms.find(p => p.platform === 'airbnb');
  assert.equal(airbnb?.status, 'blocked');
  assert.match(airbnb?.message ?? '', /JavaScript|APIFY_API_TOKEN/i);
});

test('translate endpoint validates locale, translates batches, and serves from Redis cache', async () => {
  const { options } = reviewStorage();
  let upstreamCalls = 0;
  const handler = createTranslateHandler({
    ...options,
    fetcher: async (input) => {
      upstreamCalls++;
      const url = new URL(String(input));
      const q = url.searchParams.get('q') ?? '';
      return new Response(JSON.stringify([[['[ES] ' + q, q]]]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  const invalidRes = fakeRes();
  await handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { target: 'xx', texts: ['Hello'] } } as ApiRequest, invalidRes);
  assert.equal(invalidRes.code, 400);

  const firstRes = fakeRes();
  await handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { target: 'es', texts: ['Find your island rhythm.'] } } as ApiRequest, firstRes);
  assert.equal(firstRes.code, 200);
  assert.deepEqual((firstRes.body as { translations: string[] }).translations, ['[ES] Find your island rhythm.']);
  assert.equal(upstreamCalls, 1);

  // Second request should hit Redis cache without calling upstream again.
  const secondRes = fakeRes();
  await handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { target: 'es', texts: ['Find your island rhythm.'] } } as ApiRequest, secondRes);
  assert.equal(secondRes.code, 200);
  assert.deepEqual((secondRes.body as { translations: string[] }).translations, ['[ES] Find your island rhythm.']);
  assert.equal(upstreamCalls, 1);
});
