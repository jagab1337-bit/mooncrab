import { createHash, randomUUID } from 'node:crypto';
import {
  calendarKeys, configured, isValidDate, manilaDate, monthRange, setHeaders, unavailable,
} from './availability.ts';
import type { ApiRequest, ApiResponse, RedisCommand } from './availability.ts';
import { normalizePhone, readBusinessSettings } from './business-settings.ts';
import { stayNights } from './booking-requests.ts';
import {
  CLAIM_MILLISECONDS, EMAIL_JOB_PREFIX, EMAIL_OUTBOX_INDEX, EMAIL_PENDING_KEY, ENQUEUE_EMAIL_JOB_LUA,
  prepareBookingEmailJobs, prepareEmailJob, processBookingEmails, processConfirmationEmail, processReservationEmail,
} from './email-outbox.ts';
import type { EmailOptions } from './email-outbox.ts';
import type { EmailBooking } from './email-templates.ts';
import { DIRECT_POLICY, externalSource, hasRecordedDirectPolicy, MANUAL_SOURCES, readStoredPayment, validPayment } from '../shared/booking-terms.ts';
import type { BookingAgreement, BookingPayment } from '../shared/booking-terms.ts';
import { calculatePickupPricing, PICKUP_RATES } from '../shared/pickup-pricing.ts';
import type { PickupPricingSnapshot, PickupRateTier } from '../shared/pickup-pricing.ts';
import { isLocale } from '../shared/locale-data.ts';

export const PICKUP_REQUEST_PREFIX = 'mooncrab:pickup:request:';
export const PICKUP_REQUEST_INDEX = 'mooncrab:pickup:requests';
export const PICKUP_BOOKING_ARCHIVES = 'mooncrab:pickup:booking-archives';
export const PICKUP_IDEMPOTENCY_PREFIX = 'mooncrab:pickup:idempotency:';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i;

