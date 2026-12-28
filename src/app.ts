import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Fastify from 'fastify';
import type { DataSource } from 'typeorm';
import { z } from 'zod';
import { DomainError, type DomainErrorCode } from './domain/errors';
import { createListingSchema, listQuerySchema } from './domain/schemas';
import { Listing } from './entities/Listing';
import { User } from './entities/User';
import { createDataSource } from './infra/data-source';
import { seedDemoUsers } from './infra/seed';
import { createListing } from './use-cases/create-listing';
import { cancelListing } from './use-cases/cancel-listing';
import { confirmListing } from './use-cases/confirm-listing';
import { listUsers } from './use-cases/list-users';
import { removeListing } from './use-cases/remove-listing';
import { reserveListing } from './use-cases/reserve-listing';
import { searchListings } from './use-cases/search-listings';

const STATUS_BY_CODE: Record<DomainErrorCode, number> = {
  UNAUTHENTICATED: 401,
  VALIDATION_ERROR: 422,
  ADMIN_ONLY: 403,
  CANNOT_RESERVE_OWN: 403,
  NOT_BUYER: 403,
  NOT_PARTY: 403,
  LISTING_NOT_FOUND: 404,
  LISTING_QUOTA_EXCEEDED: 409,
  LISTING_NOT_AVAILABLE: 409,
  INVALID_STATE: 409,
  NOT_IMPLEMENTED: 501,
};

function validationError(error: z.ZodError): DomainError {
  return new DomainError(
    'VALIDATION_ERROR',
    '输入不合法，请检查后重试',
    error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  );
}

async function requireActor(ds: DataSource, header: string | string[] | undefined): Promise<User> {
  const raw = Array.isArray(header) ? header[0] : header;
  const id = Number(raw);
  if (!raw || !Number.isInteger(id) || id <= 0) {
    throw new DomainError('UNAUTHENTICATED', '请先选择登录身份');
  }
  const user = await ds.getRepository(User).findOne({ where: { id } });
  if (!user) throw new DomainError('UNAUTHENTICATED', '登录身份不存在');
  return user;
}

function parseListingId(raw: unknown): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new DomainError('LISTING_NOT_FOUND', '闲置不存在');
  }
  return id;
}

export async function createApp(database = ':memory:') {
  const ds = createDataSource(database);
  await ds.initialize();
  await seedDemoUsers(ds);
  const app = Fastify({ logger: false });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof DomainError) {
      const payload: Record<string, unknown> = { error: error.code, message: error.message };
      if (error.details !== undefined) payload.issues = error.details;
      return reply.status(STATUS_BY_CODE[error.code]).send(payload);
    }
    return reply.status(500).send({ error: 'INTERNAL_ERROR', message: '服务器内部错误' });
  });

  const indexHtml = readFileSync(resolve(process.cwd(), 'public/index.html'), 'utf-8');
  app.get('/', async (_request, reply) => reply.type('text/html; charset=utf-8').send(indexHtml));
  app.get('/api/health', async () => ({ ok: true }));
  app.get('/api/users', async () => ({ items: await listUsers(ds) }));

  app.post('/api/listings', async (request, reply) => {
    const actor = await requireActor(ds, request.headers['x-user-id']);
    const parsed = createListingSchema.safeParse(request.body);
    if (!parsed.success) throw validationError(parsed.error);
    const created = await createListing(ds, actor, parsed.data);
    return reply.status(201).send(created);
  });

  app.get('/api/listings', async (request) => {
    const actorHeader = request.headers['x-user-id'];
    const actor = actorHeader === undefined ? null : await requireActor(ds, actorHeader);
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) throw validationError(parsed.error);
    return searchListings(ds, {
      actor: actor ? { id: actor.id, role: actor.role } : null,
      ...parsed.data,
    });
  });

  app.post('/api/listings/:id/reserve', async (request) => {
    const actor = await requireActor(ds, request.headers['x-user-id']);
    const params = request.params as { id: string };
    return reserveListing(ds, actor, parseListingId(params.id));
  });

  app.post('/api/listings/:id/confirm', async (request) => {
    const actor = await requireActor(ds, request.headers['x-user-id']);
    const params = request.params as { id: string };
    return confirmListing(ds, actor, parseListingId(params.id));
  });

  app.post('/api/listings/:id/cancel', async (request) => {
    const actor = await requireActor(ds, request.headers['x-user-id']);
    const params = request.params as { id: string };
    return cancelListing(ds, actor, parseListingId(params.id));
  });

  app.post('/api/listings/:id/remove', async (request) => {
    const actor = await requireActor(ds, request.headers['x-user-id']);
    const params = request.params as { id: string };
    return removeListing(ds, actor, parseListingId(params.id));
  });

  app.get('/api/stats', async () => {
    const repo = ds.getRepository(Listing);
    const total = await repo.count();
    return { total };
  });

  app.addHook('onClose', async () => {
    if (ds.isInitialized) await ds.destroy();
  });

  return app;
}
