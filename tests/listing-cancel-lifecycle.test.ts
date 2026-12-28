import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

type App = Awaited<ReturnType<typeof createApp>>;
let app: App;

const payload = {
  title: '闲置蓝牙音箱',
  description: '续航正常，附充电线，宿舍外放够用',
  price: 55,
  category: '数码电子',
  condition: '七成新',
};

async function createListing(target: App, sellerId = 1, title = payload.title): Promise<number> {
  const res = await target.inject({
    method: 'POST',
    url: '/api/listings',
    headers: { 'x-user-id': String(sellerId) },
    payload: { ...payload, title },
  });
  expect(res.statusCode).toBe(201);
  return res.json().id;
}

async function reserve(target: App, listingId: number, userId: number) {
  return target.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/reserve`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function confirm(target: App, listingId: number, userId: number) {
  return target.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/confirm`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function remove(target: App, listingId: number, userId: number) {
  return target.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/remove`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function cancel(target: App, listingId: number, userId: number) {
  return target.inject({
    method: 'POST',
    url: `/api/listings/${listingId}/cancel`,
    headers: { 'x-user-id': String(userId) },
  });
}

async function visibleTo(target: App, userId: number) {
  const res = await target.inject({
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

describe('US-5 取消预约与异常收口', () => {
  it('AC-5.1 买家取消预约后恢复在售并可被他人重新预约 @ac AC-5.1', async () => {
    const id = await createListing(app, 1);
    expect((await reserve(app, id, 2)).statusCode).toBe(200);

    const cancelled = await cancel(app, id, 2);
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json()).toMatchObject({
      id,
      status: 'available',
      buyerId: null,
      buyerName: null,
      reservedAt: null,
    });

    const afterCancel = await visibleTo(app, 1);
    expect(afterCancel.items[0]).toMatchObject({ id, status: 'available', buyerId: null, reservedAt: null });
    const publicAfterCancel = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicAfterCancel.json().total).toBe(1);

    const again = await reserve(app, id, 3);
    expect(again.statusCode).toBe(200);
    expect(again.json()).toMatchObject({ id, status: 'reserved', buyerId: 3, buyerName: '周宁' });
    expect(again.json().reservedAt).toBeTruthy();
  });

  it('AC-5.2 管理员下架已预约闲置后原买家确认被拒且仍为已下架 @ac AC-5.2', async () => {
    const id = await createListing(app, 1);
    expect((await reserve(app, id, 2)).statusCode).toBe(200);

    const removed = await remove(app, id, 4);
    expect(removed.statusCode).toBe(200);
    expect(removed.json()).toMatchObject({ id, status: 'removed', buyerId: 2 });
    expect(removed.json().removedAt).toBeTruthy();

    const blocked = await confirm(app, id, 2);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error).toBe('INVALID_STATE');

    const all = await visibleTo(app, 4);
    expect(all.items.find((item: { id: number }) => item.id === id)).toMatchObject({
      status: 'removed',
      buyerId: 2,
      soldAt: null,
    });
    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().total).toBe(0);
  });

  it('AC-5.3 发布到成交全流程在文件库重启后仍保持已售出 @ac AC-5.3', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'idle-market-'));
    const dbPath = join(dir, 'lifecycle.sqlite');
    let first: App | null = null;
    let reopened: App | null = null;
    try {
      first = await createApp(dbPath);
      const id = await createListing(first, 1, '毕业季折叠台灯');
      const found = await first.inject({ method: 'GET', url: '/api/listings?q=折叠台灯' });
      expect(found.statusCode).toBe(200);
      expect(found.json().items.map((item: { id: number }) => item.id)).toEqual([id]);

      expect((await reserve(first, id, 2)).statusCode).toBe(200);
      const sold = await confirm(first, id, 2);
      expect(sold.statusCode).toBe(200);
      expect(sold.json()).toMatchObject({ id, status: 'sold', buyerId: 2 });
      expect(sold.json().soldAt).toBeTruthy();
      const soldAt = sold.json().soldAt;

      await first.close();
      first = null;

      reopened = await createApp(dbPath);
      const all = await visibleTo(reopened, 2);
      const persisted = all.items.find((item: { id: number }) => item.id === id);
      expect(persisted).toMatchObject({ status: 'sold', buyerId: 2, soldAt });
      const publicList = await reopened.inject({ method: 'GET', url: '/api/listings?q=折叠台灯' });
      expect(publicList.json().total).toBe(0);
      expect(publicList.json().items.some((item: { id: number }) => item.id === id)).toBe(false);
    } finally {
      if (first) await first.close();
      if (reopened) await reopened.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('管理员下架已售出商品被拒且状态不变（residual guard）', async () => {
    const id = await createListing(app, 1);
    expect((await reserve(app, id, 2)).statusCode).toBe(200);
    expect((await confirm(app, id, 2)).statusCode).toBe(200);

    const res = await remove(app, id, 4);
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('INVALID_STATE');

    const all = await visibleTo(app, 4);
    expect(all.items.find((item: { id: number }) => item.id === id)).toMatchObject({ status: 'sold' });
  });
});
