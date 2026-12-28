import { describe, expect, it } from 'vitest';
import { escapeLikePattern, pageOffset, resolveVisibleStatuses } from '../../src/domain/query';
import { listQuerySchema } from '../../src/domain/schemas';

describe('检索查询规则（纯函数）', () => {
  it('空查询使用默认值：在售、第 1 页、每页 10 条', () => {
    const parsed = listQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe('available');
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.pageSize).toBe(10);
      expect(parsed.data.q).toBeUndefined();
    }
  });

  it('查询串转数字并去除关键词首尾空白', () => {
    const parsed = listQuerySchema.safeParse({
      q: '  高等数学  ',
      category: '教材书籍',
      status: 'all',
      page: '2',
      pageSize: '5',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        q: '高等数学',
        category: '教材书籍',
        status: 'all',
        page: 2,
        pageSize: 5,
      });
    }
  });

  it('非法页码、页大小、分类与状态都被拒绝', () => {
    for (const bad of [
      { page: '0' },
      { page: 'abc' },
      { pageSize: '51' },
      { pageSize: '0' },
      { category: '不存在' },
      { status: 'deleted' },
    ]) {
      expect(listQuerySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('状态可见性：管理员 all 含已下架，学生 all 不含已下架', () => {
    expect(resolveVisibleStatuses('all', 'admin')).toEqual([
      'available',
      'reserved',
      'sold',
      'removed',
    ]);
    expect(resolveVisibleStatuses('all', 'student')).toEqual(['available', 'reserved', 'sold']);
    expect(resolveVisibleStatuses('available', 'student')).toEqual(['available']);
  });

  it('LIKE 通配符被转义，分页偏移按 (page-1)*pageSize 计算', () => {
    expect(escapeLikePattern('100%_\\')).toBe('100\\%\\_\\\\');
    expect(pageOffset(1, 10)).toBe(0);
    expect(pageOffset(2, 10)).toBe(10);
    expect(pageOffset(3, 5)).toBe(10);
  });
});
