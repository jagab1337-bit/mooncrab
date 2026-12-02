import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { authorizeAdmin, sameOrigin } from './admin-auth.ts';
import {
  configured, createRedisCommand, isValidDate, manilaDate, setHeaders,
  type ApiRequest, type ApiResponse, type Environment, type HandlerOptions, type RedisCommand,
} from './availability.ts';
import { byFeatured, initialReview, MAX_REVIEW_RECORDS, REVIEWS_INDEX, SAVE_REVIEWS } from './reviews.ts';
import {
  DEFAULT_REVIEW_SYNC_SOURCES, SYNC_PLATFORMS,
  type ReviewRecord, type ReviewSource, type ReviewSyncPlatformStatus, type ReviewSyncSources, type ReviewSyncSummary, type SyncPlatform,
} from '../shared/reviews.ts';

const SYNC_CONFIG_KEY = 'mooncrab:reviews:sync-config:v1';
const SYNC_STATE_KEY = 'mooncrab:reviews:sync-state:v1';
const SYNC_LOCK_KEY = 'mooncrab:reviews:sync-lock';
const MAX_FETCH_BYTES = 2 * 1024 * 1024;
export const MAX_APIFY_REVIEWS_PER_PLATFORM = 20;
const RELEASE_LOCK_SCRIPT = `if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0`;

