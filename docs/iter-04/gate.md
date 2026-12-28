# 迭代 4 · 判据闸门

## A · AI 起草

### A0 本轮取自哪些用户故事

- **US-4（成交确认与违规下架）** → 本轮取 AC-4.1（买家确认收货）、AC-4.2（非买家确认，异常）、AC-4.3（管理员下架在售 + 学生自行下架被拒，分支）

### A1 判据（一个场景一段）

#### AC-4.1　买家确认收货完成交易
- **类型**：正常
- **Given**：学生陈野（ID=2）已登录；林晓（ID=1）有一条 `status=available` 的闲置；陈野已通过 `POST /api/listings/{id}/reserve` 预约为买家
- **When**：以 `x-user-id: 2` 请求 `POST /api/listings/{id}/confirm`
- **Then**：返回 200；响应 `status=sold`、`buyerId=2`、`buyerName=陈野`、`sellerId=1`、`soldAt` 非空且可解析为日期；随后匿名 `GET /api/listings` 的 `total=0` 且不含该闲置；带 `x-user-id: 2` 的 `GET /api/listings?status=all&pageSize=50` 含该闲置且 `status=sold`、`buyerId=2`、`soldAt` 与响应一致
- **级别**：L2
- **测试**：`tests/listing-confirm-remove.test.ts:69`

#### AC-4.2　非买家确认收货被拒
- **类型**：异常
- **Given**：学生陈野（ID=2）已预约林晓的一条闲置（`status=reserved`、`buyerId=2`）；学生周宁（ID=3）已登录
- **When**：以 `x-user-id: 3` 请求 `POST /api/listings/{id}/confirm`
- **Then**：返回 403；`error=NOT_BUYER` 且 `message` 含“仅预约买家可确认”；随后 `GET /api/listings?status=all&pageSize=50`（`x-user-id: 3`）中该闲置仍为 `status=reserved`、`buyerId=2`、`soldAt=null`；匿名 `GET /api/listings` 的 `total=0`
- **级别**：L2
- **测试**：`tests/listing-confirm-remove.test.ts:90`

#### AC-4.3　管理员下架在售闲置并阻断预约
- **类型**：分支
- **Given**：管理员（ID=4）已登录；林晓（ID=1）有两条 `status=available` 的闲置（“闲置书架”“闲置电热水壶”）；学生陈野（ID=2）已登录
- **When**：以 `x-user-id: 4` 请求 `POST /api/listings/{id}/remove` 下架第一条；随后陈野以 `x-user-id: 2` 尝试 `POST /api/listings/{第一条}/reserve`；再以 `x-user-id: 1` 请求 `POST /api/listings/{第二条}/remove`
- **Then**：下架返回 200 且 `status=removed`、`removedAt` 非空；匿名 `GET /api/listings` 的 `total=1` 且只剩第二条；管理员 `GET /api/listings?status=all&pageSize=50` 中第一条为 `removed`；陈野预约返回 409 且 `error=LISTING_NOT_AVAILABLE`，第一条仍为 `status=removed`、`buyerId=null`；林晓自行下架返回 403 且 `error=ADMIN_ONLY`、`message` 含“仅管理员可下架”，第二条仍为 `status=available`
- **级别**：L3
- **测试**：`tests/listing-confirm-remove.test.ts:112`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| 取消预约并把商品放回在售（AC-5.1） | 预约后反悔只能等下架或成交，第 5 轮补取消接口 |
| 管理员下架已预约商品后阻断确认（AC-5.2） | 本轮确认只拦截非买家，尚未覆盖“已下架商品被确认”的回归，第 5 轮补 |
| 发布→成交跨重启持久化（AC-5.3） | 本轮测试仍用内存库，文件库重启场景留第 5 轮 |
| 重新上架/编辑已下架商品 | PRD 角色矩阵明确“无上架恢复”，不排期 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 正常确认、非买家越权、管理员下架与学生越权已覆盖本轮风险 | — | — |

