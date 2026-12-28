# 迭代 4 · 证据（成交确认与违规下架）

> 测试命令：`pnpm vitest run tests/listing-confirm-remove.test.ts tests/unit/confirm-remove-rules.test.ts`
> 红：确认/下架路由尚未挂载（404），规则函数未导出；绿：实现 `canConfirm`/`canRemove` 与两个用例后全过；变异：分别取反买家判断、状态判断、管理员判断，对应 AC 均变异红，随后还原。

## 1. 红证据（2026-12-28T09:10+08:00）

先写测试、尚未挂载路由与规则时运行：`Test Files 1 failed | 6 passed (7), Tests 3 failed | 21 passed (24)`。新增单测文件在实现前也因 `canConfirm`/`canRemove` 未导出而失败。

```text
 FAIL  tests/listing-confirm-remove.test.ts > US-4 成交确认与违规下架 > AC-4.1 买家确认收货后变为已售出并退出公开列表 @ac AC-4.1
AssertionError: expected 404 to be 200

 FAIL  tests/listing-confirm-remove.test.ts > US-4 成交确认与违规下架 > AC-4.2 非预约买家确认收货被拒且状态不变 @ac AC-4.2
AssertionError: expected 404 to be 403

 FAIL  tests/listing-confirm-remove.test.ts > US-4 成交确认与违规下架 > AC-4.3 管理员下架在售闲置并阻断预约，学生自行下架被拒 @ac AC-4.3
AssertionError: expected 404 to be 200

 Test Files  1 failed | 6 passed (7)
      Tests  3 failed | 21 passed (24)
```
<!-- ev AC-4.1 red 2026-12-28T09:10+08:00 -->
<!-- ev AC-4.2 red 2026-12-28T09:10+08:00 -->
<!-- ev AC-4.3 red 2026-12-28T09:10+08:00 -->
<!-- ev unit confirm-remove-rules.test.ts red 2026-12-28T09:10+08:00 -->

## 2. 绿证据（2026-12-28T09:11+08:00）

实现后 `pnpm verify`：`Test Files 8 passed (8), Tests 30 passed (30)`。

```text
 ✓ tests/unit/confirm-remove-rules.test.ts (6 tests)
 ✓ tests/listing-confirm-remove.test.ts (3 tests)
     ✓ AC-4.1 买家确认收货后变为已售出并退出公开列表 @ac AC-4.1
     ✓ AC-4.2 非预约买家确认收货被拒且状态不变 @ac AC-4.2
     ✓ AC-4.3 管理员下架在售闲置并阻断预约，学生自行下架被拒 @ac AC-4.3
 ✓ tests/listing-reserve.test.ts (3 tests)
 ✓ tests/listing-create.test.ts (3 tests)
 ✓ tests/listing-browse.test.ts (3 tests)
 Test Files  8 passed (8)
      Tests  30 passed (30)
```
<!-- ev AC-4.1 green 2026-12-28T09:11+08:00 -->
<!-- ev AC-4.2 green 2026-12-28T09:11+08:00 -->
<!-- ev AC-4.3 green 2026-12-28T09:11+08:00 -->
<!-- ev unit confirm-remove-rules.test.ts green 2026-12-28T09:11+08:00 -->

## 3. 实现要点

- `src/domain/rules.ts` 新增 `canConfirm`（先判 `status==='reserved'` 再判 `buyerId===actorId`，依次给 `INVALID_STATE` 与 `NOT_BUYER`）与 `canRemove`（先判 `role==='admin'` 给 `ADMIN_ONLY`，再判状态只能为 `available`/`reserved`，否则 `INVALID_STATE`）。
- `src/use-cases/confirm-listing.ts`：`repo.update({ id, status:'reserved', buyerId: actor.id }, { status:'sold', soldAt: now })`，`affected===0` 回退为 `INVALID_STATE`，防止并发下非买家确认或重复确认。
- `src/use-cases/remove-listing.ts`：`repo.update({ id, status: In(['available','reserved']) }, { status:'removed', removedAt: now })`，已售出/已下架不可被改写。
- `src/app.ts` 挂载 `POST /api/listings/:id/confirm` 与 `POST /api/listings/:id/remove`，均经 `requireActor` 取当前身份，错误映射沿用 403/404/409。

## 4. 变异证据（手动单点变异，已还原）

- 变异 1：`src/domain/rules.ts` 的 `canConfirm` 中 `listing.buyerId !== actorId` 改为 `===`。结果：AC-4.1 报 `expected 403 to be 200`、AC-4.2 报 `expected 409 to be 403`，2 个单测同时红，测试退出码 1。
- 变异 2：`canConfirm` 中 `listing.status !== 'reserved'` 改为 `===`。结果：AC-4.1、AC-4.2 均红，3 个确认规则单测红。
- 变异 3：`canRemove` 中 `actor.role !== 'admin'` 改为 `===`。结果：AC-4.3 报 `expected 403 to be 200`，3 个下架规则单测红。
- 还原：每次变异后以备份覆盖回 `src/domain/rules.ts`，`git diff` 核对仅剩新增的 `canConfirm`/`canRemove` 定义；最终 `pnpm verify` 8 文件 30 测试全绿。

```text
 FAIL  tests/listing-confirm-remove.test.ts > AC-4.1 ... 
AssertionError: expected 403 to be 200
 FAIL  tests/listing-confirm-remove.test.ts > AC-4.2 ...
AssertionError: expected 409 to be 403
 FAIL  tests/listing-confirm-remove.test.ts > AC-4.3 ...
AssertionError: expected 403 to be 200
      Tests  4 failed | 26 passed (30)   （变异 1）
      Tests  4 failed | 26 passed (30)   （变异 3）
```
<!-- ev AC-4.1 mutation 2026-12-28T09:11+08:00 -->
<!-- ev AC-4.2 mutation 2026-12-28T09:11+08:00 -->
<!-- ev AC-4.3 mutation 2026-12-28T09:11+08:00 -->

## 5. 尚未被测试捕获的残余变异（如实记录）

- `remove-listing.ts` 条件更新里的 `status: In(['available','reserved'])` 若删掉，仅靠接口层 `canRemove` 的前置状态判断仍然能挡住已售出/已下架商品，现有 AC 不会变红；该条件属于防御性冗余，将在第 5 轮 AC-5.2 的“已预约→下架→确认被拒”路径中继续保留并观察，记入残余风险。

## 6. 回归单元测试标记

<!-- ev unit publish-rules.test.ts red 2026-12-28T08:59+08:00 -->
<!-- ev unit publish-rules.test.ts green 2026-12-28T09:00+08:00 -->
<!-- ev unit query-rules.test.ts red 2026-12-28T09:02+08:00 -->
<!-- ev unit query-rules.test.ts green 2026-12-28T09:03+08:00 -->
<!-- ev unit reserve-rules.test.ts red 2026-12-28T09:05+08:00 -->
<!-- ev unit reserve-rules.test.ts green 2026-12-28T09:07+08:00 -->