export const PLATFORM_META: Record<SyncPlatform, { source: ReviewSource; label: string; defaultScale: 5 | 10; hosts: string[]; defaultApifyActor: string; envUrlKey: string }> = {
  airbnb: {
    source: 'Airbnb',
    label: 'Airbnb',
    defaultScale: 5,
    hosts: ['airbnb.com', 'airbnb.co.uk', 'airbnb.com.ph', 'airbnb.ca', 'airbnb.com.au', 'airbnb.fr', 'airbnb.de', 'airbnb.it', 'airbnb.es'],
    defaultApifyActor: 'tri_angle~airbnb-reviews-scraper',
    envUrlKey: 'REVIEWS_AIRBNB_URL',
  },
  google: {
    source: 'Google',
    label: 'Google Maps',
    defaultScale: 5,
    hosts: ['google.com', 'google.com.ph', 'google.co.uk', 'google.com.au', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl', 'g.page', 'share.google'],
    defaultApifyActor: 'compass~google-maps-reviews-scraper',
    envUrlKey: 'REVIEWS_GOOGLE_URL',
  },
  booking: {
    source: 'Booking.com',
    label: 'Booking.com',
    defaultScale: 10,
    hosts: ['booking.com', 'secure.booking.com'],
    defaultApifyActor: 'voyager~booking-reviews-scraper',
    envUrlKey: 'REVIEWS_BOOKING_URL',
  },
  facebook: {
    source: 'Facebook',
    label: 'Facebook',
    defaultScale: 5,
    hosts: ['facebook.com', 'm.facebook.com', 'web.facebook.com', 'fb.com'],
    defaultApifyActor: 'apify~facebook-reviews-scraper',
    envUrlKey: 'REVIEWS_FACEBOOK_URL',
  },
  agoda: {
    source: 'Agoda',
    label: 'Agoda',
    defaultScale: 10,
    hosts: ['agoda.com', 'm.agoda.com'],
    defaultApifyActor: 'knagymate~fast-agoda-reviews-scraper',
    envUrlKey: 'REVIEWS_AGODA_URL',
  },
  tripadvisor: {
    source: 'Tripadvisor',
    label: 'Tripadvisor',
    defaultScale: 5,
    hosts: ['tripadvisor.com', 'tripadvisor.com.ph', 'tripadvisor.co.uk', 'tripadvisor.com.au', 'tripadvisor.ca', 'tripadvisor.com.sg', 'tripadvisor.fr', 'tripadvisor.de', 'tripadvisor.es', 'tripadvisor.it', 'tripadvisor.jp'],
    defaultApifyActor: 'maxcopell~tripadvisor-reviews',
    envUrlKey: 'REVIEWS_TRIPADVISOR_URL',
  },
  tripcom: {
    source: 'Trip.com',
    label: 'Trip.com',
    defaultScale: 10,
    hosts: ['trip.com', 'ph.trip.com', 'us.trip.com', 'uk.trip.com', 'sg.trip.com', 'au.trip.com', 'm.trip.com', 'ctrip.com'],
    defaultApifyActor: 'knagymate~trip-com-reviews-scraper',
    envUrlKey: 'REVIEWS_TRIPCOM_URL',
  },
  traveloka: {
    source: 'Traveloka',
    label: 'Traveloka',
    defaultScale: 10,
    hosts: ['traveloka.com', 'm.traveloka.com'],
    defaultApifyActor: 'knagymate~traveloka-reviews-scraper',
    envUrlKey: 'REVIEWS_TRAVELOKA_URL',
  },
};

export interface ExtractedReview {
  externalId?: string;
  name: string;
  text: string;
  rating: number | null;
  scale?: 5 | 10;
  date?: string;
  url?: string;
  source?: ReviewSource;
}

export interface ReviewSyncOptions extends HandlerOptions {
  fetcher?: typeof fetch;
}

interface StoredSyncState {
  lastSyncedAt: string | null;
  totalImported: number;
  publishedCount?: number;
  draftCount?: number;
  platforms: Partial<Record<SyncPlatform, ReviewSyncPlatformStatus>>;
}

const PRIVATE_PATTERNS = [
  /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi,
  /(?:\+?\d[\s().-]*){8,15}/g,
  /(?:booking|reservation)\s+(?:reference|confirmation|code|id)\s*[:#]\s*\w+/gi,
];

function cronAuthorized(req: ApiRequest, env: Environment): boolean {
  const expected = env.CRON_SECRET?.trim();
  const supplied = req.headers.authorization;
  if (!expected || typeof supplied !== 'string') return false;
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(`Bearer ${expected}`), hash(supplied));
}

export function validatePlatformUrl(platform: SyncPlatform, raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!PLATFORM_META[platform].hosts.includes(host)) return null;
    // Strip transient tracking query parameters from Airbnb links while keeping canonical path.
    if (platform === 'airbnb' && /^\/rooms\/\d+/.test(url.pathname)) {
      const roomMatch = url.pathname.match(/^\/rooms\/(\d+)/);
      if (roomMatch) return `https://www.airbnb.com/rooms/${roomMatch[1]}`;
    }
    if (platform === 'google' && /\/maps\/place\//.test(url.pathname)) {
      for (const param of ['entry', 'g_ep', 'skid', 'coh', 'ts', 'utm_source', 'utm_medium', 'utm_campaign']) {
        url.searchParams.delete(param);
      }
      return url.href;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function cleanHtmlText(input: string): string {
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number(code);
      return Number.isFinite(num) && num >= 32 && num <= 0x10ffff ? String.fromCodePoint(num) : '';
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function sanitizeReviewText(input: string): string {
  let text = cleanHtmlText(input);
  for (const pattern of PRIVATE_PATTERNS) {
    text = text.replace(pattern, '[redacted]');
  }
  return text.slice(0, 4000).trim();
}

export function parseReviewDate(raw: unknown, now: Date): string {
  const today = manilaDate(now);
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    const formatted = new Date(ms).toISOString().slice(0, 10);
    return isValidDate(formatted) && formatted <= today ? formatted : '';
  }
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const trimmed = raw.trim();
  if (/^\d{10,13}$/.test(trimmed)) {
    const num = Number(trimmed);
    const ms = trimmed.length >= 13 ? num : num * 1000;
    const formatted = new Date(ms).toISOString().slice(0, 10);
    return isValidDate(formatted) && formatted <= today ? formatted : '';
  }
  const isoMatch = trimmed.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch && isValidDate(isoMatch[1]) && isoMatch[1] <= today) return isoMatch[1];
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return '';
  const formatted = new Date(parsed).toISOString().slice(0, 10);
  return isValidDate(formatted) && formatted <= today ? formatted : '';
}

function normalizeForFingerprint(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function reviewFingerprint(source: ReviewSource, name: string, text: string): string {
  return `${source.toLowerCase()}|${normalizeForFingerprint(name).slice(0, 60)}|${normalizeForFingerprint(text).slice(0, 160)}`;
}

export function reviewTextFingerprint(source: ReviewSource, text: string): string | null {
  const normalized = normalizeForFingerprint(text);
  // Only match by text alone when the review body is substantial enough to be unique.
  if (normalized.length < 40) return null;
  return `${source.toLowerCase()}|text|${normalized.slice(0, 160)}`;
}

export function shouldAutoPublishRating(rating: number | null, scale: 5 | 10): boolean {
  if (rating === null || !Number.isFinite(rating) || rating <= 0) return false;
  const fiveStarEquivalent = scale === 10 ? rating / 2 : rating;
  return fiveStarEquivalent >= 4;
}

function normalizeRating(rawRating: unknown, rawBest: unknown, defaultScale: 5 | 10): { rating: number | null; scale: 5 | 10 } {
  const parsed = typeof rawRating === 'number' ? rawRating : typeof rawRating === 'string' && rawRating.trim() ? Number(rawRating.replace(',', '.')) : NaN;
  const best = typeof rawBest === 'number' ? rawBest : typeof rawBest === 'string' && rawBest.trim() ? Number(rawBest) : defaultScale;
  const scale: 5 | 10 = best === 10 || (Number.isFinite(parsed) && parsed > 5) ? 10 : best === 5 ? 5 : defaultScale;
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > scale) return { rating: null, scale };
  return { rating: Math.round(parsed * 10) / 10, scale };
}

function extractJsonLdReviews(html: string, platform: SyncPlatform): ExtractedReview[] {
  const results: ExtractedReview[] = [];
  const meta = PLATFORM_META[platform];
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html))) {
    try {
      const payload = JSON.parse(match[1].trim());
      const stack: unknown[] = Array.isArray(payload) ? [...payload] : [payload];
      while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== 'object') continue;
        const obj = node as Record<string, unknown>;
        if (Array.isArray(obj['@graph'])) stack.push(...obj['@graph']);
        if (Array.isArray(obj.review)) stack.push(...obj.review);
        else if (obj.review && typeof obj.review === 'object') stack.push(obj.review);
        if (obj['@type'] === 'Review') {
          const authorObj = obj.author as Record<string, unknown> | string | undefined;
          const name = typeof authorObj === 'string' ? authorObj : String(authorObj?.name ?? 'Guest');
          const text = String(obj.reviewBody ?? obj.description ?? '');
          const ratingObj = obj.reviewRating as Record<string, unknown> | undefined;
          const { rating, scale } = normalizeRating(ratingObj?.ratingValue, ratingObj?.bestRating, meta.defaultScale);
          if (text.trim()) {
            results.push({
              externalId: typeof obj['@id'] === 'string' ? obj['@id'] : undefined,
              name,
              text,
              rating,
              scale,
              date: typeof obj.datePublished === 'string' ? obj.datePublished : '',
            });
          }
        }
      }
    } catch { /* Ignore malformed JSON-LD blocks */ }
  }
  return results;
}

