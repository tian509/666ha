# retro.md · 第 1 轮复盘

## 第 1 轮（2026-12-28）

- **卡在哪 / 怎么解**：Zod 只把 `price` 的值换算成分，字段名仍是 `price`，入口读 `priceCents` 得到 `undefined`，插入触发 `NOT NULL constraint failed: listings.priceCents`。解法：在 `createListingSchema` 对象级 `transform` 把 `price` 重命名为 `priceCents`，入口直接吃解析结果。（证据：`src/domain/schemas.ts:18`、`docs/iter-01/evidence.md` §3）
- **代价**：本轮砍掉检索筛选、分页与预约，只做发布、校验、配额；不砍的话半天内无法把真实红→绿和变异走完，会留下未验证的路由。
- **下轮候选**：把 `GET /api/listings` 从“返回全部在售”升级为关键词 + 分类 + 分页查询，并补空集与末页边界。（已写入 `docs/整体迭代计划.md` 第 2 轮）