export interface PickupBookingRequest {
  id: string;
  resource: 'pickup';
  room: 'STRADA';
  checkIn: string;
  checkOut: string;
  days: number;
  isMooncrabGuest: boolean;
  rateTier: PickupRateTier;
  longTermNegotiable: boolean;
  name: string;
  email: string;
  phone?: string;
  whatsapp?: boolean;
  message: string;
  pricing: PickupPricingSnapshot;
  agreement?: BookingAgreement;
  payment?: BookingPayment;
  source?: string;
  manual?: true;
  declineReason?: string;
  locale?: string;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

function jsonRequest(req: ApiRequest): boolean {
  const contentType = req.headers['content-type'];
  return typeof contentType === 'string' && contentType.split(';')[0].trim().toLowerCase() === 'application/json';
}

function resultArray(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error('Invalid store response');
  return value;
}

function requestExpiry(checkOut: string): number {
  return Math.floor(Date.parse(`${checkOut}T00:00:00+08:00`) / 1000) + 90 * 86_400;
}

function safePickupRecord(value: unknown): PickupBookingRequest {
  if (typeof value !== 'string') throw new Error('Invalid pickup request record');
  const record = JSON.parse(value) as PickupBookingRequest;
  if (!record || typeof record.id !== 'string' || !UUID.test(record.id)
    || record.resource !== 'pickup' || record.room !== 'STRADA'
    || !isValidDate(record.checkIn) || !isValidDate(record.checkOut) || record.checkOut <= record.checkIn
    || !['pending', 'confirmed', 'declined', 'cancelled'].includes(record.status)
    || typeof record.name !== 'string' || typeof record.email !== 'string'
    || typeof record.message !== 'string' || typeof record.createdAt !== 'string' || typeof record.updatedAt !== 'string'
    || typeof record.isMooncrabGuest !== 'boolean'
    || (record.rateTier !== 'guest' && record.rateTier !== 'standard')) {
    throw new Error('Invalid pickup request record');
  }
  const days = stayNights(record.checkIn, record.checkOut).length;
  const optional: Partial<PickupBookingRequest> = {};
  if (record.phone !== undefined) {
    if (!normalizePhone(record.phone) || typeof record.whatsapp !== 'boolean') throw new Error('Invalid contact record');
    optional.phone = record.phone;
    optional.whatsapp = record.whatsapp;
  }
  if (record.manual === true) {
    if (typeof record.source !== 'string' || !record.source || record.source.length > 60) throw new Error('Invalid booking source');
    optional.manual = true;
    optional.source = record.source;
  }
  if (record.agreement !== undefined) {
    const { version, acceptedAt, recordedBy } = record.agreement;
    if (typeof version !== 'string' || typeof acceptedAt !== 'string' || !Number.isFinite(Date.parse(acceptedAt)) || !['guest', 'host'].includes(recordedBy)) {
      throw new Error('Invalid booking agreement');
    }
    optional.agreement = { version, acceptedAt, recordedBy };
  }
  if (record.payment !== undefined) {
    const payment = readStoredPayment(record.payment);
    if (!payment) throw new Error('Invalid booking payment');
    optional.payment = payment;
  }
  if (typeof record.declineReason === 'string') optional.declineReason = record.declineReason;
  if (isLocale(record.locale)) optional.locale = record.locale;
  const pricing = record.pricing ?? calculatePickupPricing(days, record.isMooncrabGuest, record.createdAt);
  return {
    id: record.id,
    resource: 'pickup',
    room: 'STRADA',
    checkIn: record.checkIn,
    checkOut: record.checkOut,
    days,
    isMooncrabGuest: record.isMooncrabGuest,
    rateTier: record.rateTier,
    longTermNegotiable: days > PICKUP_RATES.longTermThresholdDays,
    name: record.name,
    email: record.email,
    message: record.message,
    pricing,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    ...optional,
  };
}

function toPickupEmailBooking(record: PickupBookingRequest): EmailBooking {
  return {
    ...record,
    resource: 'pickup',
    room: 'STRADA',
    days: record.days,
    pricing: { ...record.pricing, nights: record.days },
  };
}

const CREATE_PICKUP_REQUEST_SCRIPT = `${ENQUEUE_EMAIL_JOB_LUA}
if redis.call('GET', KEYS[1]) ~= '1' then return {'unavailable'} end
local previous = redis.call('GET', KEYS[4])
if previous then
  local prior = cjson.decode(previous)
  if prior.digest ~= ARGV[4] then return {'idempotency_conflict'} end
  return {'duplicate', prior.id, redis.call('GET', '${PICKUP_REQUEST_PREFIX}' .. prior.id) or ''}
end
local dates = cjson.decode(ARGV[2])
for _, date in ipairs(dates) do
  if redis.call('SISMEMBER', KEYS[2], date) == 1 or redis.call('SISMEMBER', KEYS[3], date) == 1 then return {'conflict'} end
end
if tonumber(redis.call('GET', KEYS[7]) or '0') >= 5 then return {'rate_limited'} end
if ARGV[6] == '1' and tonumber(redis.call('GET', KEYS[8]) or '0') >= 20 then return {'rate_limited'} end
redis.call('INCR', KEYS[7])
redis.call('EXPIRE', KEYS[7], 3600)
if ARGV[6] == '1' then redis.call('INCR', KEYS[8]); redis.call('EXPIRE', KEYS[8], 3600) end
redis.call('SET', KEYS[5], ARGV[1])
redis.call('EXPIREAT', KEYS[5], ARGV[7])
redis.call('ZADD', KEYS[6], ARGV[3], ARGV[5])
redis.call('SET', KEYS[4], cjson.encode({id=ARGV[5], digest=ARGV[4]}))
redis.call('EXPIREAT', KEYS[4], ARGV[7])
if ARGV[8] and ARGV[8] ~= '' then
  local jobs = cjson.decode(ARGV[8])
  for _, job in ipairs(jobs) do
    enqueueEmail(job, '${EMAIL_JOB_PREFIX}', KEYS[9], KEYS[10], ARGV[3])
  end
end
return {'created', ARGV[5], ARGV[1]}
`;

const LIST_PICKUP_PAGE_SCRIPT = `
local filters = cjson.decode(ARGV[1])
local rows, ranges = {}, {}
local pending, upcoming, matched = 0, 0, 0
local ids = redis.call('ZREVRANGE', KEYS[1], 0, -1)
for _, id in ipairs(ids) do
  local raw = redis.call('GET', ARGV[2] .. id)
  if raw then
    local booking = cjson.decode(raw)
    local marker = redis.call('HGET', KEYS[2], id)
    local archive = marker and cjson.decode(marker) or nil
    local active = not archive or not archive.active
    if active and booking.status == 'pending' then
      pending = pending + 1
      if booking.checkOut > filters.today then table.insert(ranges, {booking.checkIn, booking.checkOut}) end
    end
    if booking.status == 'confirmed' and booking.checkOut > filters.today then upcoming = upcoming + 1 end
    local source = booking.source or 'Website'
    local tierLabel = booking.isMooncrabGuest and 'guest mooncrab' or 'standard'
    local search = string.lower(table.concat({booking.name, booking.email, id, booking.phone or '', 'strada pickup', tierLabel, source}, ' '))
    local date = archive and (archive.date or string.sub(archive.at, 1, 10)) or ''
    local filtered = (filters.view == 'all' or (filters.view == 'active' and active) or (filters.view == 'archived' and not active))
      and (filters.status == '' or booking.status == filters.status)
      and (filters.rateTier == '' or booking.rateTier == filters.rateTier)
      and (filters.source == '' or string.lower(source) == filters.source)
      and (filters.start == '' or booking.checkOut > filters.start)
      and (filters.endDate == '' or booking.checkIn <= filters.endDate)
      and (filters.archived == '' or (not active and date == filters.archived))
      and string.find(search, filters.search, 1, true)
    if (filters.id ~= '' and id == filters.id) or (filters.id == '' and filtered) then
      if matched >= filters.offset and #rows < filters.size then table.insert(rows, {raw, active and '' or archive.at}) end
      matched = matched + 1
    end
  end
end
return {rows, matched, pending, upcoming, ranges}
`;

const ARCHIVE_PICKUP_SCRIPT = `
local ids = cjson.decode(ARGV[1])
for _, id in ipairs(ids) do
  if not redis.call('GET', ARGV[4] .. id) then return 0 end
end
for _, id in ipairs(ids) do
  local raw = redis.call('HGET', KEYS[1], id)
  local archived = raw and cjson.decode(raw) or nil
  if ARGV[2] == 'archive' and (not archived or not archived.active) then
    redis.call('HSET', KEYS[1], id, cjson.encode({active=true, at=ARGV[3], date=ARGV[5]}))
    redis.call('PERSIST', ARGV[4] .. id)
  elseif ARGV[2] == 'restore' and archived and archived.active then
    archived.active = false
    archived.restoredAt = ARGV[3]
    redis.call('HSET', KEYS[1], id, cjson.encode(archived))
  end
end
return #ids
`;

const CREATE_MANUAL_PICKUP_SCRIPT = `${ENQUEUE_EMAIL_JOB_LUA}
local previous = redis.call('GET', KEYS[1])
if previous then
  if cjson.decode(previous).manualDigest == ARGV[2] then return {'duplicate', previous} end
  return {'idempotency_conflict'}
end
local record = cjson.decode(ARGV[1])
local dates = cjson.decode(ARGV[3])
if record.status == 'confirmed' and #dates > 0 then
  if redis.call('GET', KEYS[4]) ~= '1' then return {'unavailable'} end
  for _, date in ipairs(dates) do
    if redis.call('SISMEMBER', KEYS[2], date) == 1 or redis.call('SISMEMBER', KEYS[3], date) == 1 then return {'conflict'} end
  end
  for _, date in ipairs(dates) do
    redis.call('SADD', KEYS[3], date)
    redis.call('HSET', KEYS[6], date, record.rateTier)
  end
end
redis.call('SET', KEYS[1], ARGV[1])
redis.call('ZADD', KEYS[5], ARGV[4], record.id)
if ARGV[5] and ARGV[5] ~= '' then
  enqueueEmail(cjson.decode(ARGV[5]), '${EMAIL_JOB_PREFIX}', KEYS[7], KEYS[8], ARGV[4])
end
return {'created', ARGV[1]}
`;

const ACTION_PICKUP_SCRIPT = `${ENQUEUE_EMAIL_JOB_LUA}
local raw = redis.call('GET', KEYS[1])
if not raw then return {'not_found'} end
local record = cjson.decode(raw)
local action = ARGV[1]
if action == 'payment' then
  if record.status ~= 'confirmed' or record.updatedAt ~= ARGV[6] then return {'already_actioned'} end
  record.payment = cjson.decode(ARGV[5])
elseif action == 'cancel' then
  if record.status ~= 'confirmed' then return {'already_actioned'} end
  local jobRaw = KEYS[8] and redis.call('GET', KEYS[8]) or nil
  if jobRaw then
    local job = cjson.decode(jobRaw)
    if job.status == 'sending' and tonumber(job.attemptStartedAt or 0) + tonumber(ARGV[12]) >= tonumber(ARGV[11]) then return {'email_sending'} end
    if job.status == 'queued' then
      job.status = 'suppressed'; job.updatedAt = ARGV[3]; job.lastError = 'The reservation was cancelled before sending.'
      redis.call('SET', KEYS[8], cjson.encode(job)); if redis.call('HEXISTS', '${PICKUP_BOOKING_ARCHIVES}', job.bookingId) == 0 then redis.call('EXPIREAT', KEYS[8], job.expiresAtUnix) end
      redis.call('ZREM', KEYS[7], job.id)
    end
  end
  local dates = cjson.decode(ARGV[2])
  for _, date in ipairs(dates) do
    if not record.blockedFrom or date >= record.blockedFrom then
      redis.call('SREM', KEYS[3], date)
      redis.call('HDEL', KEYS[5], date)
    end
  end
  record.status = 'cancelled'
elseif action == 'confirm' then
  if record.status ~= 'pending' or record.updatedAt ~= ARGV[6] then return {'already_actioned'} end
  if redis.call('GET', KEYS[4]) ~= '1' then return {'unavailable'} end
  local dates = cjson.decode(ARGV[2])
  for _, date in ipairs(dates) do
    if redis.call('SISMEMBER', KEYS[2], date) == 1 or redis.call('SISMEMBER', KEYS[3], date) == 1 then return {'conflict'} end
  end
  for _, date in ipairs(dates) do
    redis.call('SADD', KEYS[3], date)
    redis.call('HSET', KEYS[5], date, record.rateTier)
  end
  record.status = 'confirmed'
  record.payment = cjson.decode(ARGV[5])
elseif action == 'decline' then
  if record.status ~= 'pending' then return {'already_actioned'} end
  record.status = 'declined'
  if ARGV[7] ~= '' then record.declineReason = ARGV[7] end
elseif action == 'edit' then
  if record.updatedAt ~= ARGV[6] then return {'already_actioned'} end
  local patch = cjson.decode(ARGV[8])
  local oldDates = cjson.decode(ARGV[9])
  local newDates = cjson.decode(ARGV[2])
  if record.status == 'confirmed' then
    if redis.call('GET', KEYS[4]) ~= '1' then return {'unavailable'} end
    local oldSet = {}
    for _, date in ipairs(oldDates) do oldSet[date] = true end
    for _, date in ipairs(newDates) do
      if redis.call('SISMEMBER', KEYS[2], date) == 1 then return {'conflict'} end
      if redis.call('SISMEMBER', KEYS[3], date) == 1 and not oldSet[date] then return {'conflict'} end
    end
    for _, date in ipairs(oldDates) do
      redis.call('SREM', KEYS[3], date)
      redis.call('HDEL', KEYS[5], date)
    end
    for _, date in ipairs(newDates) do
      redis.call('SADD', KEYS[3], date)
      redis.call('HSET', KEYS[5], date, patch.rateTier)
    end
  end
  record.name = patch.name
  record.email = patch.email
  if patch.phone ~= '' then record.phone = patch.phone; record.whatsapp = patch.whatsapp else record.phone = nil; record.whatsapp = nil end
  record.checkIn = patch.checkIn
  record.checkOut = patch.checkOut
  record.days = patch.days
  record.isMooncrabGuest = patch.isMooncrabGuest
  record.rateTier = patch.rateTier
  record.longTermNegotiable = patch.longTermNegotiable
  record.message = patch.message
  record.pricing = patch.pricing
  if patch.payment then record.payment = patch.payment end
else
  return {'invalid_action'}
end
record.updatedAt = ARGV[3]
local updated = cjson.encode(record)
redis.call('SET', KEYS[1], updated)
if not record.manual and redis.call('HEXISTS', '${PICKUP_BOOKING_ARCHIVES}', record.id) == 0 then
  redis.call('EXPIREAT', KEYS[1], ARGV[4])
end
if ARGV[10] and ARGV[10] ~= '' then
  enqueueEmail(cjson.decode(ARGV[10]), '${EMAIL_JOB_PREFIX}', KEYS[6], KEYS[7], ARGV[11])
end
return {'updated', updated}
`;

export async function handlePublicPickupRequest(
  req: ApiRequest,
  res: ApiResponse,
  env: Record<string, string | undefined>,
  command: RedisCommand,
  currentTime: Date,
  emailOptions: EmailOptions = { env, command, now: () => currentTime },
): Promise<void> {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || body.policyAccepted !== true || body.policyVersion !== DIRECT_POLICY.version) {
    res.status(400).json({ error: 'Review and agree to the current booking and cancellation policy before submitting.' });
    return;
  }
  const { checkIn, checkOut, idempotencyKey } = body;
  const range = monthRange(currentTime);
  const days = isValidDate(checkIn) && isValidDate(checkOut) && checkOut > checkIn ? stayNights(checkIn, checkOut) : [];
  const isMooncrabGuest = body.isMooncrabGuest;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = normalizePhone(body.phone);
  const message = body.message === undefined ? '' : body.message;
  if (!isValidDate(checkIn) || !isValidDate(checkOut) || checkIn < range.today || checkOut > range.lastDate
    || days.length < PICKUP_RATES.minimumDays || days.length > PICKUP_RATES.maxDays
    || typeof isMooncrabGuest !== 'boolean' || typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey)
    || name.length < 2 || name.length > 100 || /[\u0000-\u001f]/.test(name)
    || email.length > 254 || !EMAIL.test(email)
    || !phone || typeof body.whatsapp !== 'boolean'
    || typeof message !== 'string' || message.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(message)) {
    res.status(400).json({ error: 'Enter your full name, valid email and international phone, and rental dates of 1–90 days within the next 24 months.' });
    return;
  }
  if (!configured(env)) { unavailable(res); return; }
  const keys = calendarKeys('pickup');
  try {
    const pricing = calculatePickupPricing(days.length, isMooncrabGuest, currentTime.toISOString());
    const id = randomUUID();
    const timestamp = currentTime.toISOString();
    const record: PickupBookingRequest = {
      id,
      resource: 'pickup',
      room: 'STRADA',
      checkIn,
      checkOut,
      days: days.length,
      isMooncrabGuest,
      rateTier: pricing.rateTier,
      longTermNegotiable: pricing.longTermNegotiable,
      name,
      email,
      phone,
      whatsapp: body.whatsapp,
      message: message.trim(),
      pricing,
      agreement: { version: DIRECT_POLICY.version, acceptedAt: timestamp, recordedBy: 'guest' },
      ...(isLocale(body.locale) && body.locale !== 'en' ? { locale: body.locale } : {}),
      status: 'pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const hash = (value: string) => createHash('sha256').update(value).digest('hex');
    const forwarded = req.headers['x-vercel-forwarded-for'];
    const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim().slice(0, 100) : '';
    const hour = Math.floor(currentTime.getTime() / 3_600_000);
    const digest = hash(JSON.stringify({ ...record, id: undefined, createdAt: undefined, updatedAt: undefined, pricing: undefined, locale: undefined, agreement: DIRECT_POLICY.version }));
    const emailJobs = JSON.stringify(prepareBookingEmailJobs(toPickupEmailBooking(record), currentTime));
    const result = resultArray(await command([
      'EVAL', CREATE_PICKUP_REQUEST_SCRIPT, 10,
      keys.initialized, keys.blocked, keys.confirmed,
      `${PICKUP_IDEMPOTENCY_PREFIX}${idempotencyKey.toLowerCase()}`, `${PICKUP_REQUEST_PREFIX}${id}`, PICKUP_REQUEST_INDEX,
      `mooncrab:pickup:rate:email:${hour}:${hash(email)}`,
      `mooncrab:pickup:rate:ip:${hour}:${hash(ip)}`,
      EMAIL_OUTBOX_INDEX, EMAIL_PENDING_KEY,
      JSON.stringify(record), JSON.stringify(days), currentTime.getTime(), digest, id, ip ? '1' : '0', requestExpiry(checkOut), emailJobs,
    ]));
    switch (result[0]) {
      case 'created':
      case 'duplicate': {
        const saved = safePickupRecord(result[2]);
        if (result[0] === 'created') {
          // Queue persistence is atomic with the pickup request. SMTP failures never roll it back.
          try { await processBookingEmails(saved.id, emailOptions); } catch { /* Retry through the durable outbox. */ }
        }
        res.status(result[0] === 'created' ? 201 : 200).json({
          id: result[1],
          status: saved.status,
          resource: 'pickup',
          room: 'STRADA',
          checkIn: saved.checkIn,
          checkOut: saved.checkOut,
          days: saved.days,
          isMooncrabGuest: saved.isMooncrabGuest,
          rateTier: saved.rateTier,
          longTermNegotiable: saved.longTermNegotiable,
          pricing: saved.pricing,
        });
        return;
      }
      case 'conflict':
        res.status(409).json({ error: 'Those dates are no longer available for the Strada pickup. Please choose another range.' });
        return;
      case 'idempotency_conflict':
        res.status(409).json({ error: 'This request was already used for different details. Please refresh and try again.' });
        return;
      case 'rate_limited':
        res.setHeader('Retry-After', '3600');
        res.status(429).json({ error: 'Too many requests. Please try again later.' });
        return;
      default:
        unavailable(res);
    }
  } catch {
    unavailable(res);
  }
}

