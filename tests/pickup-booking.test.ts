import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminAvailabilityHandler, createAvailabilityHandler } from '../server/availability.ts';
import type { ApiRequest, Environment, RedisCommand } from '../server/availability.ts';
import { createAdminBookingRequestsHandler, createBookingRequestHandler } from '../server/booking-requests.ts';
import { DIRECT_POLICY } from '../shared/booking-terms.ts';

const now = () => new Date('2026-11-17T18:00:00.000Z');
const env: Environment = {
  UPSTASH_REDIS_REST_URL: 'https://calendar.example.invalid',
  UPSTASH_REDIS_REST_TOKEN: 'test-redis-token',
  BOOKING_ADMIN_TOKEN: 'test-admin-token',
};

function response() {
  return {
    code: 200,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) { this.headers[name.toLowerCase()] = value; },
    status(code: number) { this.code = code; return this; },
    json(body: unknown) { this.body = body; },
  };
}

function memoryStore() {
  const strings = new Map<string, string>([
    ['mooncrab:availability-initialized', '1'],
    ['mooncrab:pickup:availability-initialized', '1'],
  ]);
  const sets = new Map<string, Set<string>>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Array<{ score: number; member: string }>>();

  const getSet = (k: string) => {
    let s = sets.get(k);
    if (!s) { s = new Set(); sets.set(k, s); }
    return s;
  };
  const getHash = (k: string) => {
    let h = hashes.get(k);
    if (!h) { h = new Map(); hashes.set(k, h); }
    return h;
  };

  const command: RedisCommand = async (args) => {
    const cmd = String(args[0]);
    if (cmd === 'GET') return strings.get(String(args[1])) ?? null;
    if (cmd === 'SET') { strings.set(String(args[1]), String(args[2])); return 'OK'; }
    if (cmd === 'SUNION') {
      const merged = new Set<string>();
      for (const k of args.slice(1)) for (const v of getSet(String(k))) merged.add(v);
      return [...merged];
    }
    if (cmd === 'SMEMBERS') return [...getSet(String(args[1]))];
    if (cmd === 'HGETALL') return [...getHash(String(args[1])).entries()].flat();
    if (cmd === 'EVAL') {
      const script = String(args[1]);
      const numKeys = Number(args[2]);
      const keys = args.slice(3, 3 + numKeys).map(String);
      const argv = args.slice(3 + numKeys);

      if (script.includes('SREM') && script.includes('cjson.decode(ARGV[1])') && keys.length <= 3) {
        const add = JSON.parse(String(argv[0])) as string[];
        const remove = JSON.parse(String(argv[1])) as string[];
        for (const d of add) getSet(keys[0]).add(d);
        for (const d of remove) getSet(keys[0]).delete(d);
        if (argv[2] === '1') strings.set(keys[1], '1');
        return 1;
      }

      if (script.includes('mooncrab:pickup:idempotency:') || script.includes('rate_limited')) {
        if (strings.get(keys[0]) !== '1') return ['unavailable'];
        const dates = JSON.parse(String(argv[1])) as string[];
        for (const d of dates) {
          if (getSet(keys[1]).has(d) || getSet(keys[2]).has(d)) return ['conflict'];
        }
        strings.set(keys[4], String(argv[0]));
        const list = zsets.get(keys[5]) ?? [];
        list.push({ score: Number(argv[2]), member: String(argv[4]) });
        zsets.set(keys[5], list);
        strings.set(keys[3], JSON.stringify({ id: argv[4], digest: argv[3] }));
        return ['created', String(argv[4]), String(argv[0])];
      }

      if (script.includes('filters.rateTier')) {
        const prefix = String(argv[1]);
        const list = [...(zsets.get(keys[0]) ?? [])].reverse();
        const rows: Array<[string, string]> = [];
        for (const item of list) {
          const raw = strings.get(prefix + item.member);
          if (raw) rows.push([raw, '']);
        }
        return [rows, rows.length, 0, 0, []];
      }

      if (script.includes('manualDigest')) {
        const rec = JSON.parse(String(argv[0])) as { id: string; status: string; rateTier: string };
        const dates = JSON.parse(String(argv[2])) as string[];
        if (rec.status === 'confirmed') {
          for (const d of dates) {
            if (getSet(keys[1]).has(d) || getSet(keys[2]).has(d)) return ['conflict'];
          }
          for (const d of dates) {
            getSet(keys[2]).add(d);
            getHash(keys[5]).set(d, rec.rateTier);
          }
        }
        strings.set(keys[0], String(argv[0]));
        const list = zsets.get(keys[4]) ?? [];
        list.push({ score: Number(argv[3]), member: rec.id });
        zsets.set(keys[4], list);
        return ['created', String(argv[0])];
      }

      if (script.includes("action == 'edit'")) {
        const raw = strings.get(keys[0]);
        if (!raw) return ['not_found'];
        const rec = JSON.parse(raw) as Record<string, unknown>;
        const action = String(argv[0]);
        const dates = JSON.parse(String(argv[1])) as string[];
        if (action === 'confirm') {
          for (const d of dates) {
            if (getSet(keys[1]).has(d) || getSet(keys[2]).has(d)) return ['conflict'];
          }
          for (const d of dates) {
            getSet(keys[2]).add(d);
            getHash(keys[4]).set(d, String(rec.rateTier));
          }
          rec.status = 'confirmed';
          rec.payment = JSON.parse(String(argv[4]));
        } else if (action === 'cancel') {
          for (const d of dates) {
            getSet(keys[2]).delete(d);
            getHash(keys[4]).delete(d);
          }
          rec.status = 'cancelled';
        } else if (action === 'edit') {
          const patch = JSON.parse(String(argv[7])) as Record<string, unknown>;
          const oldDates = JSON.parse(String(argv[8])) as string[];
          if (rec.status === 'confirmed') {
            for (const d of oldDates) {
              getSet(keys[2]).delete(d);
              getHash(keys[4]).delete(d);
            }
            for (const d of dates) {
              getSet(keys[2]).add(d);
              getHash(keys[4]).set(d, String(patch.rateTier));
            }
          }
          Object.assign(rec, patch);
        }
        rec.updatedAt = String(argv[2]);
        const updated = JSON.stringify(rec);
        strings.set(keys[0], updated);
        return ['updated', updated];
      }
    }
    throw new Error(`Unexpected command: ${args[0]}`);
  };
  return { command, sets };
}

