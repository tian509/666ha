# retro.md · 第 2 轮复盘

## 第 2 轮（2026-12-28）

- **卡在哪 / 怎么解**：SQLite 的 `datetime('now')` 只有秒级精度，同一测试里连续创建的 12 条 `createdAt` 相同，单按时间排序不稳定，第 1 页与第 2 页可能漂移。解法：在 `createdAt DESC` 后追加 `id DESC`，并在单测里验证 `pageOffset=(page-1)*pageSize`。（证据：`src/use-cases/search-listings.ts:56`、`tests/unit/query-rules.test.ts:61`）
- **代价**：没有另建 `created_at_ms` 字段或内存游标分页；在秒内高并发发布时只能按自增 id 区分先后，跨秒后仍按时间。好处是不新增列、不破坏第 1 轮实体。
- **下轮候选**：预约接口只允许在售商品，并在同一事务里做条件更新；把第 1 轮遗留的“已预约计入配额”纳入 AC-3.1 的回归断言。（已写入 `docs/整体迭代计划.md` 第 3 轮）
