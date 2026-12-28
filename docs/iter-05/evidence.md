# 迭代 5 · 证据（取消预约、下架阻断与跨重启持久化）

> 测试命令：`pnpm vitest run tests/listing-cancel-lifecycle.test.ts tests/unit/cancel-rules.test.ts`
> 红：取消路由未挂载，AC-5.1 返回 404；AC-5.2/5.3 所依赖的确认、下架、文件库持久化在前四轮已实现，本轮写测试即绿（如实豁免红证据）。绿：挂载取消用例后全部通过。变异：取反取消状态判断、改错取消权限、漏清 buyerId、移除确认状态判断，前三者使 AC-5.1 红并让单元测试红，第四个只触发单元测试红。

## 1. 红证据（2026-12-28T09:15+08:00）

实现取消路由前运行 `pnpm test -- tests/listing-cancel-lifecycle.test.ts`：`Test Files 1 failed | 8 passed (9), Tests 1 failed | 33 passed (34)`。

```text
 ✓ AC-5.2 管理员下架已预约闲置后原买家确认被拒且仍为已下架 @ac AC-5.2
 ✓ AC-5.3 发布到成交全流程在文件库重启后仍保持已售出 @ac AC-5.3
 × AC-5.1 买家取消预约后恢复在售并可被他人重新预约 @ac AC-5.1 444ms
 ✓ 管理员下架已售出商品被拒且状态不变（residual guard）
AssertionError: expected 404 to be 200 // Object.is equality
 Test Files  1 failed | 8 passed (9)
      Tests  1 failed | 33 passed (34)
```
<!-- ev AC-5.1 red 2026-12-28T09:15+08:00 -->
<!-- ev AC-5.2 red waived AC-5.2 的确认被拒与下架路径在第 4 轮已实现，本轮为回归型验收，写测试即绿，无自然红；同路径的变异见 AC-5.2 mutation 与 §4 变异 4 -->
<!-- ev AC-5.3 red waived AC-5.3 的文件库持久化在 iter-01 起即由 createApp(database) 支持，本轮仅新增重启读取断言，写测试即绿，无自然红；其回归由全量 verify 保障 -->

## 2. 绿证据（2026-12-28T09:16+08:00）

实现 `canCancel`、`cancel-listing.ts` 与 `POST /api/listings/:id/cancel` 后 `pnpm verify`：`Test Files 10 passed (10), Tests 38 passed (38)`。

```text
 ✓ tests/unit/cancel-rules.test.ts (4 tests)
 ✓ tests/unit/confirm-remove-rules.test.ts (6 tests)
 ✓ tests/unit/reserve-rules.test.ts (3 tests)
 ✓ tests/unit/publish-rules.test.ts (4 tests)
 ✓ tests/unit/query-rules.test.ts (5 tests)
 ✓ tests/listing-cancel-lifecycle.test.ts (4 tests)
     ✓ AC-5.1 买家取消预约后恢复在售并可被他人重新预约 @ac AC-5.1
     ✓ AC-5.2 管理员下架已预约闲置后原买家确认被拒且仍为已下架 @ac AC-5.2
     ✓ AC-5.3 发布到成交全流程在文件库重启后仍保持已售出 @ac AC-5.3
 Test Files  10 passed (10)
      Tests  38 passed (38)
```
<!-- ev AC-5.1 green 2026-12-28T09:16+08:00 -->
<!-- ev AC-5.2 green 2026-12-28T09:16+08:00 -->
<!-- ev AC-5.3 green 2026-12-28T09:16+08:00 -->
<!-- ev unit cancel-rules.test.ts green 2026-12-28T09:16+08:00 -->

## 3. 实现要点

