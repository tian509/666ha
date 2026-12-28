import fs from 'node:fs';
import path from 'node:path';
import { DataSource } from 'typeorm';
import { Listing } from '../entities/Listing';
import { User } from '../entities/User';

export function createDataSource(database = ':memory:'): DataSource {
  if (database !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(database)), { recursive: true });
  }
  return new DataSource({
    type: 'better-sqlite3',
    database,
    entities: [User, Listing],
    synchronize: true,
    dropSchema: false,
    logging: false,
  });
}
