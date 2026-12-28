import type { DataSource } from 'typeorm';
import type { User } from '../entities/User';
import { DomainError } from '../domain/errors';
import type { ListingView } from './listing-view';

export interface CreateListingInput {
  title: string;
  description: string;
  priceCents: number;
  category: string;
  condition: string;
}

export async function createListing(
  _ds: DataSource,
  _actor: User,
  _input: CreateListingInput,
): Promise<ListingView> {
  throw new DomainError('NOT_IMPLEMENTED', '发布闲置尚未实现');
}
