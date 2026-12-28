import { describe, expect, it } from 'vitest';
import { countsTowardQuota, MAX_ACTIVE_LISTINGS, yuanToCents } from '../../src/domain/rules';

describe('发布规则（纯函数）', () => {
  it('金额按分换算，25.50 元为 2550 分', () => {
    expect(yuanToCents(25.5)).toBe(2550);
    expect(yuanToCents(0.01)).toBe(1);
    expect(yuanToCents(19.99)).toBe(1999);
  });

  it('超过两位小数的金额被拒绝', () => {
    expect(() => yuanToCents(1.234)).toThrow(/两位小数/);
  });

  it('在售与已预约计入配额，已售出与已下架不计入', () => {
    expect(countsTowardQuota('available')).toBe(true);
    expect(countsTowardQuota('reserved')).toBe(true);
    expect(countsTowardQuota('sold')).toBe(false);
    expect(countsTowardQuota('removed')).toBe(false);
  });

  it('配额常量固定为 5', () => {
    expect(MAX_ACTIVE_LISTINGS).toBe(5);
  });
});