function extractEmbeddedPlatformReviews(html: string, platform: SyncPlatform): ExtractedReview[] {
  const results: ExtractedReview[] = [];
  if (platform === 'airbnb') {
    const patterns = [
      /"(?:comments|localizedText)"\s*:\s*"((?:\\.|[^"\\]){15,3500})"[\s\S]{0,600}?"reviewer"\s*:\s*\{[^}]*"firstName"\s*:\s*"((?:\\.|[^"\\]){1,80})"/g,
      /"reviewer"\s*:\s*\{[^}]*"firstName"\s*:\s*"((?:\\.|[^"\\]){1,80})"[\s\S]{0,600}?"(?:comments|localizedText)"\s*:\s*"((?:\\.|[^"\\]){15,3500})"/g,
    ];
    patterns.forEach((pattern, index) => {
      let m: RegExpExecArray | null;
      while ((m = pattern.exec(html))) {
        try {
          const text = JSON.parse(`"${index === 0 ? m[1] : m[2]}"`) as string;
          const name = JSON.parse(`"${index === 0 ? m[2] : m[1]}"`) as string;
          results.push({ name, text, rating: 5, scale: 5 });
        } catch { /* skip malformed escape */ }
      }
    });
  } else if (platform === 'booking') {
    const cardPattern = /data-testid="review-card"[\s\S]{0,4000}?(?=data-testid="review-card"|$)/g;
    let card: RegExpExecArray | null;
    while ((card = cardPattern.exec(html))) {
      const chunk = card[0];
      const nameMatch = chunk.match(/data-testid="review-avatar"[\s\S]{0,300}?<div[^>]*>([^<]{1,80})<\/div>/i)
        ?? chunk.match(/class="[^"]*bui-avatar-block__title[^"]*"[^>]*>([^<]{1,80})</i);
      const posMatch = chunk.match(/data-testid="review-positive-text"[^>]*>([\s\S]*?)<\/div>/i)
        ?? chunk.match(/class="[^"]*c-review__body[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const negMatch = chunk.match(/data-testid="review-negative-text"[^>]*>([\s\S]*?)<\/div>/i);
      const scoreMatch = chunk.match(/data-testid="review-score"[^>]*>[\s\S]{0,120}?(\d{1,2}(?:[.,]\d)?)/i);
      const dateMatch = chunk.match(/data-testid="review-date"[^>]*>([^<]{4,60})</i);
      const parts = [posMatch?.[1], negMatch?.[1]].filter(Boolean).map(part => cleanHtmlText(part!)).filter(Boolean);
      if (parts.length) {
        const { rating, scale } = normalizeRating(scoreMatch?.[1]?.replace(',', '.'), 10, 10);
        results.push({
          name: nameMatch ? cleanHtmlText(nameMatch[1]) : 'Booking.com Guest',
          text: parts.join('\n\n'),
          rating,
          scale,
          date: dateMatch ? cleanHtmlText(dateMatch[1]).replace(/^Reviewed:\s*/i, '') : '',
        });
      }
    }
  } else if (platform === 'agoda') {
    const pattern = /"reviewComments"\s*:\s*"((?:\\.|[^"\\]){15,3500})"[\s\S]{0,600}?"reviewerInfo"\s*:\s*\{[^}]*"displayMemberName"\s*:\s*"((?:\\.|[^"\\]){1,80})"/g;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(html))) {
      try {
        const text = JSON.parse(`"${m[1]}"`) as string;
        const name = JSON.parse(`"${m[2]}"`) as string;
        results.push({ name, text, rating: null, scale: 10 });
      } catch { /* skip malformed escape */ }
    }
  }
  return results;
}

export function extractReviewsFromHtml(html: string, platform: SyncPlatform): ExtractedReview[] {
  const ld = extractJsonLdReviews(html, platform);
  const embedded = extractEmbeddedPlatformReviews(html, platform);
  return [...ld, ...embedded];
}

function looksBlocked(status: number, html: string): boolean {
  if ([401, 403, 429, 503].includes(status)) return true;
  return /captcha|cf-challenge|challenge-platform|access denied|robot check|are you a human|verify you are human|log in to facebook|login_form|akamai|perimeterx|datadome/i.test(html.slice(0, 12000));
}

async function readBoundedText(response: Response): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      total += next.value.byteLength;
      if (total > MAX_FETCH_BYTES) break;
      chunks.push(next.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).toString('utf8');
}

function firstNonEmptyString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function mapApifyItems(items: unknown[], platform: SyncPlatform): ExtractedReview[] {
  const meta = PLATFORM_META[platform];
  const out: ExtractedReview[] = [];
  const bounded = items.slice(0, MAX_APIFY_REVIEWS_PER_PLATFORM);

  for (const raw of bounded) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const reviewer = item.reviewer && typeof item.reviewer === 'object' ? item.reviewer as Record<string, unknown> : undefined;
    const reviewerInfo = item.reviewerInfo && typeof item.reviewerInfo === 'object' ? item.reviewerInfo as Record<string, unknown> : undefined;
    const user = item.user && typeof item.user === 'object' ? item.user as Record<string, unknown> : undefined;
    const authorObj = item.author && typeof item.author === 'object' ? item.author as Record<string, unknown> : undefined;

    const name = firstNonEmptyString(
      item.guestName,
      item.reviewerName,
      item.reviewerDisplayName,
      platform === 'google' ? item.name : undefined,
      item.userName,
      item.userNickName,
      item.authorName,
      typeof item.author === 'string' ? item.author : authorObj?.name,
      reviewer?.firstName,
      reviewer?.name,
      reviewerInfo?.displayMemberName,
      user?.name,
      user?.username,
      item.username,
    ) || 'Guest';

    const pos = firstNonEmptyString(item.likedText, item.Liked, item.positive, item.pros);
    const neg = firstNonEmptyString(item.dislikedText, item.Disliked, item.negative, item.cons);
    const likedCombined = [pos, neg].filter(Boolean).join('\n\n');
    // Note: compass/google-maps-reviews-scraper uses `title` for the business/place name, never review text.
    const titleFallback = platform === 'google' ? '' : firstNonEmptyString(item.reviewTitle, item.title);
    const text = firstNonEmptyString(
      item.comments,
      item.localizedText,
      item.reviewComments,
      item.originalReviewComments,
      item.reviewText,
      item.reviewComment,
      item.text,
      item.textTranslated,
      item.content,
      item.originalContent,
      item.review,
      item.message,
      likedCombined,
      titleFallback,
    );
    if (!text) continue;

    let rawRating: unknown = item.rating ?? item.stars ?? item.score ?? item.reviewScore ?? item.overallScore ?? item.bubbleRating;
    let rawBest: unknown = item.maxRating ?? item.bestRating ?? item.scale ?? meta.defaultScale;
    if ((rawRating === undefined || rawRating === null || rawRating === '') && platform === 'facebook') {
      if (typeof item.isRecommended === 'boolean') {
        rawRating = item.isRecommended ? 5 : 1;
        rawBest = 5;
      } else if (item.recommendation_type === 'positive') {
        rawRating = 5;
        rawBest = 5;
      } else if (item.recommendation_type === 'negative') {
        rawRating = 1;
        rawBest = 5;
      }
    }
    const { rating, scale } = normalizeRating(rawRating, rawBest, meta.defaultScale);

    const rawDate = item.publishedAtDate ?? item.publishedAt ?? item.publishedDate
      ?? item.createdAt ?? item.reviewDate ?? item.formattedReviewDate
      ?? item.createTime ?? item.reviewTime ?? item.date ?? item.created_time ?? item.timestamp ?? '';
    const date = typeof rawDate === 'number' ? String(rawDate) : typeof rawDate === 'string' ? rawDate : '';

    const rawId = item.reviewId ?? item.hotelReviewId ?? item.feedbackId ?? item.id ?? item.review_id ?? item.commentId;
    const externalId = rawId !== undefined && rawId !== null && String(rawId).trim()
      ? `${platform}:${String(rawId).trim()}`
      : undefined;

    const url = firstNonEmptyString(item.reviewUrl, item.url, item.link, item.pageUrl) || undefined;
    out.push({ externalId, name, text, rating, scale, date, url });
  }
  return out;
}

