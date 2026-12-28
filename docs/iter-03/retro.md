# retro.md · 第 3 轮复盘

## 第 3 轮（2026-12-28）

- **卡在哪 / 怎么解**：第一版并发测试用 `Promise.all` 调两个 `app.inject`，但在单进程同步 SQLite 下两个请求顺序完成；手动删掉条件更新的 `status:'available'` 后测试仍通过（变异存活），并发判据是假的。解法：在 `reserveListing` 的 `findOne/canReserve` 与条件更新之间 `await setImmediate` 让出事件循环模拟异步 DB I/O 间隙，重新变异后 AC-3.3 变为 `[200, 200]`，确认测试能抓到双写。（证据：`src/use-cases/reserve-listing.ts:21`、`docs/iter-03/evidence.md` §4）
- **代价**：没有引入多连接/多进程真并发测试，也没有上事务或悲观锁；单进程内靠 SQLite 条件更新原子性保证正确，多实例部署的锁竞争留作技术债。接受一次 `setImmediate` 的微小延迟换取可测试的交错窗口。
- **下轮候选**：确认收货与下架沿用“先读判定 + 条件更新”的结构，并补上 AC-4.2 非买家确认 403 与 AC-4.3 学生自行下架 403 的权限断言。（已写入 `docs/整体迭代计划.md` 第 4 轮）