### A3 反向验证（变异）

- 把 `src/domain/rules.ts` 的 `canConfirm` 中 `listing.buyerId !== actorId` 的 `!==` 改成 `===`，AC-4.2 应变异红（周宁能确认他人预约）。
- 把 `canConfirm` 中 `if (listing.status !== 'reserved')` 的 `!==` 改成 `===`，AC-4.1 应变异红（已预约商品被误判为不可确认）。
- 把 `canRemove` 中 `if (actor.role !== 'admin')` 的 `!==` 改成 `===`，AC-4.3 应变异红（学生自行下架不再被 403 拦截）。
- 把 `src/use-cases/remove-listing.ts` 条件更新中的 `status: In(['available', 'reserved'])` 去掉（只按 id 更新），暂由单测/抽验关注；若有已售出记录被下架改写，应被抽验或后续 AC-5.2 抓到，记入残余风险。

---

## B · 学生审核

### B1 逐条批注

#### B-AC-4.1　买家确认收货完成交易

- **判断**：改
- **我改了什么**：Then 补上“匿名在售列表 `total=0` 且不含它”与“`status=all` 中 `soldAt` 与响应一致”，并把 Given 写明陈野是“通过预约接口成为买家”。
- **为什么**：只断言 200 和状态字段，可能实现成只改返回值不落库；成交时间必须是可解析的时间且与查询一致。

#### B-AC-4.2　非买家确认收货被拒

- **判断**：改
- **我改了什么**：把“闲置仍为已预约、买家仍为陈野”固化为 `status=reserved`、`buyerId=2`、`soldAt=null` 三个字段，并补匿名列表仍为 0。
- **为什么**：越权判据必须同时证明“拒绝 + 无副作用”，否则实现可能先写 sold 再返回 403。

#### B-AC-4.3　管理员下架在售闲置并阻断预约

- **判断**：改
- **我改了什么**：补上“管理员 `status=all` 能看到 `removed` 记录”“陈野预约后第一条仍为 `removed`、`buyerId=null`”“学生自行下架返回 `ADMIN_ONLY` 且提示文案含‘仅管理员可下架’、第二条仍为 `available`”。
- **为什么**：下架要有痕迹可查，并且被下架后不能又被预约改写；学生越权下架必须拒绝且不改状态，不能只看状态码。

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：确认收货做成“先 `findOne` 判断 `status=reserved` 和 `buyerId` 再 `save`”，或者漏掉买家身份校验只判断“有买家”；也可能把下架做成任何登录用户都能调。本轮要求确认路由必须校验 `actor.id === buyerId`，下架路由必须校验 `actor.role === 'admin'`，并在领域层给出可复用的纯规则。
- **我特意加严的一条是**：AC-4.2 增加 `soldAt=null` 的断言，防止实现先写入成交时间再依据买家不同返回 403；AC-4.3 增加管理员 `status=all` 可查 `removed` 的断言，防止“下架即删库”式实现。
- **反盖章说明**：三条 A1 均记录改动，非全无改动；审批前核对：管理员预置 ID=4（`平台管理员`），学生 1 林晓、2 陈野、3 周宁，与种子一致。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| 无新增实体/字段（复用 Listing.status / buyerId / soldAt / removedAt；第 1 轮已建） | AC-4.1 需 `soldAt`；AC-4.3 需 `removedAt` 与 `removed` 状态；AC-4.2 复用 `buyerId` 判定越权 | 确认用条件更新 `WHERE id=? AND status='reserved' AND buyerId=?` 的 `affected` 判冲突；下架用 `WHERE id=? AND status IN ('available','reserved')`；无删除物理记录 | 确认仅 `confirmListing` 用例在 `reserved` 状态写 `sold`/`soldAt`；下架仅 `removeListing` 用例以管理员身份写 `removed`/`removedAt`；其他角色不可直接写 |

### B3 批准

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

<!-- gate-approval v1 h:f44f87220211dd24 t:2026-12-28 09:10 by:陈野 -->
