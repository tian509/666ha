import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

type App = Awaited<ReturnType<typeof createApp>>;
let app: App;

const payload = {
  title: '闲置台灯',
  description: '三档调光，宿舍书桌用，灯罩无破损',
  price: 28.5,
  category: '生活用品',
  condition: '九成新',
};

async function createListing(sellerId = 1, title = payload.title): Promise<number> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/listings',
    headers: { 'x-user-id': String(sellerId) },
    payload: { ...payload, title },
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

async function confirm(listingId: number, userId: number) {
  return app.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/confirm`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function remove(listingId: number, userId: number) {
  return app.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/remove`,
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

describe('US-4 成交确认与违规下架', () => {
  it('AC-4.1 买家确认收货后变为已售出并退出公开列表 @ac AC-4.1', async () => {
    const id = await createListing(1);
    expect((await reserve(id, 2)).statusCode).toBe(200);

    const res = await confirm(id, 2);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({ id, status: 'sold', buyerId: 2, buyerName: '陈野', sellerId: 1 });
    expect(body.soldAt).toBeTruthy();
    expect(Number.isNaN(new Date(body.soldAt).getTime())).toBe(false);

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(0);
    expect(publicList.json().items.some((item: { id: number }) => item.id === id)).toBe(false);

    const all = await visibleTo(2);
    expect(all.total).toBe(1);
    expect(all.items[0]).toMatchObject({ id, status: 'sold', buyerId: 2 });
    expect(all.items[0].soldAt).toBe(body.soldAt);
  });

  it('AC-4.2 非预约买家确认收货被拒且状态不变 @ac AC-4.2', async () => {
    const id = await createListing(1);
    expect((await reserve(id, 2)).statusCode).toBe(200);

    const res = await confirm(id, 3);
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('NOT_BUYER');
    expect(res.json().message).toContain('仅预约买家可确认');

    const all = await visibleTo(3);
    expect(all.total).toBe(1);
    expect(all.items[0]).toMatchObject({
      id,
      status: 'reserved',
      buyerId: 2,
      soldAt: null,
    });

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(0);
  });

  it('AC-4.3 管理员下架在售闲置并阻断预约，学生自行下架被拒 @ac AC-4.3', async () => {
    const first = await createListing(1, '闲置书架');
    const second = await createListing(1, '闲置电热水壶');

    const removed = await remove(first, 4);
    expect(removed.statusCode).toBe(200);
    expect(removed.json()).toMatchObject({ id: first, status: 'removed' });
    expect(removed.json().removedAt).toBeTruthy();

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(1);
    expect(publicList.json().items.map((item: { id: number }) => item.id)).toEqual([second]);

    const adminAll = await visibleTo(4);
    expect(adminAll.items.find((item: { id: number }) => item.id === first)).toMatchObject({
      status: 'removed',
    });

    const blocked = await reserve(first, 2);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error).toBe('LISTING_NOT_AVAILABLE');
    expect((await visibleTo(4)).items.find((item: { id: number }) => item.id === first)).toMatchObject({
      status: 'removed',
      buyerId: null,
    });

    const selfRemove = await remove(second, 1);
    expect(selfRemove.statusCode).toBe(403);
    expect(selfRemove.json().error).toBe('ADMIN_ONLY');
    expect(selfRemove.json().message).toContain('仅管理员可下架');
    expect((await visibleTo(1)).items.find((item: { id: number }) => item.id === second)).toMatchObject({
      status: 'available',
    });
  });
});
