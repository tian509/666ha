import { In, type DataSource } from 'typeorm';
import type { Listing } from '../entities/Listing';
import { User } from '../entities/User';

export interface ListingView {
  id: number;
  title: string;
  description: string;
  priceCents: number;
  price: number;
  category: string;
  condition: string;
  status: string;
  sellerId: number;
  sellerName: string;
  buyerId: number | null;
  buyerName: string | null;
  createdAt: Date;
  updatedAt: Date;
  reservedAt: Date | null;
  soldAt: Date | null;
  removedAt: Date | null;
}

export async function buildListingViews(ds: DataSource, listings: Listing[]): Promise<ListingView[]> {
  if (listings.length === 0) return [];
  const userIds = new Set<number>();
  for (const listing of listings) {
    userIds.add(listing.sellerId);
    if (listing.buyerId !== null) userIds.add(listing.buyerId);
  }
  const users = await ds.getRepository(User).find({ where: { id: In([...userIds]) } });
  const names = new Map(users.map((user) => [user.id, user.name]));
  return listings.map((listing) => ({
    id: listing.id,
    title: listing.title,
    description: listing.description,
    priceCents: listing.priceCents,
    price: Number((listing.priceCents / 100).toFixed(2)),
    category: listing.category,
    condition: listing.condition,
    status: listing.status,
    sellerId: listing.sellerId,
    sellerName: names.get(listing.sellerId) ?? '未知用户',
    buyerId: listing.buyerId,
    buyerName: listing.buyerId === null ? null : (names.get(listing.buyerId) ?? '未知用户'),
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
    reservedAt: listing.reservedAt,
    soldAt: listing.soldAt,
    removedAt: listing.removedAt,
  }));
}

export async function buildListingView(ds: DataSource, listing: Listing): Promise<ListingView> {
  const [view] = await buildListingViews(ds, [listing]);
  return view;
}