export function buildApifyActorInput(platform: SyncPlatform, targetUrl: string): Record<string, unknown> {
  const max = MAX_APIFY_REVIEWS_PER_PLATFORM;
  switch (platform) {
    case 'airbnb':
      return { startUrls: [{ url: targetUrl }], maxReviews: max };
    case 'google':
      return {
        startUrls: [{ url: targetUrl }],
        maxReviews: max,
        reviewsSort: 'newest',
        personalData: true,
      };
    case 'booking':
      return { startUrls: [{ url: targetUrl }], maxReviewsPerHotel: max, sortReviewsBy: 'f_recent_desc' };
    case 'facebook':
      return { startUrls: [{ url: targetUrl }], resultsLimit: max };
    case 'agoda':
      return { hotelUrl: targetUrl, maxReviewsPerHotel: max, sortBy: 'MOST_RECENT', enabledProviders: ['Agoda'] };
    case 'tripadvisor':
      return { startUrls: [{ url: targetUrl }], maxReviews: max, scrapeReviewerInfo: true };
    case 'tripcom':
      return { hotelUrl: targetUrl, maxReviews: max, sortBy: 'mostRecent' };
    case 'traveloka':
      return { startUrls: [{ url: targetUrl }], maxReviewsPerPage: max, sortBy: 'SORT_DATE_DESCENDING' };
  }
}

async function resolveGoogleMapsUrl(targetUrl: string, fetcher: typeof fetch): Promise<string> {
  try {
    const parsed = new URL(targetUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== 'maps.app.goo.gl' && host !== 'goo.gl') return targetUrl;
    for (const method of ['HEAD', 'GET'] as const) {
      const response = await fetcher(targetUrl, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      });
      await response.body?.cancel().catch(() => {});
      const location = response.headers.get('location');
      if (location) {
        const resolved = validatePlatformUrl('google', location);
        if (resolved) return resolved;
      }
    }
    return targetUrl;
  } catch {
    return targetUrl;
  }
}

async function fetchViaApify(
  platform: SyncPlatform,
  targetUrl: string,
  env: Environment,
  fetcher: typeof fetch,
): Promise<{ reviews: ExtractedReview[]; rawCount: number }> {
  const token = env.APIFY_API_TOKEN?.trim();
  if (!token) throw new Error('apify_unconfigured');
  const actorEnvKey = `APIFY_${platform.toUpperCase()}_ACTOR`;
  const actor = (env[actorEnvKey]?.trim() || PLATFORM_META[platform].defaultApifyActor).replace('/', '~');
  const actorTargetUrl = platform === 'google' ? await resolveGoogleMapsUrl(targetUrl, fetcher) : targetUrl;
  const endpoint = `https://api.apify.com/v2/acts/${encodeURIComponent(actor)}/run-sync-get-dataset-items?timeout=45&limit=${MAX_APIFY_REVIEWS_PER_PLATFORM}`;
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(buildApifyActorInput(platform, actorTargetUrl)),
    signal: AbortSignal.timeout(50_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const suffix = detail && detail.length < 120 ? `: ${detail.replace(/\s+/g, ' ').trim()}` : '';
    throw new Error(`apify_http_${response.status}${suffix}`);
  }
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error('apify_invalid_dataset');
  const mapped = mapApifyItems(items, platform);
  if (mapped.length === 0 && items.length > 0) {
    const first = items[0] && typeof items[0] === 'object' ? items[0] as Record<string, unknown> : null;
    const actorError = first && (typeof first.error === 'string' ? first.error : typeof first.errorDescription === 'string' ? first.errorDescription : '');
    if (actorError && !/no[_\s-]?reviews/i.test(actorError)) {
      throw new Error(`apify_actor_${actorError.slice(0, 80)}`);
    }
  }
  return { reviews: mapped, rawCount: items.length };
}

