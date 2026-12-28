import { describe, expect, it } from 'vitest';
import { canConfirm, canRemove } from '../../src/domain/rules';

describe('成交确认规则（纯函数）', () => {
  it('预约买家可以确认自己名下的已预约商品', () => {
    expect(canConfirm({ status: 'reserved', buyerId: 2 }, 2)).toEqual({ ok: true });
  });

  it('非预约买家确认被拒（NOT_BUYER）', () => {
    const result = canConfirm({ status: 'reserved', buyerId: 2 }, 3);
    expect(result).toEqual({ ok: false, code: 'NOT_BUYER', message: '仅预约买家可确认' });
  });

  it('在售、已售出、已下架商品不可确认（状态先于买家判断）', () => {
    for (const status of ['available', 'sold', 'removed']) {
      const result = canConfirm({ status, buyerId: 2 }, 2);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('INVALID_STATE');
    }
  });
});

describe('下架规则（纯函数）', () => {
  it('管理员可下架在售或已预约商品', () => {
    for (const status of ['available', 'reserved']) {
      expect(canRemove({ status }, { role: 'admin' })).toEqual({ ok: true });
    }
  });

  it('学生（含卖家本人）下架一律被拒（ADMIN_ONLY）', () => {
    const result = canRemove({ status: 'available' }, { role: 'student' });
    expect(result).toEqual({ ok: false, code: 'ADMIN_ONLY', message: '仅管理员可下架' });
  });

  it('管理员不能下架已售出或已下架商品（INVALID_STATE）', () => {
    for (const status of ['sold', 'removed']) {
      const result = canRemove({ status }, { role: 'admin' });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('INVALID_STATE');
    }
  });
});
