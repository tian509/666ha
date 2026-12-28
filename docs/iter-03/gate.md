# 迭代 3 · 判据闸门

## A · AI 起草

### A0 本轮取自哪些用户故事

- **US-3（预约锁定）** → 本轮取 AC-3.1（正常预约）、AC-3.2（卖家预约自己，异常）、AC-3.3（两人并发预约，边界/并发）

### A1 判据（一个场景一段）

#### AC-3.1　买家预约在售闲置
- **类型**：正常
- **Given**：预置学生陈野（ID=2）已登录；林晓（ID=1）有一条 `status=available` 的闲置
- **When**：以 `x-user-id: 2` 请求 `POST /api/listings/{id}/reserve`
- **Then**：返回 200；响应 `status=reserved`、`buyerId=2`、`buyerName=陈野`、`reservedAt` 非空；随后匿名 `GET /api/listings` 的 `total=0`，带 `x-user-id: 2` 的 `GET /api/listings?status=all&pageSize=50` 包含该闲置且状态为 `reserved`
- **级别**：L2
- **测试**：`tests/listing-reserve.test.ts:53`

#### AC-3.2　卖家不能预约自己的闲置
- **类型**：异常
- **Given**：学生林晓（ID=1）已登录；林晓自己有一条 `status=available` 的闲置
- **When**：以 `x-user-id: 1` 请求 `POST /api/listings/{id}/reserve`
- **Then**：返回 403；`error=CANNOT_RESERVE_OWN` 且 `message` 含“不能预约自己的闲置”；随后 `GET /api/listings?status=all&pageSize=50`（`x-user-id: 1`）中该闲置仍为 `available`、`buyerId=null`，匿名在售列表仍包含它
- **级别**：L2
- **测试**：`tests/listing-reserve.test.ts:77`

#### AC-3.3　两人并发预约只成功一人
- **类型**：边界
- **Given**：学生陈野（ID=2）与周宁（ID=3）均已登录；林晓有一条 `status=available` 的闲置
- **When**：以 `Promise.all` 同时发起两个 `POST /api/listings/{id}/reserve`（一个 `x-user-id: 2`、一个 `x-user-id: 3`）
- **Then**：两个响应恰为一个 200、一个 409；409 的 `error=LISTING_NOT_AVAILABLE`；成功者与 `GET /api/listings?status=all&pageSize=50`（`x-user-id: 2`）中该闲置的 `buyerId` 相同，状态为 `reserved`，库中仍只有 1 条闲置记录
- **级别**：L3
- **测试**：`tests/listing-reserve.test.ts:93`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| 确认收货（AC-4.1/4.2） | 预约后商品一直停在“已预约”，买家不能确认成交，第 4 轮解决 |
| 管理员下架（AC-4.3/5.2） | 已预约商品若违规暂无下架入口，管理员治理留到第 4、5 轮 |
| 取消预约（AC-5.1） | 预约后不能反悔释放，只能等第 5 轮取消接口；本轮先保证“只能一人锁定” |
| 卖家改价/编辑 | 无编辑接口，避免与预约状态交叉 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 并发、自身越权、正常预约三条已覆盖本轮风险 | — | — |

### A3 反向验证（变异）

- 把 `src/use-cases/reserve-listing.ts` 中条件更新 `{ id: listingId, status: 'available' }` 的 `status: 'available'` 删掉（只按 id 更新），再并发预约，AC-3.3 应变异红（两条都返回 200，后写者覆盖买家）。
- 把 `src/domain/rules.ts` 的 `canReserve` 里 `listing.status !== 'available'` 的 `!==` 改成 `===`，AC-3.1 应变异红（在售商品被误判为不可预约）。
- 把 `canReserve` 的 `if (listing.sellerId === actorId)` 的 `===` 改成 `!==`，AC-3.2 应变异红（卖家预约自己不再被 403 拦截）。

---

## B · 学生审核

### B1 逐条批注

#### B-AC-3.1　买家预约在售闲置

- **判断**：改
- **我改了什么**：Then 里补上“匿名 `GET /api/listings` 的 `total=0`”和“`status=all` 能看到已预约记录”两个可观察结果；并要求 `reservedAt` 非空。
- **为什么**：只看 `POST` 返回 200 不够，必须证明状态真的落库且退出公开在售列表，否则前端刷新后还能再预约。

#### B-AC-3.2　卖家不能预约自己的闲置

- **判断**：改
- **我改了什么**：把状态不变写成“`GET /api/listings?status=all&pageSize=50` 仍为 `available`、`buyerId=null`，匿名在售列表仍包含它”。
- **为什么**：AI 原稿只写“返回 403”，没有约束数据不变；越权判据必须同时断言拒绝与无副作用。

#### B-AC-3.3　两人并发预约只成功一人

- **判断**：改
- **我改了什么**：把“两人同时预约”细化为 `Promise.all` 同一轮发出两个请求，并明确“成功者与库中 `buyerId` 相同、库中仍只有 1 条记录”。
- **为什么**：并发判据不能只断言状态码集合，要证明不会双写买家、不会多出记录；同时把 `reservedAt` 非空作为落库证据。

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：把并发预约写成“先 `findOne` 看到 available 再 `save`”，看起来加了判断，但两个请求会同时通过检查；或者直接对 `status` 不建条件更新。本轮要求条件更新 `WHERE id=? AND status='available'`，用 `affected` 判冲突。
- **我特意加严的一条是**：AC-3.2 原来只要求 403，我加上了匿名在售列表仍包含它和 `buyerId=null`，防止实现“先把状态写坏再返回 403”。
- **反盖章说明**：三条 A1 均有改动记录，非全无改动；审批前再次核对 Given 中的学生 ID 与预置身份（1 林晓、2 陈野、3 周宁）一致。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| 无新增实体/字段（复用 Listing.status / buyerId / reservedAt；第 1 轮已建） | AC-3.1 需要状态、买家、预约时间；AC-3.2 需要 sellerId 判定自约；AC-3.3 需要条件更新 | 并发用 `UPDATE ... WHERE id=? AND status='available'` 的 `affected` 判定，不靠唯一索引；无删除接口 | 仅 `reserveListing` 用例在在售状态下写 `buyerId/reservedAt/status`；其他角色不可直接写 |

### B3 批准

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

<!-- gate-approval v1 h:f424e280fdb5f2c5 t:2026-12-28 09:06 by:简阳 -->
