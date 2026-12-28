import type { DataSource } from 'typeorm';
import {
  escapeLikePattern,
  pageOffset,
  resolveVisibleStatuses,
  type ListingStatusFilter,
} from '../domain/query';
import { Listing } from '../entities/Listing';
import { buildListingViews, type ListingView } from './listing-view';

export interface SearchListingsOptions {
  actor?: { id: number; role: string } | null;
  q?: string;
  category?: string;
  status?: ListingStatusFilter;
  page?: number;
  pageSize?: number;
}

export interface SearchListingsResult {
  items: ListingView[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function searchListings(
  ds: DataSource,
  options: SearchListingsOptions = {},
): Promise<SearchListingsResult> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 10;
  const statuses = resolveVisibleStatuses(
    options.status ?? 'available',
    options.actor?.role ?? 'student',
  );

  const qb = ds
    .getRepository(Listing)
    .createQueryBuilder('listing')
    .where('listing.status IN (:...statuses)', { statuses });

  if (options.q) {
    const pattern = `%${escapeLikePattern(options.q)}%`;
    qb.andWhere(
      "(listing.title LIKE :pattern ESCAPE '\\' OR listing.description LIKE :pattern ESCAPE '\\')",
      { pattern },
    );
  }
  if (options.category) {
    qb.andWhere('listing.category = :category', { category: options.category });
  }

  const total = await qb.getCount();
  const rows = await qb
    .orderBy('listing.createdAt', 'DESC')
    .addOrderBy('listing.id', 'DESC')
    .skip(pageOffset(page, pageSize))
    .take(pageSize)
    .getMany();
  const items = await buildListingViews(ds, rows);
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}
