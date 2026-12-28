import type { DataSource } from 'typeorm';
import { Listing } from '../entities/Listing';
import { buildListingViews, type ListingView } from './listing-view';

export interface SearchListingsOptions {
  actor?: { id: number; role: string } | null;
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
  _options: SearchListingsOptions = {},
): Promise<SearchListingsResult> {
  const listings = await ds.getRepository(Listing).find({
    where: { status: 'available' },
    order: { createdAt: 'DESC', id: 'DESC' },
  });
  const items = await buildListingViews(ds, listings);
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 10,
    totalPages: Math.ceil(items.length / 10),
  };
}
