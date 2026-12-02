import test from 'node:test';
import assert from 'node:assert/strict';
import { createReviewSyncHandler, extractReviewsFromHtml, validatePlatformUrl } from '../server/review-sync.ts';
import { createTranslateHandler } from '../server/translate.ts';
import { reviewHeaders, reviewResponse, reviewStorage } from './review-fixtures.ts';
import type { ApiRequest } from '../server/availability.ts';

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
  assert.equal(payload.platforms.find(p => p.platform === 'agoda')?.status, 'blocked');
  assert.equal(payload.platforms.find(p => p.platform === 'facebook')?.status, 'blocked');

  // Re-running sync deduplicates previously imported reviews.
  const cronRes2 = fakeRes();
  await handler({ method: 'GET', headers: { authorization: 'Bearer cron-secret-123456' } } as ApiRequest, cronRes2);
  assert.equal(cronRes2.code, 200);
  assert.equal((cronRes2.body as { totalImported: number }).totalImported, 0);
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
        agoda: 'https://www.agoda.com/moon-crab-homestay-kasag/hotel/siargao-island-ph.html',
      },
    },
  } as ApiRequest, okRes);
  assert.equal(okRes.code, 200);
  const body = okRes.body as { sync: { sources: Record<string, string> } };
  assert.equal(body.sync.sources.airbnb, 'https://www.airbnb.com/rooms/1817049407925156122');
  assert.equal(body.sync.sources.agoda, 'https://www.agoda.com/moon-crab-homestay-kasag/hotel/siargao-island-ph.html');
  assert.equal(validatePlatformUrl('booking', 'http://booking.com/hotel/ph/x'), null);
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
