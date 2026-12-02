export const REVIEW_SOURCES = ['Airbnb', 'Google', 'Booking.com', 'Agoda', 'Facebook', 'Tripadvisor', 'Trip.com', 'Traveloka', 'WhatsApp', 'Direct', 'Other'] as const;
export const REVIEW_STATUSES = ['Draft', 'Published', 'Hidden', 'Archived'] as const;
export const SYNC_PLATFORMS = ['airbnb', 'google', 'booking', 'facebook', 'agoda', 'tripadvisor', 'tripcom', 'traveloka'] as const;
export const MAX_REVIEW_IMAGE_BYTES = 2 * 1024 * 1024;

export type ReviewSource = typeof REVIEW_SOURCES[number];
export type ReviewStatus = typeof REVIEW_STATUSES[number];
export type SyncPlatform = typeof SYNC_PLATFORMS[number];
export type Redaction = { x: number; y: number; width: number; height: number };
export type ReviewOriginal = { id: string; bytes: number; mime: string };
export type ReviewPhoto = { id: string; width: number; height: number };
export type PublicReview = {
  id: string;
  name: string;
  text: string;
  source: ReviewSource;
  sourceName?: string;
  date: string;
  rating: number | null;
  scale: 5 | 10;
  url: string;
  featured: boolean;
  photo?: ReviewPhoto;
  alt: string;
  cropX: number;
  cropY: number;
};
export type ReviewRecord = PublicReview & {
  status: ReviewStatus;
  notes: string;
  approved: boolean;
  revision: string;
  externalId?: string;
  photo?: ReviewPhoto & { bytes: number; mime: string; originalBytes: number; redactions: Redaction[] };
  originals?: ReviewOriginal[];
};

export type ReviewSyncSources = Record<SyncPlatform, string>;

export type ReviewSyncPlatformStatus = {
  platform: SyncPlatform;
  source: ReviewSource;
  label: string;
  url: string;
  status: 'ok' | 'blocked' | 'unconfigured' | 'error';
  adapter: string;
  lastAttempt: string | null;
  lastSuccess: string | null;
  fetchedCount: number;
  importedCount: number;
  publishedCount?: number;
  draftCount?: number;
  message: string;
};

export type ReviewSyncSummary = {
  lastSyncedAt: string | null;
  busy: boolean;
  totalImported: number;
  publishedCount?: number;
  draftCount?: number;
  sources: ReviewSyncSources;
  platforms: ReviewSyncPlatformStatus[];
  configuredAdapters: {
    apify: boolean;
    facebookGraph: boolean;
    scrapingBee: boolean;
    scraperApi: boolean;
    customFeed: boolean;
  };
};

export const DEFAULT_REVIEW_SYNC_SOURCES: ReviewSyncSources = {
  airbnb: 'https://www.airbnb.com/rooms/1817049407925156122',
  google: 'https://www.google.com/maps/place/MoonCrab+Siargao/@9.7925151,126.1501362,17z/data=!3m1!4b1!4m9!3m8!1s0x3303f700036addbd:0x51c744aae965327f!5m2!4m1!1i2!8m2!3d9.7925151!4d126.1527111!16s%2Fg%2F11nc451k1v',
  booking: 'https://www.booking.com/hotel/ph/moon-crab-homestay.en-gb.html',
  facebook: 'https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr',
  agoda: 'https://www.agoda.com/moon-crab-homestay/hotel/siargao-island-ph.html',
  tripadvisor: '',
  tripcom: '',
  traveloka: '',
};

export function reviewImageUrl(review: PublicReview, kind: 'thumb' | 'full'): string {
  return '/api/config?reviewImage=' + encodeURIComponent(review.id) + '&asset=' + encodeURIComponent(review.photo?.id ?? '') + '&size=' + kind;
}
