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

export function canConfirm(
  listing: { status: string; buyerId: number | null },
  actorId: number,
): RuleResult {
  if (listing.status !== 'reserved') {
    return { ok: false, code: 'INVALID_STATE', message: '该闲置当前状态不可确认收货' };
  }
  if (listing.buyerId !== actorId) {
    return { ok: false, code: 'NOT_BUYER', message: '仅预约买家可确认' };
  }
  return { ok: true };
}

export function canRemove(
  listing: { status: string },
  actor: { readonly role: string },
): RuleResult {
  if (actor.role !== 'admin') {
    return { ok: false, code: 'ADMIN_ONLY', message: '仅管理员可下架' };
  }
  if (listing.status !== 'available' && listing.status !== 'reserved') {
    return { ok: false, code: 'INVALID_STATE', message: '该闲置当前状态不可下架' };
  }
  return { ok: true };
}

export function canCancel(
  listing: { status: string; sellerId: number; buyerId: number | null },
  actorId: number,
): RuleResult {
  if (listing.status !== 'reserved') {
    return { ok: false, code: 'INVALID_STATE', message: '该闲置当前没有可取消的预约' };
  }
  if (actorId !== listing.sellerId && actorId !== listing.buyerId) {
    return { ok: false, code: 'NOT_PARTY', message: '仅买卖双方可取消预约' };
  }
  return { ok: true };
}
