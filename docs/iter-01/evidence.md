# 迭代 1 · 证据（发布闲置）

> 测试命令：`pnpm vitest run tests/listing-create.test.ts tests/unit/publish-rules.test.ts`
> 红：实现前测试失败（接口返回 501 / 规则函数未实现）；绿：实现后全过；变异：由 `spot-check.mjs --mutate` 自动改坏→跑测试→还原。

## 1. 红证据（2026-12-28T08:59+08:00）

实现前先写验收与单元测试，运行结果：`Test Files 2 failed (2), Tests 6 failed | 1 passed (7)`。

```text
 FAIL  tests/listing-create.test.ts > AC-1.1 学生可以发布一条合法闲置并落库 @ac AC-1.1
AssertionError: expected 501 to be 201

 FAIL  tests/listing-create.test.ts > AC-1.2 空白标题与负价格被拒且不落库 @ac AC-1.2
AssertionError: expected 501 to be 422

 FAIL  tests/listing-create.test.ts > AC-1.3 第 5 条允许、第 6 条被配额拒绝 @ac AC-1.3
AssertionError: expected 501 to be 201

 FAIL  tests/unit/publish-rules.test.ts > 金额按分换算，25.50 元为 2550 分
Error: NOT_IMPLEMENTED: yuanToCents

 FAIL  tests/unit/publish-rules.test.ts > 在售与已预约计入配额，已售出与已下架不计入
Error: NOT_IMPLEMENTED: countsTowardQuota
```
<!-- ev AC-1.1 red 2026-12-28T08:59+08:00 -->
<!-- ev AC-1.2 red 2026-12-28T08:59+08:00 -->
<!-- ev AC-1.3 red 2026-12-28T08:59+08:00 -->
<!-- ev unit publish-rules.test.ts red 2026-12-28T08:59+08:00 -->

## 2. 绿证据（2026-12-28T09:00+08:00）

实现后 `pnpm verify`：`Test Files 2 passed (2), Tests 7 passed (7)`。

```text
 ✓ tests/unit/publish-rules.test.ts (4 tests)
 ✓ tests/listing-create.test.ts (3 tests)
 Test Files  2 passed (2)
      Tests  7 passed (7)
```
<!-- ev AC-1.1 green 2026-12-28T09:00+08:00 -->
<!-- ev AC-1.2 green 2026-12-28T09:00+08:00 -->
<!-- ev AC-1.3 green 2026-12-28T09:00+08:00 -->
<!-- ev unit publish-rules.test.ts green 2026-12-28T09:00+08:00 -->

## 3. 失败修复记录

- 首次实现后 AC-1.1 返回 500：`SqliteError: NOT NULL constraint failed: listings.priceCents`。原因是 Zod 只把 `price` 字段的值换算成分，字段名仍是 `price`，入口却按 `priceCents` 读取。修复：在 `createListingSchema` 的对象级 `transform` 中把 `price` 重命名为 `priceCents`（`src/domain/schemas.ts:18`）。
- 复跑 `pnpm verify` 通过；重跑变异验证后还原。

## 4. 变异证据


### AC-1.3 · 变异 src/use-cases/create-listing.ts:27（>= → >）

```text
[1m[30m[46m RUN [49m[39m[22m [36mv4.1.12 [39m[90mD:/算法设计与分析实验报告总/2026-12-28-08-45-16[39m

 [31m❯[39m tests/listing-create.test.ts [2m([22m[2m3 tests[22m[2m | [22m[31m1 failed[39m[2m)[22m[33m 370[2mms[22m[39m
     [33m[2m✓[22m[39m AC-1.1 学生可以发布一条合法闲置并落库 @ac AC-1.1 [33m 335[2mms[22m[39m
     [32m✓[39m AC-1.2 空白标题与负价格被拒且不落库 @ac AC-1.2[32m 11[2mms[22m[39m
[31m     [31m×[31m AC-1.3 第 5 条允许、第 6 条被配额拒绝 @ac AC-1.3[39m[32m 21[2mms[22m[39m

[2m Test Files [22m [1m[31m1 failed[39m[22m[90m (1)[39m
[2m      Tests [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m2 passed[39m[22m[90m (3)[39m
[2m   Start at [22m 09:00:56
[2m   Duration [22m 2.35s[2m (transform 269ms, setup 0ms, import 1.38s, tests 370ms, environment 0ms)[22m


[33m(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.[39m

[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 1 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m tests/listing-create.test.ts[2m > [22mUS-1 发布闲置[2m > [22mAC-1.3 第 5 条允许、第 6 条被配额拒绝 @ac AC-1.3
[31m[1mAssertionError[22m: expected 201 to be 409 // Object.is equality[39m

[32m- Expected[39m
[31m+ Received[39m

[32m- 409[39m
[31m+ 201[39m

[36m [2m❯[22m tests/listing-create.test.ts:[2m74:30[22m[39m
    [90m 72|[39m
    [90m 73|[39m     const sixth = await postListing(1, { ...validPayload, title: '闲置教材…
    [90m 74|[39m     [34mexpect[39m(sixth[33m.[39mstatusCode)[33m.[39m[34mtoBe[39m([34m409[39m)[33m;[39m
    [90m   |[39m                              [31m^[39m
    [90m 75|[39m     [34mexpect[39m(sixth[33m.[39m[34mjson[39m()[33m.[39merror)[33m.[39m[34mtoBe[39m([32m'LISTING_QUOTA_EXCEEDED'[39m)[33m;[39m
    [90m 76|[39m     [34mexpect[39m(sixth[33m.[39m[34mjson[39m()[33m.[39mmessage)[33m.[39m[34mtoContain[39m([32m'5 条'[39m)[33m;[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯[22m[39m
```
<!-- ev AC-1.3 mutation 2026-12-28T01:00 -->
