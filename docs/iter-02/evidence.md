# 迭代 2 · 证据（检索、空集与分页）

> 测试命令：`pnpm vitest run tests/listing-browse.test.ts tests/unit/query-rules.test.ts`
> 红：实现前检索忽略查询串/分页，返回 12 条或错页；查询规则替换成 `z.any()`。绿：实现后全过；变异：`spot-check --mutate src/app.ts:75` 自动改坏并还原。

## 1. 红证据（2026-12-28T09:02+08:00）

实现前运行：`Test Files 2 failed | 2 passed (4), Tests 8 failed | 7 passed (15)`。

```text
 FAIL  tests/listing-browse.test.ts > AC-2.1 关键词与分类组合检索只返回匹配项 @ac AC-2.1
AssertionError: expected 12 to be 2

 FAIL  tests/listing-browse.test.ts > AC-2.2 无匹配时返回空列表且不报错 @ac AC-2.2
AssertionError: expected [Array(3)] to deeply equal []

 FAIL  tests/listing-browse.test.ts > AC-2.3 末页只返回剩余条目，越界页返回空列表 @ac AC-2.3
AssertionError: expected [Array(11)] to have a length of 10

 FAIL  tests/unit/query-rules.test.ts > 检索查询规则（纯函数） > 空查询使用默认值：在售、第 1 页、每页 10 条
AssertionError: expected undefined to be 'available'

 FAIL  tests/unit/query-rules.test.ts > 检索查询规则（纯函数） > 非法页码、页大小、分类与状态都被拒绝
AssertionError: expected true to be false

 FAIL  tests/unit/query-rules.test.ts > 检索查询规则（纯函数） > 状态可见性：管理员 all 含已下架，学生 all 不含已下架
Error: NOT_IMPLEMENTED: resolveVisibleStatuses

 FAIL  tests/unit/query-rules.test.ts > 检索查询规则（纯函数） > LIKE 通配符被转义，分页偏移按 (page-1)*pageSize 计算
Error: NOT_IMPLEMENTED: escapeLikePattern
```
<!-- ev AC-2.1 red 2026-12-28T09:02+08:00 -->
<!-- ev AC-2.2 red 2026-12-28T09:02+08:00 -->
<!-- ev AC-2.3 red 2026-12-28T09:02+08:00 -->
<!-- ev unit query-rules.test.ts red 2026-12-28T09:02+08:00 -->

## 2. 绿证据（2026-12-28T09:03+08:00）

实现后 `pnpm verify`：`Test Files 4 passed (4), Tests 15 passed (15)`。

```text
 ✓ tests/unit/publish-rules.test.ts (4 tests)
 ✓ tests/unit/query-rules.test.ts (5 tests)
 ✓ tests/listing-create.test.ts (3 tests)
 ✓ tests/listing-browse.test.ts (3 tests)
 Test Files  4 passed (4)
      Tests  15 passed (15)
```
<!-- ev AC-2.1 green 2026-12-28T09:03+08:00 -->
<!-- ev AC-2.2 green 2026-12-28T09:03+08:00 -->
<!-- ev AC-2.3 green 2026-12-28T09:03+08:00 -->
<!-- ev unit query-rules.test.ts green 2026-12-28T09:03+08:00 -->

## 3. 修复与边界说明

- `listQuerySchema` 初版用 `z.any()` 占位导致非法分页不被拒；实现时改为 `page` 整数 ≥1、`pageSize` 1–50、`category`/`status` 枚举，并处理空字符串为默认值。
- LIKE 查询先经 `escapeLikePattern` 转义 `%`、`_`、`\`，防止关键词 `%` 变成全表匹配。
- 排序在 `createdAt DESC` 后追加 `id DESC`，解决 SQLite `datetime('now')` 秒级精度造成的同秒并列，保证分页不重不漏。

## 4. 变异证据


### AC-2.1 · 变异 src/app.ts:75（=== → !==）

```text
[36m [2m❯[22m tests/listing-browse.test.ts:[2m60:28[22m[39m
    [90m 58|[39m       url: `/api/listings?q=${encodeURIComponent('高等数学')}&category=${e…
    [90m 59|[39m     })[33m;[39m
    [90m 60|[39m     [34mexpect[39m(res[33m.[39mstatusCode)[33m.[39m[34mtoBe[39m([34m200[39m)[33m;[39m
    [90m   |[39m                            [31m^[39m
    [90m 61|[39m     [35mconst[39m body [33m=[39m res[33m.[39m[34mjson[39m()[33m;[39m
    [90m 62|[39m     [34mexpect[39m(body[33m.[39mtotal)[33m.[39m[34mtoBe[39m([34m2[39m)[33m;[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯[22m[39m

[41m[1m FAIL [22m[49m tests/listing-browse.test.ts[2m > [22mUS-2 检索闲置[2m > [22mAC-2.2 无匹配时返回空列表且不报错 @ac AC-2.2
[31m[1mAssertionError[22m: expected 401 to be 200 // Object.is equality[39m

[32m- Expected[39m
[31m+ Received[39m

[32m- 200[39m
[31m+ 401[39m

[36m [2m❯[22m tests/listing-browse.test.ts:[2m85:28[22m[39m
    [90m 83|[39m       url[33m:[39m [32m`/api/listings?q=[39m[36m${[39m[34mencodeURIComponent[39m([32m'钢琴'[39m)[36m}[39m[32m&page=1`[39m[33m,[39m
    [90m 84|[39m     })[33m;[39m
    [90m 85|[39m     [34mexpect[39m(res[33m.[39mstatusCode)[33m.[39m[34mtoBe[39m([34m200[39m)[33m;[39m
    [90m   |[39m                            [31m^[39m
    [90m 86|[39m     [35mconst[39m body [33m=[39m res[33m.[39m[34mjson[39m()[33m;[39m
    [90m 87|[39m     [34mexpect[39m(body[33m.[39mitems)[33m.[39m[34mtoEqual[39m([])[33m;[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯[22m[39m

[41m[1m FAIL [22m[49m tests/listing-browse.test.ts[2m > [22mUS-2 检索闲置[2m > [22mAC-2.3 末页只返回剩余条目，越界页返回空列表 @ac AC-2.3
[31m[1mAssertionError[22m: Target cannot be null or undefined.[39m
[36m [2m❯[22m tests/listing-browse.test.ts:[2m113:22[22m[39m
    [90m111|[39m     [35mconst[39m b2 [33m=[39m page2[33m.[39m[34mjson[39m()[33m;[39m
    [90m112|[39m     [35mconst[39m b3 [33m=[39m page3[33m.[39m[34mjson[39m()[33m;[39m
    [90m113|[39m     [34mexpect[39m(b1[33m.[39mitems)[33m.[39m[34mtoHaveLength[39m([34m10[39m)[33m;[39m
    [90m   |[39m                      [31m^[39m
    [90m114|[39m     [34mexpect[39m(b1[33m.[39mtotal)[33m.[39m[34mtoBe[39m([34m11[39m)[33m;[39m
    [90m115|[39m     [34mexpect[39m(b1[33m.[39mtotalPages)[33m.[39m[34mtoBe[39m([34m2[39m)[33m;[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯[22m[39m
```
<!-- ev AC-2.1 mutation 2026-12-28T01:03 -->

## 5. 回归单元测试说明

`publish-rules.test.ts` 在第 1 轮先红后绿，本轮作为回归一起跑；标记沿用：
<!-- ev unit publish-rules.test.ts red 2026-12-28T08:59+08:00 -->
<!-- ev unit publish-rules.test.ts green 2026-12-28T09:00+08:00 -->
