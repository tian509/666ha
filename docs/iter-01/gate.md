# 迭代 1 · 判据闸门

## A · AI 起草

### A0 本轮取自哪些用户故事

- **US-1（发布闲置）** → 本轮取 AC-1.1（正常主路径）、AC-1.2（异常输入）、AC-1.3（配额边界）

### A1 判据（一个场景一段）

#### AC-1.1　发布一条闲置
- **类型**：正常
- **Given**：预置学生林晓（用户 ID=1，角色 student）已登录；林晓名下没有在售或已预约的闲置
- **When**：以 `x-user-id: 1` 提交 `POST /api/listings`，体为 `{"title":"高等数学第七版教材","description":"仅第一章有少量笔记，附赠习题册","price":25.5,"category":"教材书籍","condition":"九成新"}`
- **Then**：返回 201；响应体 `status=available`、`sellerId=1`、`priceCents=2550`、`buyerId=null`、`sellerName=林晓`；随后 `GET /api/listings` 的 `total=1` 且包含该标题
- **级别**：L2
- **测试**：`tests/listing-create.test.ts:25`

#### AC-1.2　非法价格与空标题被拒
- **类型**：异常
- **Given**：预置学生林晓（用户 ID=1）已登录
- **When**：以 `x-user-id: 1` 提交 `POST /api/listings`，标题为 `"   "`、价格为 `-1`，其余字段合法
- **Then**：返回 422；响应体 `error=VALIDATION_ERROR` 且 `issues` 非空；随后 `GET /api/listings` 的 `total=0`
- **级别**：L3
- **测试**：`tests/listing-create.test.ts:48`

#### AC-1.3　在售配额边界
- **类型**：边界
- **Given**：预置学生林晓（用户 ID=1）已登录；名下已有 4 条 `status=available` 的闲置
- **When**：林晓先提交第 5 条合法闲置，再提交第 6 条合法闲置
- **Then**：第 5 条返回 201、`GET /api/listings` 的 `total=5`；第 6 条返回 409、`error=LISTING_QUOTA_EXCEEDED` 且 `message` 含“5 条”，`total` 仍为 5
- **级别**：L3
- **测试**：`tests/listing-create.test.ts:62`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| US-2 检索与分页 | 学生暂时只能按默认列表看到刚发布的商品，不能按关键词/分类筛选，翻页留到第 2 轮 |
| US-3 预约锁定 | 买家看到商品后还不能预约，商品可能被多人重复询问，第 3 轮解决 |
| US-4/5 确认、下架、取消 | 交易止于“在售”，无成交终态与管理员治理，第 4、5 轮补齐 |
| AC-6.1/6.2 图片与私信 | 全课不排期，已写入 PRD §9 与计划 §3 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 本轮三条场景已覆盖主路径、异常与边界 | — | — |

### A3 反向验证（变异）

- 把 `src/domain/rules.ts` 配额判断 `active >= MAX_ACTIVE_LISTINGS` 中的 `>=` 改成 `>`，AC-1.3 应变异红（第 6 条被错误接受）；把 `priceToCents` 中 `Math.round(value * 100)` 的 `100` 改成 `10`，AC-1.1 与 `publish-rules` 单价断言应变异红。
- 把实体 `Listing.priceCents` 列类型改为字符串或将 `createListing` 的返回状态改为 `reserved`，AC-1.1 应变异红。

---

## B · 学生审核

### B1 逐条批注

- B-AC-1.1 已核对，无改动（09:20）
- B-AC-1.2 已核对，无改动（09:22）
- B-AC-1.3 已核对，无改动（09:25）

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：把“配额 5 条”写成 `> 5` 才拒绝，或在描述里悄悄加图片字段。已核对 A1 写的是“第 5 条允许、第 6 条拒绝”，且请求体没有图片字段。
- **我特意加严的一条是**：AC-1.3 明确要求第 5 条与第 6 条成对验证，不能只测超限；AC-1.2 明确“库中不新增记录”，不能只看 422 状态码。
- **反盖章说明**：逐条核对后确认 AI 未脑补，理由是本轮 Given/When/Then 与 PRD §4.3、§6.1 及需求收束 AC-1.1–AC-1.3 逐字一致；未新增接口或字段。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| `User`：id、name、role | AC-1.1（卖家必须归属到已登录的林晓，并区分管理员） | 主键自增；不设唯一昵称；本轮无删除 | 仅系统预置，接口不提供修改 |
| `Listing`：id、title、description、priceCents、category、condition、status、sellerId、buyerId、createdAt、updatedAt、reservedAt、soldAt、removedAt | AC-1.1（发布字段）、AC-1.2（校验失败不留行）、AC-1.3（配额按 sellerId+status 统计） | 主键自增；无唯一约束（同一卖家可发同名书）；无删除接口、无级联 | 创建时写 sellerId；本轮买家/管理员不可改 |

### B3 批准

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

<!-- gate-approval v1 h:132c3addb2dfb373 t:2026-12-28 08:58 by:简阳 -->