async function fetchViaFacebookGraph(env: Environment, fetcher: typeof fetch): Promise<ExtractedReview[]> {
  const pageId = env.FACEBOOK_PAGE_ID?.trim();
  const token = env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim();
  if (!pageId || !token) throw new Error('fb_graph_unconfigured');
  const url = new URL(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/ratings`);
  url.searchParams.set('fields', 'reviewer,rating,recommendation_type,review_text,created_time,open_graph_story');
  url.searchParams.set('limit', String(MAX_APIFY_REVIEWS_PER_PLATFORM));
  url.searchParams.set('access_token', token);
  const response = await fetcher(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`fb_graph_http_${response.status}`);
  const payload = await response.json() as { data?: Array<Record<string, unknown>> };
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows.flatMap((row): ExtractedReview[] => {
    const text = typeof row.review_text === 'string' ? row.review_text.trim() : '';
    if (!text) return [];
    const reviewer = row.reviewer as Record<string, unknown> | undefined;
    const story = row.open_graph_story as Record<string, unknown> | undefined;
    const rating = typeof row.rating === 'number'
      ? row.rating
      : row.recommendation_type === 'positive'
        ? 5
        : row.recommendation_type === 'negative'
          ? 1
          : null;
    return [{
      externalId: typeof story?.id === 'string' ? `facebook:${story.id}` : undefined,
      name: String(reviewer?.name ?? 'Facebook Guest'),
      text,
      rating,
      scale: 5,
      date: typeof row.created_time === 'string' ? row.created_time : '',
    }];
  });
}

async function fetchViaProxy(targetUrl: string, env: Environment, fetcher: typeof fetch): Promise<{ html: string; adapter: string; status: number } | null> {
  if (env.SCRAPINGBEE_API_KEY?.trim()) {
    const proxy = new URL('https://app.scrapingbee.com/api/v1/');
    proxy.searchParams.set('api_key', env.SCRAPINGBEE_API_KEY.trim());
    proxy.searchParams.set('url', targetUrl);
    proxy.searchParams.set('render_js', 'true');
    const response = await fetcher(proxy, { signal: AbortSignal.timeout(25_000) });
    return { html: await readBoundedText(response), adapter: 'ScrapingBee', status: response.status };
  }
  if (env.SCRAPERAPI_KEY?.trim()) {
    const proxy = new URL('https://api.scraperapi.com/');
    proxy.searchParams.set('api_key', env.SCRAPERAPI_KEY.trim());
    proxy.searchParams.set('url', targetUrl);
    proxy.searchParams.set('render', 'true');
    const response = await fetcher(proxy, { signal: AbortSignal.timeout(25_000) });
    return { html: await readBoundedText(response), adapter: 'ScraperAPI', status: response.status };
  }
  return null;
}

async function fetchCustomFeed(env: Environment, fetcher: typeof fetch): Promise<Map<SyncPlatform, ExtractedReview[]> | null> {
  const feedUrl = env.REVIEWS_SYNC_FEED_URL?.trim();
  if (!feedUrl) return null;
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(feedUrl);
    if (parsedUrl.protocol !== 'https:') return null;
  } catch { return null; }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (env.REVIEWS_SYNC_FEED_TOKEN?.trim()) headers.Authorization = `Bearer ${env.REVIEWS_SYNC_FEED_TOKEN.trim()}`;
  const response = await fetcher(parsedUrl, { headers, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`custom_feed_http_${response.status}`);
  const data = await response.json() as unknown;
  const rows = Array.isArray(data) ? data : (data && typeof data === 'object' && Array.isArray((data as { reviews?: unknown[] }).reviews) ? (data as { reviews: unknown[] }).reviews : []);
  const grouped = new Map<SyncPlatform, ExtractedReview[]>();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const rawSource = String(item.source ?? item.platform ?? '').toLowerCase();
    const platform: SyncPlatform | undefined = rawSource.includes('airbnb') ? 'airbnb'
      : rawSource.includes('google') ? 'google'
      : rawSource.includes('booking') ? 'booking'
      : rawSource.includes('facebook') ? 'facebook'
      : rawSource.includes('agoda') ? 'agoda'
      : rawSource.includes('tripadvisor') ? 'tripadvisor'
      : rawSource.includes('trip.com') || rawSource.includes('tripcom') ? 'tripcom'
      : rawSource.includes('traveloka') ? 'traveloka'
      : undefined;
    if (!platform) continue;
    const mapped = mapApifyItems([item], platform);
    if (mapped.length) grouped.set(platform, [...(grouped.get(platform) ?? []), ...mapped]);
  }
  return grouped;
}

const LEGACY_GOOGLE_SHORTLINK_RE = /^https:\/\/maps\.app\.goo\.gl\/RwCRdtYfqmGDei1e8\/?$/i;

export async function loadSyncSources(command: RedisCommand, env: Environment): Promise<ReviewSyncSources> {
  const defaults: ReviewSyncSources = { ...DEFAULT_REVIEW_SYNC_SOURCES };
  for (const platform of SYNC_PLATFORMS) {
    const envVal = env[PLATFORM_META[platform].envUrlKey];
    const validated = envVal ? validatePlatformUrl(platform, envVal) : null;
    if (validated) defaults[platform] = validated;
  }
  const raw = await command(['GET', SYNC_CONFIG_KEY]);
  if (typeof raw !== 'string') return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<Record<SyncPlatform, string>>;
    let backfilled = false;
    for (const platform of SYNC_PLATFORMS) {
      const storedVal = parsed[platform];
      if (typeof storedVal === 'string') {
        const trimmed = storedVal.trim();
        if (!trimmed) {
          // Backfill missing/blank default listing URLs (e.g. Google Maps added after initial save).
          if (defaults[platform]) backfilled = true;
          continue;
        }
        if (platform === 'google' && LEGACY_GOOGLE_SHORTLINK_RE.test(trimmed)) {
          backfilled = true;
          continue;
        }
        const validated = validatePlatformUrl(platform, trimmed);
        if (validated !== null) defaults[platform] = validated;
      } else if (defaults[platform]) {
        backfilled = true;
      }
    }
    if (backfilled) {
      await command(['SET', SYNC_CONFIG_KEY, JSON.stringify(defaults)]).catch(() => {});
    }
  } catch { /* keep defaults */ }
  return defaults;
}

function adapterFlags(env: Environment) {
  return {
    apify: Boolean(env.APIFY_API_TOKEN?.trim()),
    facebookGraph: Boolean(env.FACEBOOK_PAGE_ID?.trim() && env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim()),
    scrapingBee: Boolean(env.SCRAPINGBEE_API_KEY?.trim()),
    scraperApi: Boolean(env.SCRAPERAPI_KEY?.trim()),
    customFeed: Boolean(env.REVIEWS_SYNC_FEED_URL?.trim()),
  };
}

function buildDefaultPlatformStatuses(sources: ReviewSyncSources, stored?: StoredSyncState): ReviewSyncPlatformStatus[] {
  return SYNC_PLATFORMS.map(platform => {
    const meta = PLATFORM_META[platform];
    const prev = stored?.platforms?.[platform];
    if (prev) return { ...prev, url: sources[platform] };
    return {
      platform,
      source: meta.source,
      label: meta.label,
      url: sources[platform],
      status: 'unconfigured',
      adapter: 'pending',
      lastAttempt: null,
      lastSuccess: null,
      fetchedCount: 0,
      importedCount: 0,
      publishedCount: 0,
      draftCount: 0,
      message: sources[platform] ? 'Ready to sync.' : 'Add a listing URL below to enable sync.',
    };
  });
}

export async function getReviewSyncSummary(command: RedisCommand, env: Environment): Promise<ReviewSyncSummary> {
  const sources = await loadSyncSources(command, env);
  const rawState = await command(['GET', SYNC_STATE_KEY]);
  let stored: StoredSyncState | undefined;
  if (typeof rawState === 'string') {
    try { stored = JSON.parse(rawState) as StoredSyncState; } catch { /* ignore */ }
  }
  return {
    lastSyncedAt: stored?.lastSyncedAt ?? null,
    busy: false,
    totalImported: stored?.totalImported ?? 0,
    publishedCount: stored?.publishedCount ?? 0,
    draftCount: stored?.draftCount ?? 0,
    sources,
    platforms: buildDefaultPlatformStatuses(sources, stored),
    configuredAdapters: adapterFlags(env),
  };
}

async function fetchPlatformReviews(
  platform: SyncPlatform,
  targetUrl: string,
  env: Environment,
  fetcher: typeof fetch,
  customFeed: Map<SyncPlatform, ExtractedReview[]> | null,
): Promise<{ reviews: ExtractedReview[]; adapter: string; status: 'ok' | 'blocked' | 'unconfigured' | 'error'; message: string }> {
  const meta = PLATFORM_META[platform];
  if (!targetUrl && !(platform === 'facebook' && env.FACEBOOK_PAGE_ID && env.FACEBOOK_PAGE_ACCESS_TOKEN)) {
    return { reviews: [], adapter: 'none', status: 'unconfigured', message: `No ${meta.label} URL configured.` };
  }

  // 1. Custom JSON review feed if configured
  if (customFeed && customFeed.has(platform)) {
    const rows = customFeed.get(platform) ?? [];
    return { reviews: rows, adapter: 'Custom Feed', status: 'ok', message: `Checked ${rows.length} review${rows.length === 1 ? '' : 's'} via custom feed.` };
  }

  // 2. Facebook Graph API (official API for Facebook Page ratings)
  if (platform === 'facebook' && env.FACEBOOK_PAGE_ID?.trim() && env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim()) {
    try {
      const rows = await fetchViaFacebookGraph(env, fetcher);
      return { reviews: rows, adapter: 'Facebook Graph API', status: 'ok', message: `Checked ${rows.length} review${rows.length === 1 ? '' : 's'} via Facebook Graph API.` };
    } catch (error) {
      return { reviews: [], adapter: 'Facebook Graph API', status: 'error', message: error instanceof Error ? `Facebook Graph API failed (${error.message}).` : 'Facebook Graph API request failed.' };
    }
  }

  // 3. Apify structured review scraper if configured
  if (env.APIFY_API_TOKEN?.trim()) {
    try {
      const { reviews: rows, rawCount } = await fetchViaApify(platform, targetUrl, env, fetcher);
      if (rawCount === 0) {
        return {
          reviews: [],
          adapter: 'Apify',
          status: 'error',
          message: `Apify returned 0 items for ${meta.label}. Verify the listing URL or inspect the actor run in Apify Console.`,
        };
      }
      if (rows.length === 0) {
        return {
          reviews: [],
          adapter: 'Apify',
          status: 'ok',
          message: `Checked ${rawCount} item${rawCount === 1 ? '' : 's'} via Apify (no written review text to import).`,
        };
      }
      return { reviews: rows, adapter: 'Apify', status: 'ok', message: `Checked ${rows.length} review${rows.length === 1 ? '' : 's'} via Apify.` };
    } catch (error) {
      return { reviews: [], adapter: 'Apify', status: 'error', message: error instanceof Error ? `Apify sync failed (${error.message}).` : 'Apify sync failed.' };
    }
  }

  // 4. Scraper proxy fallback (ScrapingBee / ScraperAPI)
  try {
    const proxied = await fetchViaProxy(targetUrl, env, fetcher);
    if (proxied) {
      const rows = extractReviewsFromHtml(proxied.html, platform);
      if (rows.length > 0 || !looksBlocked(proxied.status, proxied.html)) {
        return { reviews: rows, adapter: proxied.adapter, status: 'ok', message: `Checked ${rows.length} review${rows.length === 1 ? '' : 's'} via ${proxied.adapter}.` };
      }
      return { reviews: [], adapter: proxied.adapter, status: 'blocked', message: `${meta.label} returned an anti-bot or login wall via ${proxied.adapter}.` };
    }
  } catch (error) {
    return { reviews: [], adapter: 'Proxy', status: 'error', message: error instanceof Error ? `Proxy fetch failed (${error.message}).` : 'Proxy fetch failed.' };
  }

  // 5. Direct resilient HTTP fetch + JSON-LD / embedded JSON fallback
  try {
    const response = await fetcher(targetUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(12_000),
    });
    const html = await readBoundedText(response);
    const extracted = extractReviewsFromHtml(html, platform);
    if (extracted.length > 0) {
      return { reviews: extracted, adapter: 'Direct HTML/JSON-LD', status: 'ok', message: `Checked ${extracted.length} review${extracted.length === 1 ? '' : 's'} directly.` };
    }
    if (looksBlocked(response.status, html)) {
      const envHint = platform === 'facebook'
        ? 'Add APIFY_API_TOKEN (or FACEBOOK_PAGE_ID + FACEBOOK_PAGE_ACCESS_TOKEN) in Vercel.'
        : 'Add APIFY_API_TOKEN in Vercel Environment Variables for automated extraction.';
      return {
        reviews: [],
        adapter: 'Direct HTML',
        status: 'blocked',
        message: `${meta.label} blocked direct server fetch (HTTP ${response.status}). ${envHint}`,
      };
    }
    const isClientRenderedAirbnb = platform === 'airbnb' && /StayPdpReviewsSection|data-deferred-state/i.test(html);
    if (isClientRenderedAirbnb) {
      return {
        reviews: [],
        adapter: 'Direct HTML',
        status: 'blocked',
        message: 'Airbnb loads guest reviews dynamically via JavaScript (not in initial HTML). Add APIFY_API_TOKEN in Vercel, or add the review manually below.',
      };
    }
    if (platform === 'google') {
      return {
        reviews: [],
        adapter: 'Direct HTML',
        status: 'blocked',
        message: 'Google Maps loads guest reviews dynamically via JavaScript. Add APIFY_API_TOKEN in Vercel for automated sync.',
      };
    }
    return {
      reviews: [],
      adapter: 'Direct HTML',
      status: 'ok',
      message: `Connected to ${meta.label}, no new structured public reviews found in initial HTML.`,
    };
  } catch (error) {
    return {
      reviews: [],
      adapter: 'Direct HTML',
      status: 'error',
      message: error instanceof Error ? `Could not reach ${meta.label} (${error.message}).` : `Could not reach ${meta.label}.`,
    };
  }
}

export async function syncAllReviews(options: ReviewSyncOptions = {}): Promise<{ sync: ReviewSyncSummary; reviews: ReviewRecord[] }> {
  const env = options.env ?? process.env;
  const command = options.command ?? createRedisCommand(env);
  const now = options.now ?? (() => new Date());
  const fetcher = options.fetcher ?? fetch;
  const lockToken = randomUUID();
  const acquired = await command(['SET', SYNC_LOCK_KEY, lockToken, 'NX', 'EX', 90]);
  const readReviews = async () => {
    const raw = await command(['GET', REVIEWS_INDEX]);
    const list: ReviewRecord[] = typeof raw === 'string' ? JSON.parse(raw) : [{ ...initialReview }];
    return { raw, list };
  };
  if (acquired !== 'OK') {
    const summary = await getReviewSyncSummary(command, env);
    const { list } = await readReviews();
    return { sync: { ...summary, busy: true }, reviews: [...list].sort(byFeatured) };
  }

  try {
    const sources = await loadSyncSources(command, env);
    const prevRawState = await command(['GET', SYNC_STATE_KEY]);
    let prevState: StoredSyncState = { lastSyncedAt: null, totalImported: 0, platforms: {} };
    if (typeof prevRawState === 'string') {
      try { prevState = JSON.parse(prevRawState) as StoredSyncState; } catch { /* ignore */ }
    }

    let customFeed: Map<SyncPlatform, ExtractedReview[]> | null = null;
    if (env.REVIEWS_SYNC_FEED_URL?.trim()) {
      try { customFeed = await fetchCustomFeed(env, fetcher); } catch { customFeed = null; }
    }

    const timestamp = now().toISOString();
    const syncDate = manilaDate(now());
    const settledByPlatform = await Promise.allSettled(
      SYNC_PLATFORMS.map(async platform => ({
        platform,
        result: await fetchPlatformReviews(platform, sources[platform], env, fetcher, customFeed),
      })),
    );
    const fetchedByPlatform = settledByPlatform.map((entry, idx) => {
      const platform = SYNC_PLATFORMS[idx];
      if (entry.status === 'fulfilled') return entry.value;
      const reason = entry.reason instanceof Error ? entry.reason.message : 'Unexpected sync failure';
      return {
        platform,
        result: {
          reviews: [] as ExtractedReview[],
          adapter: env.APIFY_API_TOKEN?.trim() ? 'Apify' : 'Sync',
          status: 'error' as const,
          message: `${PLATFORM_META[platform].label} sync failed (${reason}).`,
        },
      };
    });

    const { raw: rawReviews, list: existing } = await readReviews();
    const seenExternalIds = new Set<string>(existing.map(r => r.externalId).filter((v): v is string => Boolean(v)));
    const seenFingerprints = new Set<string>(existing.map(r => reviewFingerprint(r.source, r.name, r.text)));
    const seenTextFingerprints = new Set<string>(
      existing.map(r => reviewTextFingerprint(r.source, r.text)).filter((v): v is string => Boolean(v)),
    );
    const added: ReviewRecord[] = [];
    let totalPublished = 0;
    let totalDrafts = 0;
    const nextPlatforms: Partial<Record<SyncPlatform, ReviewSyncPlatformStatus>> = {};

    for (const { platform, result } of fetchedByPlatform) {
      const meta = PLATFORM_META[platform];
      const prev = prevState.platforms?.[platform];
      let importedCount = 0;
      let publishedCount = 0;
      let draftCount = 0;

      for (const item of result.reviews) {
        if (existing.length + added.length >= MAX_REVIEW_RECORDS) break;
        const text = sanitizeReviewText(item.text);
        if (!text || text.length < 4) continue;
        const name = cleanHtmlText(item.name || `${meta.label} Guest`).slice(0, 100) || `${meta.label} Guest`;
        const externalId = item.externalId ? item.externalId.slice(0, 160) : undefined;
        const fp = reviewFingerprint(meta.source, name, text);
        const textFp = reviewTextFingerprint(meta.source, text);
        if (
          (externalId && seenExternalIds.has(externalId))
          || seenFingerprints.has(fp)
          || (textFp && seenTextFingerprints.has(textFp))
        ) continue;

        const { rating, scale } = normalizeRating(item.rating, item.scale ?? meta.defaultScale, meta.defaultScale);
        const autoPublish = shouldAutoPublishRating(rating, scale);
        const date = parseReviewDate(item.date, now());
        const itemLink = validatePlatformUrl(platform, item.url || '') || '';
        const sourceLink = sources[platform] || '';
        const validatedLink = (itemLink && itemLink.length <= 400 ? itemLink : sourceLink.length <= 400 ? sourceLink : '');

        const record: ReviewRecord = {
          id: randomUUID(),
          revision: randomUUID(),
          name,
          text,
          source: meta.source,
          date,
          rating,
          scale,
          url: validatedLink,
          featured: false,
          status: autoPublish ? 'Published' : 'Draft',
          approved: autoPublish,
          notes: autoPublish
            ? `Synced automatically from ${meta.label} on ${syncDate} via ${result.adapter}.`
            : `Synced as draft from ${meta.label} on ${syncDate} via ${result.adapter} (${rating === null ? 'unrated' : `${rating}/${scale} — below 4-star auto-publish threshold`}).`,
          alt: '',
          cropX: 50,
          cropY: 50,
          ...(externalId ? { externalId } : {}),
        };
        if (externalId) seenExternalIds.add(externalId);
        seenFingerprints.add(fp);
        if (textFp) seenTextFingerprints.add(textFp);
        added.push(record);
        importedCount++;
        if (autoPublish) {
          publishedCount++;
          totalPublished++;
        } else {
          draftCount++;
          totalDrafts++;
        }
      }

      const breakdown = draftCount > 0
        ? ` (${publishedCount} published, ${draftCount} draft; checked ${result.reviews.length})`
        : ` (checked ${result.reviews.length})`;
      nextPlatforms[platform] = {
        platform,
        source: meta.source,
        label: meta.label,
        url: sources[platform],
        status: result.status,
        adapter: result.adapter,
        lastAttempt: timestamp,
        lastSuccess: result.status === 'ok' ? timestamp : (prev?.lastSuccess ?? null),
        fetchedCount: result.reviews.length,
        importedCount,
        publishedCount,
        draftCount,
        message: importedCount > 0
          ? `Imported ${importedCount} new review${importedCount === 1 ? '' : 's'}${breakdown}.`
          : result.message,
      };
    }

    const combined = added.length ? [...added, ...existing] : existing;
    if (added.length) {
      const saved = await command([
        'EVAL', SAVE_REVIEWS, 7,
        REVIEWS_INDEX,
        'unused:1', 'unused:2', 'unused:3', 'unused:4', 'unused:5', 'unused:6',
        typeof rawReviews === 'string' ? rawReviews : '',
        JSON.stringify(combined),
        '', '', '', 'keep',
      ]);
      if (saved !== 1) throw new Error('review_sync_conflict');
    }

    const nextState: StoredSyncState = {
      lastSyncedAt: timestamp,
      totalImported: added.length,
      publishedCount: totalPublished,
      draftCount: totalDrafts,
      platforms: nextPlatforms,
    };
    await command(['SET', SYNC_STATE_KEY, JSON.stringify(nextState)]);

    const summary: ReviewSyncSummary = {
      lastSyncedAt: timestamp,
      busy: false,
      totalImported: added.length,
      publishedCount: totalPublished,
      draftCount: totalDrafts,
      sources,
      platforms: buildDefaultPlatformStatuses(sources, nextState),
      configuredAdapters: adapterFlags(env),
    };
    return { sync: summary, reviews: [...combined].sort(byFeatured) };
  } finally {
    await command(['EVAL', RELEASE_LOCK_SCRIPT, 1, SYNC_LOCK_KEY, lockToken]).catch(() => {});
  }
}

export function createReviewSyncHandler(options: ReviewSyncOptions = {}) {
  const env = options.env ?? process.env;
  const command = options.command ?? createRedisCommand(env);
  const now = options.now ?? (() => new Date());
  return async (req: ApiRequest, res: ApiResponse): Promise<void> => {
    setHeaders(res);
    const cronOnly = req.query?.cron === '1';

    if (cronOnly) {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        res.status(405).json({ error: 'Method not allowed.' });
        return;
      }
      if (!cronAuthorized(req, env)) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
    } else {
      if (req.method !== 'GET' && req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        res.status(405).json({ error: 'Method not allowed.' });
        return;
      }
    }

    const isCron = req.method === 'GET' && cronAuthorized(req, env);
    if (!isCron) {
      const adminOk = await authorizeAdmin(req, env, command);
      if (!adminOk || (req.method === 'POST' && !sameOrigin(req))) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }
    }

    if (!configured(env)) {
      res.status(503).json({ error: 'Review storage is unavailable.' });
      return;
    }

    try {
      if (isCron) {
        const result = await syncAllReviews({ ...options, env, command, now });
        res.status(200).json({ ok: true, ...result.sync });
        return;
      }

      if (req.method === 'GET') {
        res.status(200).json({ sync: await getReviewSyncSummary(command, env) });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      if (body.action === 'config') {
        const incoming = body.sources as Record<string, unknown> | undefined;
        if (!incoming || typeof incoming !== 'object') {
          res.status(400).json({ error: 'Provide review source URLs.' });
          return;
        }
        const current = await loadSyncSources(command, env);
        const updated: ReviewSyncSources = { ...current };
        for (const platform of SYNC_PLATFORMS) {
          if (incoming[platform] === undefined) continue;
          const validated = validatePlatformUrl(platform, incoming[platform]);
          if (validated === null) {
            res.status(400).json({ error: `Enter a valid HTTPS ${PLATFORM_META[platform].label} URL.` });
            return;
          }
          updated[platform] = validated;
        }
        await command(['SET', SYNC_CONFIG_KEY, JSON.stringify(updated)]);
        res.status(200).json({ sync: await getReviewSyncSummary(command, env) });
        return;
      }

      const result = await syncAllReviews({ ...options, env, command, now });
      res.status(200).json(result);
    } catch {
      res.status(503).json({ error: 'Review synchronization failed. Existing reviews were kept intact.' });
    }
  };
}
