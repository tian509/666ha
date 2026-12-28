import type { DataSource } from 'typeorm';
import { User } from '../entities/User';

export async function listUsers(ds: DataSource) {
  const users = await ds.getRepository(User).find({ order: { id: 'ASC' } });
  return users.map((user) => ({ id: user.id, name: user.name, role: user.role }));
}
