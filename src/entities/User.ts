import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type UserRole = 'student' | 'admin';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column('varchar', { length: 30 })
  name!: string;

  @Column('varchar', { length: 10 })
  role!: UserRole;
}
