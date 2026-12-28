import type { DataSource } from 'typeorm';
import { User } from '../entities/User';

export const DEMO_USERS = [
  { id: 1, name: '林晓', role: 'student' as const },
  { id: 2, name: '陈野', role: 'student' as const },
  { id: 3, name: '周宁', role: 'student' as const },
  { id: 4, name: '平台管理员', role: 'admin' as const },
];

export async function seedDemoUsers(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(User);
  if ((await repo.count()) > 0) return;
  for (const item of DEMO_USERS) {
    await repo.save(repo.create(item));
  }
}
