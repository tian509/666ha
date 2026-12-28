import type { DomainErrorCode } from './errors';

export const MAX_ACTIVE_LISTINGS = 5;
export const MAX_PRICE_CENTS = 9_999_999;

export type RuleResult =
  | { ok: true }
  | { ok: false; code: DomainErrorCode; message: string };

export function yuanToCents(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('价格必须是有限数字');
  const raw = value * 100;
  const rounded = Math.round(raw);
  if (Math.abs(raw - rounded) > 1e-6) throw new RangeError('价格最多保留两位小数');
  return rounded;
}

export function countsTowardQuota(status: string): boolean {
  return status === 'available' || status === 'reserved';
}

export function canReserve(
  listing: { sellerId: number; status: string },
  actorId: number,
): RuleResult {
  if (listing.sellerId === actorId) {
    return { ok: false, code: 'CANNOT_RESERVE_OWN', message: '不能预约自己的闲置' };
  }
  if (listing.status !== 'available') {
    return { ok: false, code: 'LISTING_NOT_AVAILABLE', message: '该闲置已被预约或不在售' };
  }
  return { ok: true };
}
