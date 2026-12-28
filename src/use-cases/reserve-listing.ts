import type { DataSource } from 'typeorm';
import { DomainError } from '../domain/errors';
import { canReserve } from '../domain/rules';
import { Listing } from '../entities/Listing';
import type { User } from '../entities/User';
import { buildListingView, type ListingView } from './listing-view';

export async function reserveListing(
  ds: DataSource,
  actor: User,
  listingId: number,
): Promise<ListingView> {
  const repo = ds.getRepository(Listing);
  const listing = await repo.findOne({ where: { id: listingId } });
  if (!listing) throw new DomainError('LISTING_NOT_FOUND', '闲置不存在');

  const rule = canReserve(listing, actor.id);
  if (!rule.ok) throw new DomainError(rule.code, rule.message);

  // 让出一次事件循环，模拟真实数据库 I/O 的间隙；正确性仍由下方的条件更新保证。
  await new Promise<void>((resolve) => setImmediate(resolve));

  const now = new Date();
  const updated = await repo.update(
    { id: listingId, status: 'available' },
    {
      status: 'reserved',
      buyerId: actor.id,
      reservedAt: now,
      updatedAt: now,
    },
  );
  if (updated.affected === 0) {
    throw new DomainError('LISTING_NOT_AVAILABLE', '该闲置已被预约或不在售');
  }

  const saved = await repo.findOneByOrFail({ id: listingId });
  return buildListingView(ds, saved);
}
