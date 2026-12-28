# AC-2.1 事实清单（脚本抽取，0 token）



- 测试：tests/listing-browse.test.ts
- 实现：src/app.ts（136 行）
- Given：库中有 12 条在售闲置，其中 2 条为“教材书籍”且标题含“高等数学”，另 10 条为其他分类或标题
- When：以 `q=高等数学&category=教材书籍&page=1&pageSize=10` 请求 `GET /api/listings`
- Then：返回 200；`items` 恰为那 2 条“教材书籍”（标题都含“高等数学”）、`total=2`、`page=1`、`pageSize=10`；按创建先后倒序（同秒按 id 倒序）且无重复

## 分支

- if (!raw || !Number.isInteger(id) || id <= 0) {（src/app.ts:45）
- if (!user) throw new DomainError('UNAUTHENTICATED', '登录身份不存在');（src/app.ts:49）
- if (!Number.isInteger(id) || id <= 0) {（src/app.ts:55）
- if (error instanceof DomainError) {（src/app.ts:68）
- if (error.details !== undefined) payload.issues = error.details;（src/app.ts:70）
- if (!parsed.success) throw validationError(parsed.error);（src/app.ts:84）
- const actor = actorHeader === undefined ? null : await requireActor(ds, actorHeader);（src/app.ts:91）
- if (!parsed.success) throw validationError(parsed.error);（src/app.ts:93）
- if (ds.isInitialized) await ds.destroy();（src/app.ts:131）

## 拒绝路径 / 返回

- throw new DomainError('UNAUTHENTICATED', '请先选择登录身份');（src/app.ts:46）
- if (!user) throw new DomainError('UNAUTHENTICATED', '登录身份不存在');（src/app.ts:49）
- throw new DomainError('LISTING_NOT_FOUND', '闲置不存在');（src/app.ts:56）
- return reply.status(500).send({ error: 'INTERNAL_ERROR', message: '服务器内部错误' });（src/app.ts:73）
- return reply.status(201).send(created);（src/app.ts:86）
- const payload: Record<string, unknown> = { error: error.code, message: error.message };（src/app.ts:69）
- const payload: Record<string, unknown> = { error: error.code, message: error.message };（src/app.ts:69）
- return reply.status(500).send({ error: 'INTERNAL_ERROR', message: '服务器内部错误' });（src/app.ts:73）
- app.get('/api/health', async () => ({ ok: true }));（src/app.ts:78）

## 边界

- if (!raw || !Number.isInteger(id) || id <= 0) {（src/app.ts:45）
- if (!Number.isInteger(id) || id <= 0) {（src/app.ts:55）

## 副作用

- const actor = await requireActor(ds, request.headers['x-user-id']);（src/app.ts:82）
- const parsed = createListingSchema.safeParse(request.body);（src/app.ts:83）
- const actorHeader = request.headers['x-user-id'];（src/app.ts:90）
- const parsed = listQuerySchema.safeParse(request.query);（src/app.ts:92）
- const actor = await requireActor(ds, request.headers['x-user-id']);（src/app.ts:101）
- const params = request.params as { id: string };（src/app.ts:102）
- const actor = await requireActor(ds, request.headers['x-user-id']);（src/app.ts:107）
- const params = request.params as { id: string };（src/app.ts:108）
- const actor = await requireActor(ds, request.headers['x-user-id']);（src/app.ts:113）
- const params = request.params as { id: string };（src/app.ts:114）
- const actor = await requireActor(ds, request.headers['x-user-id']);（src/app.ts:119）
- const params = request.params as { id: string };（src/app.ts:120）
- const total = await repo.count();（src/app.ts:126）

## 脚本读不懂的点

- 判据里的"200"在实现里没出现
- 判据里的"10"在实现里没出现

> 本清单**没有经过语义理解**：它只说"代码里有哪些形式的判断与返回"，
> 不说"这些判断是否对应判据"。后者交给 `--ask` 或人。
