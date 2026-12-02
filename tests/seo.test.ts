import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  buildLodgingStructuredData,
  buildPickupStructuredData,
  PICKUP_FAQS,
  ROUTE_SEO,
} from '../shared/seo.ts';

function extractTag(html: string, pattern: RegExp): string {
  const match = html.match(pattern);
  return match?.[1] ?? '';
}

function extractJsonLd(html: string, id = 'seo-structured-data'): Record<string, unknown> {
  const match = html.match(new RegExp(`<script id="${id}" type="application/ld\\+json">([\\s\\S]*?)<\\/script>`));
  assert.ok(match?.[1], `Expected JSON-LD script #${id}`);
  return JSON.parse(match[1]) as Record<string, unknown>;
}

test('JSON-LD builders produce strict Schema.org graphs for /, /booking, and /pickup', () => {
  const homeSchema = JSON.parse(JSON.stringify(buildLodgingStructuredData('/'))) as { '@graph': Array<Record<string, unknown>> };
  const bookingSchema = JSON.parse(JSON.stringify(buildLodgingStructuredData('/booking'))) as { '@graph': Array<Record<string, unknown>> };
  const pickupSchema = JSON.parse(JSON.stringify(buildPickupStructuredData())) as { '@graph': Array<Record<string, unknown>> };

  const homeLodging = homeSchema['@graph'][0];
  assert.deepEqual(homeLodging['@type'], ['Hostel', 'LodgingBusiness']);
  assert.equal(homeLodging.checkoutTime, '11:00');
  assert.equal(homeLodging.url, 'https://mooncrabsiargao.com/');

  const bookingLodging = bookingSchema['@graph'][0];
  assert.equal(bookingLodging.url, 'https://mooncrabsiargao.com/booking');

  const types = pickupSchema['@graph'].map(item => item['@type']);
  assert.deepEqual(types, ['AutoRental', 'Car', 'FAQPage']);

  const autoRental = pickupSchema['@graph'][0];
  assert.equal(autoRental.name, 'Moon Crab Hostel • Siargao');
  assert.equal(autoRental.telephone, '+63 962 528 4264');
  assert.equal(autoRental.url, 'https://mooncrabsiargao.com/pickup');
  const areas = (autoRental.areaServed as Array<{ name: string }>).map(a => a.name);
  assert.deepEqual(areas, ['General Luna', 'Siargao Island', 'Sayak Airport (IAO)', 'Surigao del Norte']);

  const car = pickupSchema['@graph'][1];
  assert.equal(car.name, '2023 Mitsubishi Strada GLS');
  assert.equal(car.color, 'Red');
  const offers = car.offers as Array<Record<string, unknown>>;
  assert.equal(offers.length, 3);
  assert.equal(offers[0].price, '3000');
  assert.equal(offers[0].priceCurrency, 'PHP');
  assert.equal(offers[1].price, '2700');
  assert.equal(offers[1].priceCurrency, 'PHP');

  const faq = pickupSchema['@graph'][2];
  const questions = faq.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
  assert.equal(questions.length, 5);
  assert.deepEqual(questions.map(q => q.name), PICKUP_FAQS.map(q => q.question));
});

test('pre-rendered dist HTML files contain unique metadata, canonicals, OG images, robots directives, and valid JSON-LD', async () => {
  const distDir = path.resolve(process.cwd(), 'dist');
  const indexHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
  const bookingHtml = await fs.readFile(path.join(distDir, 'booking.html'), 'utf8');
  const pickupHtml = await fs.readFile(path.join(distDir, 'pickup.html'), 'utf8');
  const houserulesHtml = await fs.readFile(path.join(distDir, 'houserules.html'), 'utf8');
  const adminHtml = await fs.readFile(path.join(distDir, 'admin.html'), 'utf8');

  // Unique titles across primary public routes
  const homeTitle = extractTag(indexHtml, /<title>([^<]+)<\/title>/);
  const bookingTitle = extractTag(bookingHtml, /<title>([^<]+)<\/title>/);
  const pickupTitle = extractTag(pickupHtml, /<title>([^<]+)<\/title>/);
  assert.equal(new Set([homeTitle, bookingTitle, pickupTitle]).size, 3);
  assert.equal(pickupTitle, 'Siargao Pickup &amp; Car Rental | 2023 Mitsubishi Strada GLS — Moon Crab Siargao');

  // Canonical URLs
  assert.equal(extractTag(indexHtml, /<link rel="canonical" href="([^"]+)"/), 'https://mooncrabsiargao.com/');
  assert.equal(extractTag(bookingHtml, /<link rel="canonical" href="([^"]+)"/), 'https://mooncrabsiargao.com/booking');
  assert.equal(extractTag(pickupHtml, /<link rel="canonical" href="([^"]+)"/), 'https://mooncrabsiargao.com/pickup');

  // Route-specific OG images
  assert.equal(extractTag(indexHtml, /<meta property="og:image" content="([^"]+)"/), ROUTE_SEO['/'].ogImage);
  assert.equal(extractTag(bookingHtml, /<meta property="og:image" content="([^"]+)"/), ROUTE_SEO['/booking'].ogImage);
  assert.equal(extractTag(pickupHtml, /<meta property="og:image" content="([^"]+)"/), 'https://mooncrabsiargao.com/images/pickup-share.jpg');
  assert.equal(extractTag(pickupHtml, /<meta property="og:url" content="([^"]+)"/), 'https://mooncrabsiargao.com/pickup');
  assert.equal(
    extractTag(pickupHtml, /<meta name="description" content="([^"]+)"/),
    'Rent a red 2023 Mitsubishi Strada GLS self-drive pickup in General Luna, Siargao. ₱3,000/day standard rate, ₱2,700/day for Moon Crab guests, with negotiable rates for 2+ weeks. Check live availability &amp; book online.',
  );

  // Robots directives
  assert.equal(extractTag(indexHtml, /<meta name="robots" content="([^"]+)"/), 'index, follow');
  assert.equal(extractTag(pickupHtml, /<meta name="robots" content="([^"]+)"/), 'index, follow');
  assert.equal(extractTag(houserulesHtml, /<meta name="robots" content="([^"]+)"/), 'noindex, nofollow');
  assert.equal(extractTag(adminHtml, /<meta name="robots" content="([^"]+)"/), 'noindex, nofollow');

  // Valid JSON-LD in built HTML
  const homeLd = extractJsonLd(indexHtml);
  const bookingLd = extractJsonLd(bookingHtml);
  const pickupLd = extractJsonLd(pickupHtml);
  assert.ok(Array.isArray(homeLd['@graph']));
  assert.ok(Array.isArray(bookingLd['@graph']));
  assert.equal((pickupLd['@graph'] as unknown[]).length, 3);
});

test('sitemap.xml and robots.txt are valid and configured for public routes and /admin disallow', async () => {
  const distDir = path.resolve(process.cwd(), 'dist');
  const sitemap = await fs.readFile(path.join(distDir, 'sitemap.xml'), 'utf8');
  const robots = await fs.readFile(path.join(distDir, 'robots.txt'), 'utf8');

  assert.match(sitemap, /<loc>https:\/\/mooncrabsiargao\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/mooncrabsiargao\.com\/booking<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/mooncrabsiargao\.com\/pickup<\/loc>/);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.doesNotMatch(sitemap, /\/admin/);
  assert.doesNotMatch(sitemap, /\/houserules/);

  assert.match(robots, /^Allow: \/$/m);
  assert.match(robots, /^Disallow: \/admin$/m);
  assert.match(robots, /^Sitemap: https:\/\/mooncrabsiargao\.com\/sitemap\.xml$/m);
});
