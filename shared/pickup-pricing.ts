import { formatPhp } from './pricing.ts';

export const PICKUP_RATES = {
  standardDailyPhp: 3000,
  guestDailyPhp: 2700,
  longTermThresholdDays: 14,
  minimumDays: 1,
  maxDays: 90,
} as const;

export type PickupRateTier = 'standard' | 'guest';

export interface PickupPricingSnapshot {
  currency: 'PHP';
  resource: 'pickup';
  room: 'STRADA';
  days: number;
  isMooncrabGuest: boolean;
  rateTier: PickupRateTier;
  dailyRatePhp: number;
  totalPhp: number;
  depositPhp: number;
  longTermNegotiable: boolean;
  calculatedAt: string;
}

export function calculatePickupPricing(
  days: number,
  isMooncrabGuest: boolean,
  calculatedAt = new Date().toISOString(),
): PickupPricingSnapshot {
  if (!Number.isInteger(days) || days < PICKUP_RATES.minimumDays || days > PICKUP_RATES.maxDays) {
    throw new Error(`Choose a rental of ${PICKUP_RATES.minimumDays}–${PICKUP_RATES.maxDays} days.`);
  }
  const rateTier: PickupRateTier = isMooncrabGuest ? 'guest' : 'standard';
  const dailyRatePhp = isMooncrabGuest ? PICKUP_RATES.guestDailyPhp : PICKUP_RATES.standardDailyPhp;
  const totalPhp = days * dailyRatePhp;
  return {
    currency: 'PHP',
    resource: 'pickup',
    room: 'STRADA',
    days,
    isMooncrabGuest,
    rateTier,
    dailyRatePhp,
    totalPhp,
    depositPhp: totalPhp / 2,
    longTermNegotiable: days > PICKUP_RATES.longTermThresholdDays,
    calculatedAt,
  };
}

export function formatPickupTotal(pricing: PickupPricingSnapshot): string {
  return formatPhp(pricing.totalPhp);
}