test('pickup availability is completely isolated from KASAG room availability', async () => {
  const store = memoryStore();
  const adminAvail = createAdminAvailabilityHandler({ env, now, command: store.command });
  const pubAvail = createAvailabilityHandler({ env, now, command: store.command });

  // Block Dec 5-6 on Pickup
  const patchRes = response();
  await adminAvail({
    method: 'PATCH',
    query: { resource: 'pickup' },
    headers: { authorization: 'Bearer test-admin-token', 'content-type': 'application/json' },
    body: { add: ['2026-12-05', '2026-12-06'], remove: [] },
  }, patchRes);
  assert.equal(patchRes.code, 200);
  assert.deepEqual((patchRes.body as { blockedDates: string[] }).blockedDates, ['2026-12-05', '2026-12-06']);

  // Pickup public calendar shows Dec 5-6 blocked
  const pickupRes = response();
  await pubAvail({ method: 'GET', headers: {}, query: { resource: 'pickup', month: '2026-12' } }, pickupRes);
  assert.equal(pickupRes.code, 200);
  assert.deepEqual((pickupRes.body as { blockedDates: string[] }).blockedDates, ['2026-12-05', '2026-12-06']);

  // KASAG public calendar remains completely unaffected
  const kasagRes = response();
  await pubAvail({ method: 'GET', headers: {}, query: { month: '2026-12' } }, kasagRes);
  assert.equal(kasagRes.code, 200);
  assert.deepEqual((kasagRes.body as { blockedDates: string[] }).blockedDates, []);
});

