# 代码导览图 · 第 03 组（闲置集市）

> 一个图 + 关键文件说明。只描述已提交到 `main` 的代码；答辩时按指定人指认用。

## 1 目录分层

```text
D:\算法设计与分析实验报告总\2026-12-28-08-45-16
├─ public/index.html              同源最小前端（身份下拉 + 发布表单 + 检索筛选 + 列表操作按钮，无构建步骤）
├─ src/
│  ├─ entities/                   表结构唯一真源（TypeORM 装饰器实体）
│  │  ├─ User.ts                  @Entity('users')：id、name、role
│  │  └─ Listing.ts               @Entity('listings')：标题/描述/价格分/分类/成色/状态/卖家/买家/时间戳
│  ├─ domain/                     纯规则与输入契约，不碰数据库、不 import infra
│  │  ├─ errors.ts                DomainError + DomainErrorCode（全部业务错误码枚举）
│  │  ├─ rules.ts                 纯函数：yuanToCents、countsTowardQuota、canReserve、canConfirm、canRemove、canCancel
│  │  ├─ schemas.ts               Zod：createListingSchema（trim、范围、两位小数→分）、listQuerySchema（默认/上下界）
│  │  └─ query.ts                 resolveVisibleStatuses（all 对管理员含 removed）、escapeLikePattern、pageOffset
│  ├─ use-cases/                  用例编排（调 domain 规则 + TypeORM 仓储）
│  │  ├─ create-listing.ts        配额检查（事务内 count available+reserved）→ save
│  │  ├─ search-listings.ts       QueryBuilder 过滤（status IN / q LIKE / category）→ count → 稳定分页
│  │  ├─ listing-view.ts          ListingView 组装（批量补 sellerName / buyerName）
│  │  ├─ reserve-listing.ts       canReserve → 条件更新 WHERE id AND status='available' → affected 判冲突
│  │  ├─ confirm-listing.ts       canConfirm → 条件更新 WHERE id AND status='reserved' AND buyerId=actor
│  │  ├─ cancel-listing.ts        canCancel（买卖双方）→ 条件更新回 available 并清空 buyerId/reservedAt
│  │  ├─ remove-listing.ts        canRemove（仅管理员）→ 条件更新 available|reserved → removed
│  │  └─ list-users.ts            预置身份列表
│  ├─ infra/
│  │  ├─ data-source.ts           createDataSource(database)（见 §4）
│  │  └─ seed.ts                  DEMO_USERS（1 林晓 / 2 陈野 / 3 周宁 / 4 平台管理员），空表时写入
│  ├─ app.ts                      createApp(database)：建库→种子→Fastify→错误映射→路由→onClose 销毁
│  └─ server.ts                   启动入口：PORT（默认 3000）、DATABASE_PATH（默认 data/idle-market.sqlite）
├─ tests/
│  ├─ listing-create.test.ts      AC-1.1 / AC-1.2 / AC-1.3
│  ├─ listing-browse.test.ts      AC-2.1 / AC-2.2 / AC-2.3
│  ├─ listing-reserve.test.ts     AC-3.1 / AC-3.2 / AC-3.3
│  ├─ listing-confirm-remove.test.ts AC-4.1 / AC-4.2 / AC-4.3
│  ├─ listing-cancel-lifecycle.test.ts AC-5.1 / AC-5.2 / AC-5.3（+ 1 条非 AC 回归）
│  └─ unit/                       纯规则单测（publish / query / reserve / confirm-remove / cancel）
├─ tools/                         课程门禁脚本（approve / gate-check / plan-check / ac-coverage / spot-check / trace-log / …）
└─ docs/                          选题、盘问、PRD、计划、五轮过程、轨迹、答辩材料
```

**依赖方向**：`app.ts → use-cases → domain + entities`；`use-cases → infra（仅 DataSource 类型）`。`domain/**` 不依赖 `infra/**` 与 `entities/**` 的运行时代码；验收测试只 `import { createApp } from '../src/app'`，不直接 import `src/domain/**` 或 `src/infra/**`。

## 2 逐轮增量：每轮“新增了什么”

| 迭代 | 新增业务代码 | 新增/变化实体类 | 说明 |
|---|---|---|---|
| iter-01（半天 2）发布闲置 | `errors.ts`、`rules.ts`（yuanToCents/countsTowardQuota）、`schemas.ts`、`create-listing.ts`、`listing-view.ts`、`app.ts`（health/users/POST listings） | **第一次建 2 个实体**：`User`（users）、`Listing`（listings，含后续轮要用的 status/buyerId/reservedAt/soldAt/removedAt 全部列） | 金额以“分”存 integer，避免浮点；配额 5 条按 available+reserved 计 |
| iter-02（半天 3）浏览检索 | `query.ts`、`search-listings.ts`、`app.ts` 挂 `GET /api/listings` | 无新增实体/字段 | 状态过滤默认 available；`all` 对管理员含 removed；`createdAt DESC, id DESC` 稳定排序 |
| iter-03（半天 5）预约锁定 | `rules.ts` 加 `canReserve`、`reserve-listing.ts`、`app.ts` 挂 `POST /:id/reserve` | 无新增实体/字段（复用 status/buyerId/reservedAt） | 条件更新 `WHERE id=? AND status='available'`，`affected===0` → 409；`setImmediate` 让出事件循环使并发测试可交错 |
| iter-04（半天 6）确认与下架 | `rules.ts` 加 `canConfirm`、`canRemove`，`confirm-listing.ts`、`remove-listing.ts`、`app.ts` 挂 `POST /:id/confirm`、`POST /:id/remove` | 无新增实体/字段（复用 soldAt/removedAt） | 确认需 `reserved + buyerId=actor`；下架仅 admin 且目标为 available/reserved |
| iter-05（半天 7）取消与收口 | `rules.ts` 加 `canCancel`，`cancel-listing.ts`、`app.ts` 挂 `POST /:id/cancel`；`server.ts`、`public/index.html`（收尾补） | 无新增实体/字段 | 取消回到 available 并清空 buyerId/reservedAt；AC-5.3 用临时文件库验证关闭重开数据仍在 |

