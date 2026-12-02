import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePickupPricing, PICKUP_RATES } from '../shared/pickup-pricing.ts';

test('pickup pricing calculates standard ₱3,000/day and guest ₱2,700/day rates', () => {
  const std = calculatePickupPricing(3, false, '2026-12-01T00:00:00.000Z');
  assert.equal(std.dailyRatePhp, 3000);
  assert.equal(std.totalPhp, 9000);
  assert.equal(std.depositPhp, 4500);
  assert.equal(std.rateTier, 'standard');
  assert.equal(std.longTermNegotiable, false);

  const guest = calculatePickupPricing(3, true, '2026-12-01T00:00:00.000Z');
  assert.equal(guest.dailyRatePhp, 2700);
  assert.equal(guest.totalPhp, 8100);
  assert.equal(guest.depositPhp, 4050);
  assert.equal(guest.rateTier, 'guest');
  assert.equal(guest.longTermNegotiable, false);
});

test('pickup pricing flags rentals over 2 weeks (15+ days) as negotiable', () => {
  assert.equal(calculatePickupPricing(14, false).longTermNegotiable, false);
  const fifteen = calculatePickupPricing(15, true);
  assert.equal(fifteen.longTermNegotiable, true);
  assert.equal(fifteen.totalPhp, 15 * 2700);
});

test('pickup pricing rejects out-of-bounds day counts', () => {
  assert.throws(() => calculatePickupPricing(0, false));
  assert.throws(() => calculatePickupPricing(PICKUP_RATES.maxDays + 1, false));
  assert.throws(() => calculatePickupPricing(1.5, false));
});
