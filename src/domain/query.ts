import type { ListingStatus } from '../entities/Listing';

export const STATUS_FILTERS = ['available', 'reserved', 'sold', 'all'] as const;
export type ListingStatusFilter = (typeof STATUS_FILTERS)[number];

export function resolveVisibleStatuses(filter: ListingStatusFilter, role: string): ListingStatus[] {
  if (filter !== 'all') return [filter];
  if (role === 'admin') return ['available', 'reserved', 'sold', 'removed'];
  return ['available', 'reserved', 'sold'];
}

export function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

export function pageOffset(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}
