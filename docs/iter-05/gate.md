# 迭代 5 · 判据闸门

## A · AI 起草

### A0 本轮取自哪些用户故事

- **US-5（取消预约与异常收口）** → 本轮取 AC-5.1（取消预约后重新可售，分支）、AC-5.2（管理员下架已预约后确认被拒，异常）、AC-5.3（发布→成交全流程文件库跨重启保持，正常/集成）
- 附带收口：第 4 轮残余变异（`removeListing` 条件更新状态守卫）以一条不标 `@ac` 的回归用例（管理员下架已售出商品被拒）观察，不新增 AC 编号。

### A1 判据（一个场景一段）

#### AC-5.1　预约取消后重新可售
- **类型**：分支
- **Given**：学生陈野（ID=2）已预约林晓（ID=1）的一条闲置（`status=reserved`、`buyerId=2`）；学生周宁（ID=3）已登录
- **When**：以 `x-user-id: 2` 请求 `POST /api/listings/{id}/cancel`；随后以 `x-user-id: 3` 请求 `POST /api/listings/{id}/reserve`
- **Then**：取消返回 200；响应 `status=available`、`buyerId=null`、`buyerName=null`、`reservedAt=null`；`GET /api/listings?status=all&pageSize=50`（`x-user-id: 1`）该闲置为 `available`、`buyerId=null`、`reservedAt=null`；匿名 `GET /api/listings` 的 `total=1` 且含该闲置；周宁预约返回 200，`status=reserved`、`buyerId=3`、`buyerName=周宁`、`reservedAt` 非空
- **级别**：L2
- **测试**：`tests/listing-cancel-lifecycle.test.ts:80`

#### AC-5.2　管理员下架已预约闲置后原买家确认被拒
- **类型**：异常
- **Given**：学生陈野（ID=2）已预约林晓的一条闲置；管理员（ID=4）已登录
- **When**：以 `x-user-id: 4` 请求 `POST /api/listings/{id}/remove`；随后陈野以 `x-user-id: 2` 请求 `POST /api/listings/{id}/confirm`
- **Then**：下架返回 200，`status=removed`、`buyerId=2`、`removedAt` 非空；陈野确认返回 409 且 `error=INVALID_STATE`；管理员 `GET /api/listings?status=all&pageSize=50` 中该闲置仍为 `status=removed`、`buyerId=2`、`soldAt=null`；匿名 `GET /api/listings` 的 `total=0`
- **级别**：L3
- **测试**：`tests/listing-cancel-lifecycle.test.ts:105`

#### AC-5.3　发布到成交全流程跨重启保持
- **类型**：正常
- **Given**：以临时目录中的文件数据库（`lifecycle.sqlite`）启动应用实例；学生林晓（ID=1）、陈野（ID=2）已登录
- **When**：林晓发布一条标题为“毕业季折叠台灯”的闲置；匿名按 `q=折叠台灯` 检索；陈野预约并确认收货；关闭应用后以同一数据库文件重新启动应用，再查询该闲置
- **Then**：搜索返回恰含该闲置；预约返回 200、确认返回 200 且 `status=sold`、`buyerId=2`、`soldAt` 非空；重启后带 `x-user-id: 2` 的 `GET /api/listings?status=all&pageSize=50` 仍能查到该闲置且 `status=sold`、`buyerId=2`、`soldAt` 与重启前一致；匿名 `GET /api/listings?q=折叠台灯` 的 `total=0` 且不含该闲置
- **级别**：L3
- **测试**：`tests/listing-cancel-lifecycle.test.ts:128`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| 重新上架/恢复已下架商品 | PRD 角色矩阵与 §3 明确“本版无上架恢复”，管理员下架后只能线下处理 |
| 拒绝取消已售出/已下架商品的额外错误码区分 | 统一由状态规则返回 `INVALID_STATE`，不再细分子码 |
| 真实跨组互验签字与教师现场抽验签字 | 由课程现场完成，文档留待签栏，不伪造签字 |
| 多进程/多实例并发预约验证 | 第 3 轮已登记为技术债，本轮用文件库重启验证持久化，不做多实例锁竞争 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 取消、下架阻断、重启持久化三条覆盖本轮收口风险；第 4 轮残余守卫以非 AC 回归用例覆盖，不扩编号 | — | — |

