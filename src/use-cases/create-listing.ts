import { In, type DataSource } from 'typeorm';
import { DomainError } from '../domain/errors';
import { countsTowardQuota, MAX_ACTIVE_LISTINGS } from '../domain/rules';
import { Listing } from '../entities/Listing';
import type { User } from '../entities/User';
import { buildListingView, type ListingView } from './listing-view';

export interface CreateListingInput {
  title: string;
  description: string;
  priceCents: number;
  category: string;
  condition: string;
}

export async function createListing(
  ds: DataSource,
  actor: User,
  input: CreateListingInput,
): Promise<ListingView> {
  const saved = await ds.transaction(async (manager) => {
    const repo = manager.getRepository(Listing);
    const active = await repo.find({
      where: { sellerId: actor.id, status: In(['available', 'reserved']) },
    });
    const activeCount = active.filter((listing) => countsTowardQuota(listing.status)).length;
    if (activeCount >= MAX_ACTIVE_LISTINGS) {
      throw new DomainError(
        'LISTING_QUOTA_EXCEEDED',
        `最多同时保留 ${MAX_ACTIVE_LISTINGS} 条在售或已预约的闲置`,
      );
    }
    const listing = repo.create({
      title: input.title,
      description: input.description,
      priceCents: input.priceCents,
      category: input.category,
      condition: input.condition,
      status: 'available',
      sellerId: actor.id,
      buyerId: null,
      reservedAt: null,
      soldAt: null,
      removedAt: null,
    });
    return repo.save(listing);
  });
  return buildListingView(ds, saved);
}
