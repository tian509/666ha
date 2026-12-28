import { describe, expect, it } from 'vitest';
import { canReserve } from '../../src/domain/rules';

describe('预约规则（纯函数）', () => {
  it('其他学生可以预约在售商品', () => {
    expect(canReserve({ sellerId: 1, status: 'available' }, 2)).toEqual({ ok: true });
  });

  it('卖家不能预约自己的商品（优先于状态判断）', () => {
    const result = canReserve({ sellerId: 1, status: 'available' }, 1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('CANNOT_RESERVE_OWN');
  });

  it('已预约、已售出、已下架的商品都不能再预约', () => {
    for (const status of ['reserved', 'sold', 'removed']) {
      const result = canReserve({ sellerId: 1, status }, 2);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('LISTING_NOT_AVAILABLE');
    }
  });
});
