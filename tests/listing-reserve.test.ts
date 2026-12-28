import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

type App = Awaited<ReturnType<typeof createApp>>;
let app: App;

const payload = {
  title: '闲置计算器',
  description: '按键灵敏，附电池，适合概率统计课程使用',
  price: 32,
  category: '数码电子',
  condition: '九成新',
};

async function createListing(sellerId = 1): Promise<number> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/listings',
    headers: { 'x-user-id': String(sellerId) },
    payload,
  });
  expect(res.statusCode).toBe(201);
  return res.json().id;
}

async function reserve(listingId: number, userId: number) {
  return app.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/reserve`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function visibleTo(userId: number) {
  const res = await app.inject({
    method: 'GET',
    url: '/api/listings?status=all&pageSize=50',
    headers: { 'x-user-id': String(userId) },
  });
  expect(res.statusCode).toBe(200);
  return res.json();
}

beforeEach(async () => {
  app = await createApp(':memory:');
});

afterEach(async () => {
  await app.close();
});

describe('US-3 预约锁定', () => {
  it('AC-3.1 买家预约在售闲置后变为已预约并退出公开列表 @ac AC-3.1', async () => {
    const id = await createListing(1);
    const res = await reserve(id, 2);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({
      id,
      status: 'reserved',
      buyerId: 2,
      buyerName: '陈野',
      sellerId: 1,
    });
    expect(body.reservedAt).toBeTruthy();
    expect(Number.isNaN(new Date(body.reservedAt).getTime())).toBe(false);

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(0);
    expect(publicList.json().items.some((item: { id: number }) => item.id === id)).toBe(false);

    const all = await visibleTo(2);
    expect(all.total).toBe(1);
    expect(all.items[0]).toMatchObject({ id, status: 'reserved', buyerId: 2 });
  });

  it('AC-3.2 卖家预约自己的闲置被拒且状态不变 @ac AC-3.2', async () => {
    const id = await createListing(1);
    const res = await reserve(id, 1);
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('CANNOT_RESERVE_OWN');
    expect(res.json().message).toContain('不能预约自己的闲置');

    const all = await visibleTo(1);
    expect(all.total).toBe(1);
    expect(all.items[0]).toMatchObject({ id, status: 'available', buyerId: null, reservedAt: null });

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(1);
    expect(publicList.json().items[0].id).toBe(id);
  });

  it('AC-3.3 两人同时预约同一条闲置只成功一人 @ac AC-3.3', async () => {
    const id = await createListing(1);
    const [first, second] = await Promise.all([reserve(id, 2), reserve(id, 3)]);
    const statuses = [first.statusCode, second.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const loser = first.statusCode === 409 ? first : second;
    expect(loser.json().error).toBe('LISTING_NOT_AVAILABLE');
    const winnerId = first.statusCode === 200 ? 2 : 3;

    const all = await visibleTo(2);
    expect(all.total).toBe(1);
    expect(all.items).toHaveLength(1);
    expect(all.items[0]).toMatchObject({ id, status: 'reserved', buyerId: winnerId });
    expect(all.items[0].reservedAt).toBeTruthy();
  });
});
