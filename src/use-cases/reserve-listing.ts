import type { DataSource } from 'typeorm';
import { DomainError } from '../domain/errors';
import type { User } from '../entities/User';
import type { ListingView } from './listing-view';

export async function reserveListing(
  _ds: DataSource,
  _actor: User,
  _listingId: number,
): Promise<ListingView> {
  throw new DomainError('NOT_IMPLEMENTED', '预约闲置尚未实现');
}
