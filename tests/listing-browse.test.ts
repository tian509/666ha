import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

type App = Awaited<ReturnType<typeof createApp>>;
let app: App;

const base = {
  description: '成色良好，可在图书馆门口当面交易',
  price: 18.5,
  condition: '九成新',
};

async function seedListing(
  index: number,
  title: string,
  category: string,
  count: number,
) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/listings',
    headers: { 'x-user-id': String(1 + (index % count)) },
    payload: { ...base, title, category },
  });
  expect(res.statusCode).toBe(201);
}

beforeEach(async () => {
  app = await createApp(':memory:');
});

afterEach(async () => {
  await app.close();
});

describe('US-2 检索闲置', () => {
  it('AC-2.1 关键词与分类组合检索只返回匹配项 @ac AC-2.1', async () => {
    const seeds: Array<[string, string]> = [
      ['普通闲置0', '教材书籍'],
      ['高等数学同步练习1', '数码电子'],
      ['高等数学第七版教材2', '教材书籍'],
      ['普通闲置3', '教材书籍'],
      ['高等数学同步练习4', '数码电子'],
      ['普通闲置5', '教材书籍'],
      ['普通闲置6', '教材书籍'],
      ['高等数学第七版教材7', '教材书籍'],
      ['高等数学同步练习8', '数码电子'],
      ['普通闲置9', '教材书籍'],
      ['高等数学同步练习10', '数码电子'],
      ['普通闲置11', '教材书籍'],
    ];
    for (let i = 0; i < seeds.length; i += 1) {
      await seedListing(i, seeds[i][0], seeds[i][1], 3);
    }

    const res = await app.inject({
      method: 'GET',
      url: `/api/listings?q=${encodeURIComponent('高等数学')}&category=${encodeURIComponent('教材书籍')}&page=1&pageSize=10`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.total).toBe(2);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(10);
    expect(body.items.map((item: { title: string }) => item.title)).toEqual([
      '高等数学第七版教材7',
      '高等数学第七版教材2',
    ]);
    for (const item of body.items) {
      expect(item.status).toBe('available');
      expect(item.category).toBe('教材书籍');
      expect(item.title).toContain('高等数学');
    }
  });

  it('AC-2.2 无匹配时返回空列表且不报错 @ac AC-2.2', async () => {
    await seedListing(0, '普通闲置A', '生活用品', 3);
    await seedListing(1, '普通闲置B', '生活用品', 3);
    await seedListing(2, '普通闲置C', '生活用品', 3);

    const res = await app.inject({
      method: 'GET',
      url: `/api/listings?q=${encodeURIComponent('钢琴')}&page=1`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.items).toEqual([]);
    expect(body.total).toBe(0);
    expect(body.totalPages).toBe(0);
  });

  it('AC-2.3 末页只返回剩余条目，越界页返回空列表 @ac AC-2.3', async () => {
    for (let i = 0; i < 11; i += 1) {
      await seedListing(i, `教材编号${i}`, '教材书籍', 3);
    }

    const page1 = await app.inject({
      method: 'GET',
      url: `/api/listings?category=${encodeURIComponent('教材书籍')}&page=1&pageSize=10`,
    });
    const page2 = await app.inject({
      method: 'GET',
      url: `/api/listings?category=${encodeURIComponent('教材书籍')}&page=2&pageSize=10`,
    });
    const page3 = await app.inject({
      method: 'GET',
      url: `/api/listings?category=${encodeURIComponent('教材书籍')}&page=3&pageSize=10`,
    });

    const b1 = page1.json();
    const b2 = page2.json();
    const b3 = page3.json();
    expect(b1.items).toHaveLength(10);
    expect(b1.total).toBe(11);
    expect(b1.totalPages).toBe(2);

    expect(b2.items).toHaveLength(1);
    expect(b2.total).toBe(11);
    expect(b2.totalPages).toBe(2);
    const page1Ids = new Set(b1.items.map((item: { id: number }) => item.id));
    expect(page1Ids.has(b2.items[0].id)).toBe(false);

    expect(b3.items).toEqual([]);
    expect(b3.total).toBe(11);
    expect(b3.totalPages).toBe(2);
  });
});