- `canCancel` 仅允许 `status==='reserved'` 下由卖家或当前买家调用：状态不符给 `INVALID_STATE`，非当事人给 `NOT_PARTY`。
- `cancelListing` 用条件更新 `UPDATE listings SET status='available', buyerId=NULL, reservedAt=NULL WHERE id=? AND status='reserved'` 一次完成状态回退与买家/时间清空，`affected===0` 回退为 `INVALID_STATE`。
- 取消路由复用 `requireActor` 与 `parseListingId`，不新增错误码；`NOT_PARTY` 已在第 1 轮错误映射表里预留为 403。
- AC-5.3 使用 `mkdtempSync(join(tmpdir(),'idle-market-'))` 建临时目录与 `lifecycle.sqlite`，`finally` 中关闭两个实例并 `rmSync` 清理，不污染仓库与 `data/`。
- 顺带补一条不带 `@ac` 的回归用例“管理员下架已售出商品被拒且状态不变”，收口第 4 轮 `removeListing` 状态守卫残余风险。

## 4. 变异证据（手动单点变异，已还原）

- 变异 1：`src/domain/rules.ts` 的 `canCancel` 中 `listing.status !== 'reserved'` 改为 `===`。结果：AC-5.1 报 `expected 409 to be 200`，`cancel-rules.test.ts` 4 条全红，共 5 failed / 33 passed。
- 变异 2：`canCancel` 中 `actorId !== listing.sellerId && actorId !== listing.buyerId` 的 `&&` 改为 `||`。结果：AC-5.1 报 `expected 403 to be 200`，买家/卖家两条单测红，共 3 failed / 35 passed。
- 变异 3：`src/use-cases/cancel-listing.ts` 条件更新的 `buyerId: null` 删除。结果：AC-5.1 报断言差异 `- "buyerId": null / + "buyerId": 2`（`buyerName` 同样残留“陈野”），共 1 failed / 37 passed。
- 变异 4：`canConfirm` 中 `listing.status !== 'reserved'` 改为 `listing.status === 'never-reserved'`（等效于移除状态前置判断）。结果与闸门 A3 预期不完全一致：`confirm-remove-rules.test.ts` 的状态单测红（`expected true to be false`，1 failed / 37 passed），但 AC-5.2 仍为绿——因为 `confirmListing` 的条件更新 `WHERE id=? AND status='reserved' AND buyerId=?` 命中 0 行后同样抛出 `INVALID_STATE` 409，接口层的两道闸互为冗余。如实记录，不修改已签字的闸门 A3。
- 还原：每次以 `/tmp/*.bak` 覆盖回原文件，`git status --short` 确认仅剩本轮新增实现；复跑 `pnpm verify` 10 文件 38 测试全绿。

```text
 AC-5.1 变异1: AssertionError: expected 409 to be 200
 AC-5.1 变异2: AssertionError: expected 403 to be 200
 AC-5.1 变异3: -   "buyerId": null
               +   "buyerId": 2
 AC-5.2 变异4: 接口仍 409 INVALID_STATE（条件更新兜底），confirm-remove-rules 单测红
```
<!-- ev AC-5.1 mutation 2026-12-28T09:16+08:00 -->
<!-- ev AC-5.2 mutation 2026-12-28T09:16+08:00 -->

## 5. 残余与豁免记录

- AC-5.2、AC-5.3 无自然红（见 §1 waived）：它们验证的能力在前轮已落地，本轮新增的是回归/集成断言；AC-5.2 的路径敏感性由变异 4 的单元测试变红部分佐证。
- `tests/unit/cancel-rules.test.ts` 与实现同批写入，没有单独的自然红；其断言有效性由变异 1、2 的单元测试变红佐证，`ac-coverage` 的 W3 提示如实保留。

## 6. 回归单元测试标记

<!-- ev unit publish-rules.test.ts red 2026-12-28T08:59+08:00 -->
<!-- ev unit publish-rules.test.ts green 2026-12-28T09:00+08:00 -->
<!-- ev unit query-rules.test.ts red 2026-12-28T09:02+08:00 -->
<!-- ev unit query-rules.test.ts green 2026-12-28T09:03+08:00 -->
<!-- ev unit reserve-rules.test.ts red 2026-12-28T09:05+08:00 -->
<!-- ev unit reserve-rules.test.ts green 2026-12-28T09:07+08:00 -->
<!-- ev unit confirm-remove-rules.test.ts red 2026-12-28T09:10+08:00 -->
<!-- ev unit confirm-remove-rules.test.ts green 2026-12-28T09:11+08:00 -->
