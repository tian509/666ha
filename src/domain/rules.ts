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
  _listing: { sellerId: number; status: string },
  _actorId: number,
): RuleResult {
  throw new Error('NOT_IMPLEMENTED: canReserve');
}