test('public pickup request, admin confirm, edit, and cancel lifecycle', async () => {
  const store = memoryStore();
  const pubReq = createBookingRequestHandler({ env, now, command: store.command });
  const adminReq = createAdminBookingRequestsHandler({ env, now, command: store.command });

  // 1. Public pickup booking for 16 days (> 2 weeks) with Mooncrab guest rate
  const postRes = response();
  await pubReq({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: {
      resource: 'pickup',
      room: 'STRADA',
      checkIn: '2026-12-01',
      checkOut: '2026-12-17',
      isMooncrabGuest: true,
      name: 'Maya Santos',
      email: 'maya@example.com',
      phone: '+639171234567',
      whatsapp: true,
      message: 'Staying in KASAG too!',
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
      policyVersion: DIRECT_POLICY.version,
      policyAccepted: true,
    },
  }, postRes);
  assert.equal(postRes.code, 201);
  const created = postRes.body as { id: string; days: number; rateTier: string; longTermNegotiable: boolean; pricing: { totalPhp: number } };
  assert.equal(created.days, 16);
  assert.equal(created.rateTier, 'guest');
  assert.equal(created.longTermNegotiable, true);
  assert.equal(created.pricing.totalPhp, 16 * 2700);

  // 2. Admin lists pickup requests
  const listRes = response();
  await adminReq({
    method: 'GET',
    query: { resource: 'pickup' },
    headers: { authorization: 'Bearer test-admin-token' },
  }, listRes);
  assert.equal(listRes.code, 200);
  const rows = (listRes.body as { requests: Array<{ id: string; updatedAt: string }> }).requests;
  assert.equal(rows.length, 1);

  // 3. Admin confirms pickup booking -> blocks pickup calendar
  const confirmRes = response();
  await adminReq({
    method: 'PATCH',
    query: { resource: 'pickup' },
    headers: { authorization: 'Bearer test-admin-token', 'content-type': 'application/json' },
    body: { id: created.id, action: 'confirm', expectedUpdatedAt: rows[0].updatedAt, payment: { totalCents: 4320000, receivedCents: 2160000 } },
  }, confirmRes);
  assert.equal(confirmRes.code, 200);
  assert.equal(store.sets.get('mooncrab:pickup:confirmed-dates')?.has('2026-12-10'), true);
  assert.equal(store.sets.get('mooncrab:confirmed-dates')?.has('2026-12-10') ?? false, false);

  // 4. Admin edits pickup booking dates (Dec 2-4, standard rate) -> updates confirmed dates
  const confirmed = (confirmRes.body as { request: { updatedAt: string } }).request;
  const editRes = response();
  await adminReq({
    method: 'PATCH',
    query: { resource: 'pickup' },
    headers: { authorization: 'Bearer test-admin-token', 'content-type': 'application/json' },
    body: {
      id: created.id,
      action: 'edit',
      expectedUpdatedAt: confirmed.updatedAt,
      name: 'Maya Santos',
      email: 'maya@example.com',
      phone: '+639171234567',
      checkIn: '2026-12-02',
      checkOut: '2026-12-04',
      rateTier: 'standard',
      message: 'Shortened trip',
    },
  }, editRes);
  assert.equal(editRes.code, 200);
  assert.equal(store.sets.get('mooncrab:pickup:confirmed-dates')?.has('2026-12-10'), false);
  assert.equal(store.sets.get('mooncrab:pickup:confirmed-dates')?.has('2026-12-02'), true);

  // 5. Admin cancels -> releases dates
  const cancelRes = response();
  await adminReq({
    method: 'PATCH',
    query: { resource: 'pickup' },
    headers: { authorization: 'Bearer test-admin-token', 'content-type': 'application/json' },
    body: { id: created.id, action: 'cancel' },
  }, cancelRes);
  assert.equal(cancelRes.code, 200);
  assert.equal(store.sets.get('mooncrab:pickup:confirmed-dates')?.has('2026-12-02'), false);
});
