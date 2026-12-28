import { describe, expect, it } from 'vitest';
import { canCancel } from '../../src/domain/rules';

describe('取消预约规则（纯函数）', () => {
  it('当前买家可以取消自己名下的预约', () => {
    expect(canCancel({ status: 'reserved', sellerId: 1, buyerId: 2 }, 2)).toEqual({ ok: true });
  });

  it('卖家可以取消自己商品上的预约（买卖双方均可取消）', () => {
    expect(canCancel({ status: 'reserved', sellerId: 1, buyerId: 2 }, 1)).toEqual({ ok: true });
  });

  it('无关学生不能取消他人的预约（NOT_PARTY）', () => {
    const result = canCancel({ status: 'reserved', sellerId: 1, buyerId: 2 }, 3);
    expect(result).toEqual({ ok: false, code: 'NOT_PARTY', message: '仅买卖双方可取消预约' });
  });

  it('非已预约状态（在售/已售出/已下架）不可取消（INVALID_STATE）', () => {
    for (const status of ['available', 'sold', 'removed']) {
      const result = canCancel({ status, sellerId: 1, buyerId: null }, 1);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('INVALID_STATE');
    }
  });
});
