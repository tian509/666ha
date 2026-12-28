import type { ListingStatus } from '../entities/Listing';

export const STATUS_FILTERS = ['available', 'reserved', 'sold', 'all'] as const;
export type ListingStatusFilter = (typeof STATUS_FILTERS)[number];

export function resolveVisibleStatuses(
  _filter: ListingStatusFilter,
  _role: string,
): ListingStatus[] {
  throw new Error('NOT_IMPLEMENTED: resolveVisibleStatuses');
}

export function escapeLikePattern(_input: string): string {
  throw new Error('NOT_IMPLEMENTED: escapeLikePattern');
}

export function pageOffset(_page: number, _pageSize: number): number {
  throw new Error('NOT_IMPLEMENTED: pageOffset');
}
