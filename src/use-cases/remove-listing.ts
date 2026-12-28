import { In, type DataSource } from 'typeorm';
import { DomainError } from '../domain/errors';
import { canRemove } from '../domain/rules';
import { Listing } from '../entities/Listing';
import type { User } from '../entities/User';
import { buildListingView, type ListingView } from './listing-view';

export async function removeListing(
  ds: DataSource,
  actor: User,
  listingId: number,
): Promise<ListingView> {
  const repo = ds.getRepository(Listing);
  const listing = await repo.findOne({ where: { id: listingId } });
  if (!listing) throw new DomainError('LISTING_NOT_FOUND', '闲置不存在');

  const rule = canRemove(listing, actor);
  if (!rule.ok) throw new DomainError(rule.code, rule.message);

  const now = new Date();
  const updated = await repo.update(
    { id: listingId, status: In(['available', 'reserved']) },
    {
      status: 'removed',
      removedAt: now,
      updatedAt: now,
    },
  );
  if (updated.affected === 0) {
    throw new DomainError('INVALID_STATE', '该闲置当前状态不可下架');
  }

  const saved = await repo.findOneByOrFail({ id: listingId });
  return buildListingView(ds, saved);
}
