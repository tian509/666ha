import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ListingStatus = 'available' | 'reserved' | 'sold' | 'removed';

@Entity('listings')
export class Listing {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 40 })
  title!: string;

  @Column('varchar', { length: 500 })
  description!: string;

  @Column('integer')
  priceCents!: number;

  @Column('varchar', { length: 20 })
  category!: string;

  @Column('varchar', { name: 'item_condition', length: 20 })
  condition!: string;

  @Column('varchar', { length: 16, default: 'available' })
  status!: ListingStatus;

  @Column('integer')
  sellerId!: number;

  @Column('integer', { nullable: true })
  buyerId!: number | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt!: Date;

  @Column('datetime', { nullable: true })
  reservedAt!: Date | null;

  @Column('datetime', { nullable: true })
  soldAt!: Date | null;

  @Column('datetime', { nullable: true })
  removedAt!: Date | null;
}
