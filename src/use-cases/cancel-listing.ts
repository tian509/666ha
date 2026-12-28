import type { DataSource } from 'typeorm';
import { DomainError } from '../domain/errors';
import { canCancel } from '../domain/rules';
import { Listing } from '../entities/Listing';
import type { User } from '../entities/User';
import { buildListingView, type ListingView } from './listing-view';

export async function cancelListing(
  ds: DataSource,
  actor: User,
  listingId: number,
): Promise<ListingView> {
  const repo = ds.getRepository(Listing);
  const listing = await repo.findOne({ where: { id: listingId } });
  if (!listing) throw new DomainError('LISTING_NOT_FOUND', '闲置不存在');

  const rule = canCancel(listing, actor.id);
  if (!rule.ok) throw new DomainError(rule.code, rule.message);

  const now = new Date();
  const updated = await repo.update(
    { id: listingId, status: 'reserved' },
    {
      status: 'available',
      buyerId: null,
      reservedAt: null,
      updatedAt: now,
    },
  );
  if (updated.affected === 0) {
    throw new DomainError('INVALID_STATE', '该闲置当前没有可取消的预约');
  }

  const saved = await repo.findOneByOrFail({ id: listingId });
  return buildListingView(ds, saved);
}