### A3 反向验证（变异）

- 把 `src/domain/rules.ts` 的 `canCancel` 中 `listing.status !== 'reserved'` 的 `!==` 改成 `===`，AC-5.1 应变异红（在售商品被当作可取消或已预约不可取消）。
- 把 `canCancel` 中 `actorId !== listing.sellerId && actorId !== listing.buyerId` 的 `&&` 改成 `||`，单元测试“无关学生不能取消”应红（越权取消边界）。
- 把 `src/use-cases/cancel-listing.ts` 条件更新里恢复 `buyerId: null` 删掉（或漏清 `reservedAt`），AC-5.1 的 `buyerId=null`/`reservedAt=null` 断言应变异红。
- 把 `src/use-cases/confirm-listing.ts` 中 `canConfirm` 的状态判断移除，AC-5.2 应变异红（已下架商品被确认成已售出）。

---

## B · 学生审核

### B1 逐条批注

#### B-AC-5.1　预约取消后重新可售

- **判断**：改
- **我改了什么**：把“取消成功”细化为取消响应与查询结果都 `buyerId=null`、`buyerName=null`、`reservedAt=null`；补匿名列表 `total=1` 与“周宁重新预约后 `buyerId=3`、`reservedAt` 非空”。
- **为什么**：取消最容易只改状态漏清买家/时间，若不清，后续预约条件只认状态仍会成功但记录里残留旧买家；必须同时证明数据清干净且重新可售。

#### B-AC-5.2　管理员下架已预约闲置后原买家确认被拒

- **判断**：改
- **我改了什么**：补上“下架后 `buyerId=2` 保留作为记录痕迹”“确认被拒为 409 `INVALID_STATE`（不是 403 `NOT_BUYER`，因为买家身份仍对，状态不允许）”“`soldAt=null` 且匿名列表 `total=0`”。
- **为什么**：下架已预约商品不能让原买家凭原身份把状态改成已售出；要区分“身份不对”和“状态不允许”两个错误语义，并证明没有写入成交时间。

#### B-AC-5.3　发布到成交全流程跨重启保持

- **判断**：改
- **我改了什么**：把流程固化成“发布→按关键词检索→预约→确认→关闭→用同一临时文件库重启→再查”，并要求 `soldAt` 与重启前一致、匿名列表 `total=0`，且用 `finally` 清理临时目录。
- **为什么**：内存库测试无法证明持久化；重启后只断言状态不够，必须断言买家与成交时间不丢、公开列表仍不可见，且不能残留脏数据文件。

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：取消预约写成“只把 status 改回 available 并清 buyerId”，漏清 `reservedAt`（或反过来只清买家不改状态）；另一种是“任何登录学生都能取消别人的预约”。本轮要求 `canCancel` 仅允许卖家或当前买家，且条件更新同时清空 `buyerId` 与 `reservedAt`。
- **我特意加严的一条是**：AC-5.2 断言 `buyerId=2` 仍保留且 `soldAt=null`，并在单元层区分“身份不对（NOT_PARTY）”“状态不对（INVALID_STATE）”；同时 AC-5.3 要求重启后 `soldAt` 字符串与重启前完全一致。
- **反盖章说明**：三条 A1 均记录改动，非全无改动；审批前核对学生 ID（1 林晓、2 陈野、3 周宁）与管理员 ID=4 与 `src/infra/seed.ts` 一致；文件库路径使用系统临时目录，不污染仓库。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| 无新增实体/字段（复用 Listing.status / buyerId / reservedAt / soldAt / removedAt，第 1 轮已建） | AC-5.1 需清空 buyerId/reservedAt；AC-5.2 需确认被下架状态拦截；AC-5.3 需文件库持久化 | 取消用条件更新 `WHERE id=? AND status='reserved'`，同时把 `buyerId`、`reservedAt` 置 NULL；确认用 `WHERE id=? AND status='reserved' AND buyerId=?`；无物理删除 | 取消仅 `cancelListing` 用例在 `reserved` 状态写回 `available`；确认/下架仍只由第 4 轮两个用例写入；实体无新增列，无需迁移 |

### B3 批准

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

<!-- gate-approval v1 h:30256b2f0d94c004 t:2026-12-28 09:14 by:简阳 -->