export async function handleAdminPickupRequests(
  req: ApiRequest,
  res: ApiResponse,
  options: EmailOptions,
  command: RedisCommand,
  at: Date,
): Promise<void> {
  const keys = calendarKeys('pickup');
  try {
    if (req.method === 'GET') {
      const str = (key: string, max: number) => typeof req.query?.[key] === 'string' ? String(req.query[key]).trim().slice(0, max) : '';
      const view = str('view', 16) || 'active';
      const status = str('status', 16);
      const rateTier = str('rateTier', 16);
      const id = str('id', 36);
      const source = str('source', 60).toLowerCase();
      const start = str('start', 10);
      const endDate = str('end', 10);
      const archived = str('archived', 10);
      const offset = Number(str('offset', 8) || 0);
      const size = Number(str('size', 2) || 25);
      if (!['active', 'archived', 'all'].includes(view)
        || (status && !['pending', 'confirmed', 'declined', 'cancelled'].includes(status))
        || (rateTier && !['guest', 'standard'].includes(rateTier))
        || (id && !UUID.test(id)) || ![10, 25, 50].includes(size) || !Number.isSafeInteger(offset) || offset < 0
        || [start, endDate, archived].some(date => date && !isValidDate(date)) || (start && endDate && start > endDate)) {
        res.status(400).json({ error: 'Check the pickup booking filters.' });
        return;
      }
      const result = await command(['EVAL', LIST_PICKUP_PAGE_SCRIPT, 2, PICKUP_REQUEST_INDEX, PICKUP_BOOKING_ARCHIVES,
        JSON.stringify({ view, status, rateTier, id, source, start, endDate, archived, offset, size, search: str('search', 180).toLowerCase(), today: manilaDate(at) }),
        PICKUP_REQUEST_PREFIX]);
      if (!Array.isArray(result) || !Array.isArray(result[0])) throw new Error('Invalid pickup booking results');
      const requests = result[0].map(([raw, archivedAt]) => ({ ...safePickupRecord(raw), ...(archivedAt ? { archivedAt } : {}) }));
      res.status(200).json({ requests, total: Number(result[1]), pending: Number(result[2]), upcoming: Number(result[3]), pendingRanges: result[4] });
      return;
    }

    if (!jsonRequest(req)) { res.status(415).json({ error: 'Send an application/json request.' }); return; }
    const body = req.body as Record<string, unknown> | undefined;

    if (req.method === 'POST') {
      if (!body || typeof body !== 'object' || Array.isArray(body)) { res.status(400).json({ error: 'Provide manual pickup booking details.' }); return; }
      if (body.action === 'archive' || body.action === 'restore') {
        if (!Array.isArray(body.ids) || !body.ids.length || body.ids.length > 50 || body.ids.some(id => typeof id !== 'string' || !UUID.test(id))) {
          res.status(400).json({ error: 'Select up to 50 pickup bookings.' }); return;
        }
        const ids = [...new Set(body.ids.map(id => id.toLowerCase()))];
        const changed = await command(['EVAL', ARCHIVE_PICKUP_SCRIPT, 1, PICKUP_BOOKING_ARCHIVES, JSON.stringify(ids), String(body.action), at.toISOString(), PICKUP_REQUEST_PREFIX, manilaDate(at)]);
        if (changed !== ids.length) { res.status(404).json({ error: 'A pickup booking could not be found. Refresh the list.' }); return; }
        res.status(200).json({ changed: ids.length });
        return;
      }

      const { checkIn, checkOut, status, payment, idempotencyKey } = body;
      const range = monthRange(at);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const phone = body.phone ? normalizePhone(body.phone) : '';
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      const rateTier = body.rateTier === 'guest' ? 'guest' : body.rateTier === 'standard' ? 'standard' : null;
      const days = isValidDate(checkIn) && isValidDate(checkOut) && checkOut > checkIn ? stayNights(checkIn, checkOut) : [];
      if (!isValidDate(checkIn) || !isValidDate(checkOut) || checkIn < '1900-01-01' || checkOut > range.lastDate
        || !days.length || days.length > PICKUP_RATES.maxDays || !rateTier
        || name.length < 2 || name.length > 100 || /[\u0000-\u001f]/.test(name)
        || email.length > 254 || (email && !EMAIL.test(email))
        || phone === null || message.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(message)
        || !validPayment(payment) || typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey)
        || (status !== 'confirmed' && status !== 'pending' && status !== 'cancelled' && status !== 'declined')) {
        res.status(400).json({ error: 'Enter valid renter details, dates, rate tier, status, and payment amounts.' });
        return;
      }
      const settings = await readBusinessSettings(command);
      const source = [...MANUAL_SOURCES, ...settings.bookingSources].find(candidate => candidate === body.source);
      if (!source) { res.status(400).json({ error: 'Choose a configured booking source.' }); return; }
      const provider = externalSource(source);
      const accepted = !provider && body.policyAccepted === true && body.policyVersion === DIRECT_POLICY.version;
      const activeDays = days.filter(day => day >= range.today);
      const timestamp = at.toISOString();
      const pricing = calculatePickupPricing(days.length, rateTier === 'guest', timestamp);
      const record: PickupBookingRequest = {
        id: idempotencyKey.toLowerCase(),
        resource: 'pickup',
        room: 'STRADA',
        checkIn,
        checkOut,
        days: days.length,
        isMooncrabGuest: rateTier === 'guest',
        rateTier,
        longTermNegotiable: days.length > PICKUP_RATES.longTermThresholdDays,
        name,
        email,
        status,
        message,
        pricing,
        manual: true,
        source,
        payment: { totalCents: payment.totalCents, receivedCents: payment.receivedCents },
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(phone ? { phone, whatsapp: body.whatsapp === true } : {}),
        ...(accepted ? { agreement: { version: DIRECT_POLICY.version, acceptedAt: timestamp, recordedBy: 'host' } } : {}),
      };
      const sendEmail = body.sendEmail === true;
      if (sendEmail && (status !== 'confirmed' || !email || !accepted || checkIn < range.today)) {
        res.status(400).json({ error: 'To send a confirmation, choose a current or upcoming direct rental, provide the renter email, and record their policy agreement.' });
        return;
      }
      const manualDigest = createHash('sha256').update(JSON.stringify({ ...record, createdAt: undefined, updatedAt: undefined, agreement: record.agreement?.version, sendEmail })).digest('hex');
      const manualEmailJob = sendEmail ? JSON.stringify(prepareEmailJob(toPickupEmailBooking({ ...record, status: 'confirmed' }), 'confirmation', at)) : '';
      const result = resultArray(await command([
        'EVAL', CREATE_MANUAL_PICKUP_SCRIPT, 8,
        `${PICKUP_REQUEST_PREFIX}${record.id}`, keys.blocked, keys.confirmed, keys.initialized, PICKUP_REQUEST_INDEX, keys.confirmedSources,
        EMAIL_OUTBOX_INDEX, EMAIL_PENDING_KEY,
        JSON.stringify({ ...record, manualDigest, blockedFrom: range.today }), manualDigest, JSON.stringify(activeDays), at.getTime(), manualEmailJob,
      ]));
      if (result[0] === 'conflict') { res.status(409).json({ error: 'These pickup dates overlap an existing blocked or confirmed rental.' }); return; }
      if (result[0] === 'idempotency_conflict') { res.status(409).json({ error: 'This entry has already been used. Refresh bookings before adding another.' }); return; }
      if (result[0] !== 'created' && result[0] !== 'duplicate') { unavailable(res); return; }
      const saved = safePickupRecord(result[1]);
      const confirmationEmail = sendEmail && result[0] === 'created' ? await processConfirmationEmail(saved.id, options) : undefined;
      res.status(result[0] === 'created' ? 201 : 200).json({ request: saved, ...(confirmationEmail ? { confirmationEmail } : {}) });
      return;
    }

    if (!body || typeof body !== 'object' || typeof body.id !== 'string' || !UUID.test(body.id) || typeof body.action !== 'string'
      || !['confirm', 'decline', 'cancel', 'payment', 'edit'].includes(body.action)) {
      res.status(400).json({ error: 'Provide a pickup booking ID and valid action.' });
      return;
    }
    const key = `${PICKUP_REQUEST_PREFIX}${body.id}`;
    const raw = await command(['GET', key]);
    if (raw === null) { res.status(404).json({ error: 'Pickup booking not found.' }); return; }
    const record = safePickupRecord(raw);
    const range = monthRange(at);
    if (body.action === 'confirm' && record.checkIn < range.today) {
      res.status(409).json({ error: 'This rental start date is in the past. Edit the dates before confirming.' });
      return;
    }
    const payment = validPayment(body.payment) ? { totalCents: body.payment.totalCents, receivedCents: body.payment.receivedCents } : undefined;
    if ((body.action === 'confirm' || body.action === 'payment') && (!payment || typeof body.expectedUpdatedAt !== 'string')) {
      res.status(400).json({ error: 'Enter the agreed rental total and any payment actually received.' });
      return;
    }
    const declineReason = body.action === 'decline' && typeof body.reason === 'string' ? body.reason.trim() : '';
    if (declineReason.length > 600 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(declineReason)) {
      res.status(400).json({ error: 'Enter a decline reason of up to 600 characters.' });
      return;
    }

    let actionDays = stayNights(record.checkIn, record.checkOut);
    let oldDays: string[] = [];
    let editPatch: Record<string, unknown> | null = null;
    if (body.action === 'edit') {
      if (typeof body.expectedUpdatedAt !== 'string') {
        res.status(400).json({ error: 'Refresh bookings before editing this entry.' });
        return;
      }
      const nextCheckIn = typeof body.checkIn === 'string' ? body.checkIn : record.checkIn;
      const nextCheckOut = typeof body.checkOut === 'string' ? body.checkOut : record.checkOut;
      const nextName = typeof body.name === 'string' ? body.name.trim() : record.name;
      const nextEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : record.email;
      const nextPhone = body.phone === undefined ? (record.phone ?? '') : (body.phone ? normalizePhone(body.phone) : '');
      const nextWhatsapp = typeof body.whatsapp === 'boolean' ? body.whatsapp : Boolean(record.whatsapp);
      const nextRateTier: PickupRateTier | null = body.rateTier === 'guest' ? 'guest' : body.rateTier === 'standard' ? 'standard' : record.rateTier;
      const nextMessage = typeof body.message === 'string' ? body.message.trim() : record.message;
      const nextDays = isValidDate(nextCheckIn) && isValidDate(nextCheckOut) && nextCheckOut > nextCheckIn ? stayNights(nextCheckIn, nextCheckOut) : [];
      if (!isValidDate(nextCheckIn) || !isValidDate(nextCheckOut) || nextCheckOut > range.lastDate
        || !nextDays.length || nextDays.length > PICKUP_RATES.maxDays
        || nextName.length < 2 || nextName.length > 100 || /[\u0000-\u001f]/.test(nextName)
        || nextEmail.length > 254 || (nextEmail && !EMAIL.test(nextEmail))
        || nextPhone === null || nextMessage.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(nextMessage)) {
        res.status(400).json({ error: 'Enter valid renter details, dates (1–90 days), and rate tier.' });
        return;
      }
      oldDays = actionDays;
      actionDays = nextDays;
      const nextPricing = calculatePickupPricing(nextDays.length, nextRateTier === 'guest', record.createdAt);
      editPatch = {
        name: nextName,
        email: nextEmail,
        phone: nextPhone || '',
        whatsapp: nextWhatsapp,
        checkIn: nextCheckIn,
        checkOut: nextCheckOut,
        days: nextDays.length,
        isMooncrabGuest: nextRateTier === 'guest',
        rateTier: nextRateTier,
        longTermNegotiable: nextDays.length > PICKUP_RATES.longTermThresholdDays,
        message: nextMessage,
        pricing: nextPricing,
        ...(payment ? { payment } : {}),
      };
    }

    const provider = externalSource(record.source);
    const sendEmail = body.action === 'confirm' && !provider && (!record.manual || body.sendEmail === true) && EMAIL.test(record.email);
    const declineEmail = body.action === 'decline' && !record.manual && EMAIL.test(record.email);
    const cancellationEmail = body.action === 'cancel' && record.status === 'confirmed' && !provider && EMAIL.test(record.email);
    if (sendEmail && record.manual && !hasRecordedDirectPolicy(record.agreement?.version)) {
      res.status(400).json({ error: 'A valid renter email and, for manual entries, a recorded direct-booking policy agreement are required.' });
      return;
    }
    const emailJob = sendEmail
      ? JSON.stringify(prepareEmailJob(toPickupEmailBooking({ ...record, status: 'confirmed', payment }), 'confirmation', at))
      : declineEmail
        ? JSON.stringify(prepareEmailJob(toPickupEmailBooking({ ...record, status: 'declined', declineReason }), 'decline', at))
        : cancellationEmail
          ? JSON.stringify(prepareEmailJob(toPickupEmailBooking({ ...record, status: 'cancelled' }), 'cancellation', at))
          : '';

    const expectedUpdatedAt = typeof body.expectedUpdatedAt === 'string' ? body.expectedUpdatedAt : record.updatedAt;
    const result = resultArray(await command([
      'EVAL', ACTION_PICKUP_SCRIPT, 8,
      key, keys.blocked, keys.confirmed, keys.initialized, keys.confirmedSources,
      EMAIL_OUTBOX_INDEX, EMAIL_PENDING_KEY, `${EMAIL_JOB_PREFIX}${record.id}:confirmation`,
      body.action, JSON.stringify(actionDays), at.toISOString(), requestExpiry(editPatch ? String(editPatch.checkOut) : record.checkOut),
      JSON.stringify(payment ?? null), expectedUpdatedAt, declineReason,
      JSON.stringify(editPatch), JSON.stringify(oldDays),
      emailJob, at.getTime(), CLAIM_MILLISECONDS,
    ]));
    switch (result[0]) {
      case 'updated': {
        const saved = safePickupRecord(result[1]);
        const confirmationEmail = sendEmail ? await processConfirmationEmail(saved.id, options) : undefined;
        const declineSubmission = declineEmail ? await processReservationEmail(saved.id, 'decline', options) : undefined;
        const cancellationSubmission = cancellationEmail ? await processReservationEmail(saved.id, 'cancellation', options) : undefined;
        res.status(200).json({
          request: saved,
          ...(sendEmail ? { confirmationEmail } : {}),
          ...(declineEmail ? { declineEmail: declineSubmission } : {}),
          ...(cancellationEmail ? { cancellationEmail: cancellationSubmission } : {}),
        });
        return;
      }
      case 'not_found':
        res.status(404).json({ error: 'Pickup booking not found.' });
        return;
      case 'conflict':
        res.status(409).json({ error: 'Those pickup dates are already blocked. Choose open dates.' });
        return;
      case 'already_actioned':
        res.status(409).json({ error: 'This pickup booking was already updated. Refresh the list.' });
        return;
      case 'email_sending':
        res.status(409).json({ error: 'The confirmation email is currently being submitted. Refresh after the attempt finishes before cancelling.' });
        return;
      default:
        unavailable(res);
    }
  } catch {
    if (req.method === 'GET') {
      res.setHeader('Retry-After', '60');
      res.status(503).json({ error: 'Pickup bookings could not load. Use Refresh requests to try again.' });
    } else {
      unavailable(res);
    }
  }
}
