import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

type App = Awaited<ReturnType<typeof createApp>>;
let app: App;

const validPayload = {
  title: '高等数学第七版教材',
  description: '仅第一章有少量笔记，附赠习题册',
  price: 25.5,
  category: '教材书籍',
  condition: '九成新',
};

async function postListing(userId: number, payload: Record<string, unknown>) {
  return app.inject({
    method: 'POST',
    url: '/api/listings',
    headers: { 'x-user-id': String(userId) },
    payload,
  });
}

beforeEach(async () => {
  app = await createApp(':memory:');
});

afterEach(async () => {
  await app.close();
});

describe('US-1 发布闲置', () => {
  it('AC-1.1 学生可以发布一条合法闲置并落库 @ac AC-1.1', async () => {
    const res = await postListing(1, validPayload);
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body).toMatchObject({
      title: '高等数学第七版教材',
      status: 'available',
      sellerId: 1,
      sellerName: '林晓',
      priceCents: 2550,
      price: 25.5,
      buyerId: null,
    });

    const list = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(list.statusCode).toBe(200);
    expect(list.json().total).toBe(1);
    expect(list.json().items[0].title).toBe('高等数学第七版教材');
  });

  it('AC-1.2 空白标题与负价格被拒且不落库 @ac AC-1.2', async () => {
    const res = await postListing(1, { ...validPayload, title: '   ', price: -1 });
    expect(res.statusCode).toBe(422);
    const body = res.json();
    expect(body.error).toBe('VALIDATION_ERROR');
    expect(Array.isArray(body.issues)).toBe(true);
    expect(body.issues.length).toBeGreaterThan(0);

    const list = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(list.json().total).toBe(0);
  });

  it('AC-1.3 第 5 条允许、第 6 条被配额拒绝 @ac AC-1.3', async () => {
    for (let i = 1; i <= 4; i += 1) {
      const res = await postListing(1, { ...validPayload, title: `闲置教材第${i}本` });
      expect(res.statusCode).toBe(201);
    }
    const fifth = await postListing(1, { ...validPayload, title: '闲置教材第5本' });
    expect(fifth.statusCode).toBe(201);

    const sixth = await postListing(1, { ...validPayload, title: '闲置教材第6本' });
    expect(sixth.statusCode).toBe(409);
    expect(sixth.json().error).toBe('LISTING_QUOTA_EXCEEDED');
    expect(sixth.json().message).toContain('5 条');

    const list = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(list.json().total).toBe(5);
  });
});
