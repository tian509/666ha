# 迭代 3 · 证据（预约锁定与并发）

> 测试命令：`pnpm vitest run tests/listing-reserve.test.ts tests/unit/reserve-rules.test.ts`
> 红：预约接口返回 501，规则函数抛 NOT_IMPLEMENTED；绿：实现条件更新后全过；变异：手动删掉条件更新的 `status: 'available'` 条件，AC-3.3 变为两条 200，随后还原。

## 1. 红证据（2026-12-28T09:05+08:00）

实现前运行：`Test Files 2 failed | 4 passed (6), Tests 6 failed | 15 passed (21)`。

```text
 FAIL  tests/listing-reserve.test.ts > AC-3.1 买家预约在售闲置后变为已预约并退出公开列表 @ac AC-3.1
AssertionError: expected 501 to be 200

 FAIL  tests/listing-reserve.test.ts > AC-3.2 卖家预约自己的闲置被拒且状态不变 @ac AC-3.2
AssertionError: expected 501 to be 403

 FAIL  tests/listing-reserve.test.ts > AC-3.3 两人同时预约同一条闲置只成功一人 @ac AC-3.3
AssertionError: expected [ 501, 501 ] to deeply equal [ 200, 409 ]

 FAIL  tests/unit/reserve-rules.test.ts > 其他学生可以预约在售商品
Error: NOT_IMPLEMENTED: canReserve

 FAIL  tests/unit/reserve-rules.test.ts > 卖家不能预约自己的商品（优先于状态判断）
Error: NOT_IMPLEMENTED: canReserve

 FAIL  tests/unit/reserve-rules.test.ts > 已预约、已售出、已下架的商品都不能再预约
Error: NOT_IMPLEMENTED: canReserve
```
<!-- ev AC-3.1 red 2026-12-28T09:05+08:00 -->
<!-- ev AC-3.2 red 2026-12-28T09:05+08:00 -->
<!-- ev AC-3.3 red 2026-12-28T09:05+08:00 -->
<!-- ev unit reserve-rules.test.ts red 2026-12-28T09:05+08:00 -->

## 2. 绿证据（2026-12-28T09:07+08:00）

实现后 `pnpm verify`：`Test Files 6 passed (6), Tests 21 passed (21)`。

```text
 ✓ tests/unit/reserve-rules.test.ts (3 tests)
 ✓ tests/unit/publish-rules.test.ts (4 tests)
 ✓ tests/unit/query-rules.test.ts (5 tests)
 ✓ tests/listing-create.test.ts (3 tests)
 ✓ tests/listing-reserve.test.ts (3 tests)
 ✓ tests/listing-browse.test.ts (3 tests)
 Test Files  6 passed (6)
      Tests  21 passed (21)
```
<!-- ev AC-3.1 green 2026-12-28T09:07+08:00 -->
<!-- ev AC-3.2 green 2026-12-28T09:07+08:00 -->
<!-- ev AC-3.3 green 2026-12-28T09:07+08:00 -->
<!-- ev unit reserve-rules.test.ts green 2026-12-28T09:07+08:00 -->

## 3. 实现要点与修复记录

- 预约不是“先查再 save”，而是 `repo.update({ id, status: 'available' }, { status:'reserved', buyerId, reservedAt })`，用 `affected === 0` 判定冲突；同一 SQL 原子完成“只在在售时锁定”。
- 单进程 better-sqlite3 下 `Promise.all` 两个 `app.inject` 原本会顺序执行，第一版“去掉 status 条件”的变异居然不被 AC-3.3 抓到。修复：在条件更新前 `await setImmediate` 让出一次事件循环，模拟真实异步 DB I/O 的交错窗口；再次变异后 AC-3.3 变为 `[200, 200]` 被测试抓到。
- 修正过程中还发现一次真实的误改：`findOneByOrFail` 的查询条件被错误替换成 `{ id, status:'available' }`，导致已预约后回查失败返回 500；已恢复为仅按 `id` 回查。

## 4. 变异证据（手动单点变异，已还原）

- 变异点：`src/use-cases/reserve-listing.ts:25` 的 `{ id: listingId, status: 'available' }` → `{ id: listingId }`。
- 预期：两条并发请求都更新成功；实际：AC-3.3 报 `expected [ 200, 200 ] to deeply equal [ 200, 409 ]`，其余 2 条通过，测试退出码 1。
- 还原：`cp .reserve.bak` 覆盖回原文件，`grep` 确认 `status: 'available'` 条件仍在第 25 行；重跑 `pnpm verify` 全绿。

```text
[33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m

[1m[30m[46m RUN [49m[39m[22m [36mv4.1.12 [39m[90mD:/算法设计与分析实验报告总/2026-12-28-08-45-16[39m

 [31m❯[39m tests/listing-reserve.test.ts [2m([22m[2m3 tests[22m[2m | [22m[31m1 failed[39m[2m)[22m[33m 360[2mms[22m[39m
     [33m[2m✓[22m[39m AC-3.1 买家预约在售闲置后变为已预约并退出公开列表 @ac AC-3.1 [33m 329[2mms[22m[39m
     [32m✓[39m AC-3.2 卖家预约自己的闲置被拒且状态不变 @ac AC-3.2[32m 13[2mms[22m[39m
[31m     [31m×[31m AC-3.3 两人同时预约同一条闲置只成功一人 @ac AC-3.3[39m[32m 17[2mms[22m[39m

[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 1 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m tests/listing-reserve.test.ts[2m > [22mUS-3 预约锁定[2m > [22mAC-3.3 两人同时预约同一条闲置只成功一人 @ac AC-3.3
[31m[1mAssertionError[22m: expected [ 200, 200 ] to deeply equal [ 200, 409 ][39m

[32m- Expected[39m
[31m+ Received[39m
```
<!-- ev AC-3.3 mutation 2026-12-28T09:07+08:00 -->

## 5. 回归单元测试标记

<!-- ev unit publish-rules.test.ts red 2026-12-28T08:59+08:00 -->
<!-- ev unit publish-rules.test.ts green 2026-12-28T09:00+08:00 -->
<!-- ev unit query-rules.test.ts red 2026-12-28T09:02+08:00 -->
<!-- ev unit query-rules.test.ts green 2026-12-28T09:03+08:00 -->
