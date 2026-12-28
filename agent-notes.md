# agent-notes（按人、按轮追加）

> 说明：每轮三行，均带文件或轨迹证据；与 `docs/trace/iter-N.jsonl` 交叉核对。

## 简阳

### 第 1 轮

1. **我让 agent 做了什么**：按闸门 AC-1.1–AC-1.3 先写 `tests/listing-create.test.ts` 与 `tests/unit/publish-rules.test.ts`，看到红后再实现发布、校验与配额。
2. **它错在哪**：它只把 Zod 的 `price` 值转成了分，却没有把字段名改成 `priceCents`，导致真实插入时 `priceCents` 为 `NULL`，AC-1.1 返回 500（`src/domain/schemas.ts:18`）。
3. **我怎么发现的**：跑 `pnpm vitest run tests/listing-create.test.ts` 看到 201 变成 500，临时打印错误得到 `NOT NULL constraint failed: listings.priceCents`，对照 `docs/iter-01/evidence.md` §3 后修复。

### 第 2 轮

1. **我让 agent 做了什么**：按 AC-2.1–AC-2.3 实现关键词/分类/状态/分页查询，并先写 `tests/listing-browse.test.ts`、`tests/unit/query-rules.test.ts` 看红。
2. **它错在哪**：它第一版把“倒序”只写成 `createdAt DESC`，没有考虑 SQLite `datetime('now')` 秒级精度，12 条同秒创建的测试数据顺序不稳定，第 2 页可能重复。
3. **我怎么发现的**：跑分页用例时第 2 页 id 与第 1 页集合比较偶发不稳，查看 `src/use-cases/search-listings.ts:57` 后追加 `id DESC`，并在 `retro.md` 记录该卡点。


## 陈野

### 第 1 轮

1. **我让 agent 做了什么**：复核 AC-1.3 的边界与反向验证，要求同时测“第 5 条允许”和“第 6 条被拒”，不要只测超限。
2. **它错在哪**：第一版思路只断言第 6 条返回 409，容易把配额写成 `>= 5` 或 `> 6` 都碰巧过测试；也差点漏掉 `reserved` 是否计入配额的单元断言（`tests/unit/publish-rules.test.ts:15`）。
3. **我怎么发现的**：对照 `docs/需求文档.md` §4.3 与 §10，发现“活跃发布 = 在售 + 已预约”，于是补了单元断言并在 `docs/iter-01/peer-review.md` 对抗条目中记录第 3 轮需补的集成验证。

### 第 2 轮

1. **我让 agent 做了什么**：复核 `q`、`category`、`page`、`pageSize` 的边界校验，要求非法页码 0、页大小 51、未知分类与状态都被拒。
2. **它错在哪**：它用 `z.any()` 占位 `listQuerySchema`，导致 `page=0`、`pageSize=51` 都被悄悄接受（`src/domain/schemas.ts` 第 2 轮初版）。
3. **我怎么发现的**：跑 `tests/unit/query-rules.test.ts` 时“非法页码、页大小、分类与状态都被拒绝”用例失败，对照闸门 A1 的 `pageSize 1..50` 改为显式整数上下界与枚举。