**实体类清单（最终态，仅 2 个，符合“核心实体 ≤2”）**：

- `src/entities/User.ts` → `@Entity('users')`：`id`(PK 自增)、`name`(varchar 30)、`role`(varchar 10，'student' | 'admin')。
- `src/entities/Listing.ts` → `@Entity('listings')`：`id`、`title`(40)、`description`(500)、`priceCents`(integer)、`category`(20)、`@Column({name:'item_condition'}) condition`(20)、`status`(16，默认 'available')、`sellerId`、`buyerId`(nullable)、`createdAt`/`updatedAt`(`@CreateDateColumn`/`@UpdateDateColumn`)、`reservedAt`/`soldAt`/`removedAt`(nullable datetime)。

## 3 自动生成的表结构（由实体 `synchronize: true` 生成的实际 DDL）

以下为对空库初始化后 `SELECT type, name, sql FROM sqlite_master WHERE type IN ('table','index') AND name NOT LIKE 'sqlite_%'` 的实测输出（仅 2 张表，无额外关联表；交易状态内聚在 listings，不单设订单实体）：

```sql
CREATE TABLE "users" (
  "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  "name" varchar(30) NOT NULL,
  "role" varchar(10) NOT NULL
);

CREATE TABLE "listings" (
  "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  "title" varchar(40) NOT NULL,
  "description" varchar(500) NOT NULL,
  "priceCents" integer NOT NULL,
  "category" varchar(20) NOT NULL,
  "item_condition" varchar(20) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT ('available'),
  "sellerId" integer NOT NULL,
  "buyerId" integer,
  "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
  "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
  "reservedAt" datetime,
  "soldAt" datetime,
  "removedAt" datetime
);
```

> 复现命令（仓库根目录）：`node_modules/.bin/tsx -e "import { createDataSource } from './src/infra/data-source'; (async () => { const ds = createDataSource(':memory:'); await ds.initialize(); console.log(await ds.query(\"SELECT sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'\")); await ds.destroy(); })();"`

## 4 DataSource 配置（`src/infra/data-source.ts`）

```ts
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
```

- `type: 'better-sqlite3'`：同步驱动，单连接；`:memory:` 用于验收测试隔离，文件路径用于 `pnpm start`（默认 `data/idle-market.sqlite`）与 AC-5.3 重启验证。
- `entities: [User, Listing]`：显式注册两个实体，表结构由装饰器自动推导，无手写迁移。
- `synchronize: true`：启动时按实体建表/补列；`dropSchema: false` 保证重启不丢数据（AC-5.3 依赖）；`logging: false` 保持测试输出干净。
- 非内存库先 `mkdirSync(..., { recursive: true })`，确保 `data/` 不存在时也能首次启动。
- 生命周期：`createApp` 内 `initialize()` → `seedDemoUsers`（users 空表才写 4 个预置身份）→ `onClose` 钩子 `destroy()`；`server.ts` 捕获 `SIGINT/SIGTERM` 关闭。

## 5 关键文件与“哪里最容易坏”

| 文件 | 关键点 | 答辩可指认 |
|---|---|---|
| `src/use-cases/reserve-listing.ts` | 条件更新 `WHERE id=? AND status='available'`，`affected===0` 抛 `LISTING_NOT_AVAILABLE` | 并发预约只成一人；删掉 `status:'available'` 条件会被 AC-3.3 抓到 |
| `src/domain/rules.ts` | 5 个 `canXxx` 纯函数，判定顺序固定（状态/角色在前，身份在后） | 所有 403/409 语义来源；单测直接覆盖 |
| `src/use-cases/confirm-listing.ts` | `WHERE id=? AND status='reserved' AND buyerId=?`，即使前置规则被绕过也不写入 sold | 已下架/非买家确认都不会改成 sold（两道闸） |
| `src/use-cases/cancel-listing.ts` | 同一条 UPDATE 同时写回 `available`、`buyerId=NULL`、`reservedAt=NULL` | 漏清 buyerId 会被 AC-5.1 抓到 |
| `src/use-cases/search-listings.ts` | `orderBy createdAt DESC, addOrderBy id DESC` + `skip/take` | 同秒创建的稳定分页 |
| `src/domain/schemas.ts` | `price` 两位小数校验后 `transform` 成 `priceCents`（对象级 transform） | 金额以分入库，无浮点误差 |
| `src/infra/data-source.ts` | `synchronize:true` + `dropSchema:false` | 重启后数据仍在（AC-5.3） |
