import type { DataSource } from 'typeorm';
import type { ListingView } from './listing-view';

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
  _ds: DataSource,
  _options: SearchListingsOptions = {},
): Promise<SearchListingsResult> {
  return { items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 };
}
