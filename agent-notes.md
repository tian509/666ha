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

### 第 3 轮

1. **我让 agent 做了什么**：按 AC-3.1–AC-3.3 写预约验收与 `canReserve` 单元测试，要求用 `UPDATE ... WHERE id=? AND status='available'` 的 `affected` 判冲突。
2. **它错在哪**：第一版用“先 findOne 再 update 仅按 id”的思路，且 `Promise.all` 并发测试在单进程下顺序执行，删掉 status 条件后 AC-3.3 仍是绿的（变异存活）。
3. **我怎么发现的**：手动把条件更新里的 `status:'available'` 删掉重跑 `tests/listing-reserve.test.ts`，看到 3 条仍通过；随后在更新前加 `setImmediate` 让出事件循环，复跑变异得到 `[200, 200]` 红，记录在 `docs/iter-03/evidence.md` §4。

### 第 4 轮

1. **我让 agent 做了什么**：按 AC-4.1–AC-4.3 先写 `tests/listing-confirm-remove.test.ts` 与 `tests/unit/confirm-remove-rules.test.ts`（红），再实现 `canConfirm`/`canRemove`、`confirm-listing.ts`、`remove-listing.ts` 并挂载 `/confirm`、`/remove` 路由。
2. **它错在哪**：它第一版 `confirmListing` 只查 `status:'reserved'` 不校验 `buyerId`，对周宁的确认会一路走到条件更新返回 409 `INVALID_STATE`，而不是 AC-4.2 要求的 403 `NOT_BUYER`；`canConfirm` 判断顺序也把状态和买家对调过，导致非买家在已预约商品上拿到的错误码不稳定。
3. **我怎么发现的**：跑 `pnpm vitest run tests/listing-confirm-remove.test.ts` 时 AC-4.2 报 `expected 409 to be 403`，对照闸门 A1 的“仅预约买家可确认”把 `canConfirm` 改为先状态后买家、条件更新补上 `buyerId: actor.id`，并在 `docs/iter-04/evidence.md` §3 记下“两道闸分工”。

### 第 5 轮

1. **我让 agent 做了什么**：按 AC-5.1–AC-5.3 先写 `tests/listing-cancel-lifecycle.test.ts`（含文件库重启流程与临时目录清理），再实现 `canCancel`、`cancel-listing.ts` 与 `POST /api/listings/:id/cancel`，并补 `tests/unit/cancel-rules.test.ts`。
2. **它错在哪**：AC-5.2 与 AC-5.3 写出来就是绿的（前轮已实现的能力），AI 没有先提醒“这两条没有自然红”就想直接标红绿；另外它在变异验证里对闸门 A3 的预测（移除确认状态判断 AC-5.2 应红）照单全收，实际因条件更新兜底接口仍绿。
3. **我怎么发现的**：跑新测试文件只见 AC-5.1 报 404 红、其余两条绿，于是对照 `docs/iter-05/gate.md` 自查，改用 `red waived` 如实登记并做 4 组变异；记录 1 条 W3 提示与 A3 偏差，写入 `docs/iter-05/evidence.md` §1、§4、§5。


## 陈野

### 第 1 轮

1. **我让 agent 做了什么**：复核 AC-1.3 的边界与反向验证，要求同时测“第 5 条允许”和“第 6 条被拒”，不要只测超限。
2. **它错在哪**：第一版思路只断言第 6 条返回 409，容易把配额写成 `>= 5` 或 `> 6` 都碰巧过测试；也差点漏掉 `reserved` 是否计入配额的单元断言（`tests/unit/publish-rules.test.ts:15`）。
3. **我怎么发现的**：对照 `docs/需求文档.md` §4.3 与 §10，发现“活跃发布 = 在售 + 已预约”，于是补了单元断言并在 `docs/iter-01/peer-review.md` 对抗条目中记录第 3 轮需补的集成验证。

### 第 2 轮

1. **我让 agent 做了什么**：复核 `q`、`category`、`page`、`pageSize` 的边界校验，要求非法页码 0、页大小 51、未知分类与状态都被拒。
2. **它错在哪**：它用 `z.any()` 占位 `listQuerySchema`，导致 `page=0`、`pageSize=51` 都被悄悄接受（`src/domain/schemas.ts` 第 2 轮初版）。
3. **我怎么发现的**：跑 `tests/unit/query-rules.test.ts` 时“非法页码、页大小、分类与状态都被拒绝”用例失败，对照闸门 A1 的 `pageSize 1..50` 改为显式整数上下界与枚举。

### 第 3 轮

1. **我让 agent 做了什么**：复核 `canReserve` 的拒绝顺序与卖家自约场景，要求异常码固定为 `CANNOT_RESERVE_OWN` 且数据不变。
2. **它错在哪**：它把 `findOne` 和 `findOneByOrFail` 的查询条件一度都写成 `{ id, status:'available' }`，导致预约成功后回查不到记录返回 500（`src/use-cases/reserve-listing.ts:37` 修复前）。
3. **我怎么发现的**：跑 AC-3.1 看到 200 变 500，临时打印错误得到 `EntityNotFoundError ... criteria { id: 1, status: 'available' }`，对照文件第 14/25/37 行后恢复为仅按 `id` 回查。

### 第 4 轮

1. **我让 agent 做了什么**：复核 AC-4.3 管理员下架与学生越权下架的断言，要求补“管理员 `status=all` 能看到 `removed`”“林晓自行下架后第二条仍为 available”，并用变异验证 `canRemove` 的 `role==='admin'` 判断。
2. **它错在哪**：`removeListing` 的条件更新写了 `status: In(['available','reserved'])`，但接口层 `canRemove` 已经先做状态判断，把条件删掉现有三条 AC 仍然全绿（变异存活）；另外它一度把学生自行下架只断言状态码，没有断言错误码与第二条状态。
3. **我怎么发现的**：手动取反 `canRemove` 的 `actor.role !== 'admin'` 后跑测试看到 AC-4.3 报 `expected 403 to be 200`；删除条件更新状态过滤时测试仍绿，于是把该点如实记入 `docs/iter-04/evidence.md` §5 与 `peer-review.md` 对抗条目，转第 5 轮补 sold 状态守卫。

### 第 5 轮

1. **我让 agent 做了什么**：复核 AC-5.1 取消后的三个空值断言（buyerId、buyerName、reservedAt）与重新预约，复核 AC-5.2 下架后保留 buyerId=2 且 soldAt=null；用变异 3 检验“漏清 buyerId”与变异 4 检验状态判断。
2. **它错在哪**：`cancelListing` 条件更新里同时写 `status:'available', buyerId:null, reservedAt:null`，删掉 `buyerId:null` 后 AC-5.1 变红是对的；但移除 `canConfirm` 的状态判断时它一开始以为 AC-5.2 会红，实际接口因 `WHERE status='reserved'` 未命中仍返回 409，只有单测红。
3. **我怎么发现的**：看到变异 4 下 `Tests 1 failed | 37 passed` 且失败的是 `confirm-remove-rules.test.ts`，核对 `src/use-cases/confirm-listing.ts:22` 的 `updated.affected === 0` 分支后确认是两道闸冗余，按事实记录，不修改已签字的闸门，并写入 `docs/iter-05/peer-review.md` 对抗条目。

