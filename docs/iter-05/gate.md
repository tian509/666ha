# 迭代 5 · 判据闸门

---

## A · AI 起草（学生只读，不许替它写）

### A0 本轮取自哪些用户故事

- **US-7（履约、评价与售后）** → 本轮取 AC-7.1（发货与确认收货正常路径）、AC-7.2（一单一评边界）、AC-7.3（售后同意退款并回补库存）
- 编号照抄 `docs/需求文档.md` §6.7，未新增、未改号。本轮不引入 PRD 之外的新功能，只收口前四轮主链路。

### A1 判据（一个场景一段）

#### AC-7.1　卖家发货与买家确认收货

- **类型**：正常
- **Given**：买家已付款的订单 `orderA` 状态为 `pending_shipment`；对应卖家 `seller2` 已登录
- **When**：卖家提交 `POST /api/orders/<orderA>/ship`（`trackingCompany="中通快递"`、`trackingNo="ZT1234567890"`），随后买家提交 `POST /api/orders/<orderA>/confirm`
- **Then**：发货返回 200，订单 `status=shipped` 且 `trackingCompany/trackingNo` 为所填值、`shippedAt` 非空；确认返回 200，订单 `status=completed` 且 `completedAt` 非空；非本单卖家发货 403、买家自己发货 403、未发货就确认 400、重复发货 400
- **级别**：L2
- **测试**：`tests/acceptance.test.js:144`

#### AC-7.2　评价一单一评

- **类型**：边界
- **Given**：买家有一笔 `completed` 订单 `orderA`，`reviews` 表中无该 `order_id` 的记录；买家已登录
- **When**：提交 `POST /api/orders/<orderA>/review`（`rating=5`、`content` 不少于 2 字、`tags` 为 4 个、每个不超过 12 字），随后用同一订单再次提交评价
- **Then**：首次返回 201 且 `review.rating=5`、标签数 ≤4；`GET /api/sellers/<sellerId>` 与 `GET /api/books/<bookId>` 能读到该评价/评分；第二次返回 409 且消息含"已经评价"；该订单 `reviews` 记录数仍为 1；评分越界（0 或 6）返回 400
- **级别**：L3
- **测试**：`tests/acceptance.test.js:158`

#### AC-7.3　售后同意后订单退款并回补库存

- **类型**：正常
- **Given**：买家有一笔 `completed` 订单，对应图书 `book1` 库存为 0 且 `status=sold`；买家已登录
- **When**：提交 `POST /api/orders/<orderA>/after-sales`（`type=return_refund`、`reason=品相与描述不符`、`description` 不超过 300 字），再由卖家 `POST /api/after-sales/<id>/resolve`（`action=approve`）
- **Then**：申请返回 201 且 `afterSale.status=pending`；卖家拒绝时售后变 `rejected`、订单仍 `completed`，且同一订单可再次申请；卖家同意返回 200 且售后 `approved`、订单 `status=refunded`、`refundedAt` 非空；`book1` `stock` 由 0 回补为 2 且 `status` 回到 `on_sale`，并重新出现在 `GET /api/books?q=<书名>` 结果中；已退款订单再申请售后返回 400/409
- **级别**：L3
- **测试**：`tests/acceptance.test.js:168`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| AC-9.2 取消未付款订单并回补库存 | 买家未付款时不能再取消，只能继续支付或由系统保留待付款；不排课程验收（计划 §3） |
| AC-8.2 下架/重上架、AC-10.2 卖家评分聚合、AC-11.2 改密踢会话 | 平台已有实现，按计划不排课程验收，本轮不出证据 |
| 平台仲裁、强制退款、真实资金流转 | PRD 明确非目标：售后只由卖家同意/拒绝，演示环境退款不改真实余额 |
| 物流轨迹查询 | 非目标：只记录卖家手填的物流公司与运单号 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 履约主路径、一单一评、售后回补均已由三条 AC 覆盖；未发现需新增编号的情况 | — | — |

### A3 反向验证（变异）

- 把 `server/routes/trade.js:527` 的 `if (order.status !== 'shipped') throw ...` 删掉，未发货也能确认收货，**AC-7.1 应变异红**（`tests/acceptance.test.js:151` 断言 `未发货订单确认收货 → 400`）。
- 把 `server/routes/trade.js:551` 的 `if (get('SELECT id FROM reviews WHERE order_id = ?', [id])) throw ...` 删掉，同一订单可重复评价，**AC-7.2 应变异红**（`tests/acceptance.test.js:164` 断言 `重复评价 → 409`）。
- 把 `server/routes/trade.js:667` 的 `restoreOrderStock(order.id, now)` 删掉，退款后库存不回补，**AC-7.3 应变异红**（`tests/acceptance.test.js:175` 断言 `退款后 book1 库存回补 2 且恢复 on_sale`、`tests/acceptance.test.js:176` 断言 `退款回补后重新可被搜索到`）。
- 把 `server/routes/trade.js:471` 的 `status = CASE WHEN status = 'sold' THEN 'on_sale' ELSE status END` 改成 `status = status`，库存回补了但书仍为 `sold`，**AC-7.3 应变异红**（`tests/acceptance.test.js:176` 断言 `退款回补后重新可被搜索到`）。

---

## B · 学生审核（AI 不许填这一区）

### B1 逐条批注（改过的写段式，没改的写一行）

#### B-AC-7.1　卖家发货与买家确认收货

- **判断**：改
- **我改了什么**：Then 增加四条拒绝路径："非本单卖家发货 403、买家自己发货 403、未发货就确认 400、重复发货 400"
- **为什么**：PRD §4.2 明确写了"越权发货/确认收货""重复发货""未发货确认"都要被拒；AI 初稿只写了正常两步，状态机越级和越权会被漏掉

#### B-AC-7.3　售后同意后订单退款并回补库存

- **判断**：改
- **我改了什么**：把 Given 从"已完成订单"加严为"已完成订单且对应图书库存为 0、状态为已售出"；Then 增加"卖家拒绝后订单仍 `completed` 且可再次申请""已退款订单再申请被拒"
- **为什么**：如果书还有库存、还是 `on_sale`，回补断言（`stock` 变多、状态回到 `on_sale`）根本看不出区别；只有从"售罄且售出"回补到"有库存且在售"才能验证回补逻辑与状态回退都生效

- B-AC-7.2 已核对，无改动（11:15）

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：在售后同意时"顺手把买家星级一起清掉"或"自动写一条 5 星好评"，以及给订单加 PRD 没有的 `refund_amount` 字段。A1 只要求 `status=refunded` 与 `refundedAt`，不涉及金额字段与评价联动，评价仍由买家单独提交。
- **我特意加严的一条是**：AC-7.3 要求"卖家拒绝"与"卖家同意"两条分支在同一轮都跑，且同意路径必须验证"书重新能被搜索到"；本以为回补只看 `stock` 数字，实际发现只回补库存不改状态的话，书仍是 `sold`，列表永远搜不到，所以把 Then 从 `stock=2` 改成"`stock=2` 且 `on_sale` 且搜索结果包含该书"。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| Review：id、order_id、book_id、seller_id、buyer_id、rating、content、tags、created_at | AC-7.2（一单一评、评分 1–5、标签最多 4 个、展示在详情与书摊） | `order_id UNIQUE`（`reviews` 建表 `order_id INTEGER NOT NULL UNIQUE`，与 `:551` 的先查后插双保险）；无删除接口 | 仅该订单买家可创建；创建后不可改 |
| AfterSale：id、order_id、book_id、buyer_id、seller_id、type、reason、description、status(pending/approved/rejected)、reply、created_at、resolved_at | AC-7.3（申请→待处理；卖家拒绝/同意；同意后退款并回补库存） | 外键 `order_id`；"同一订单不可同时存在 pending/approved"由 `trade.js` 申请前查询保证（非数据库唯一约束，属已知实现弱点，见 `docs/defense/code-map.md`） | 买家申请；仅该订单卖家 `resolve` |
| Order 追加：shipped_at、completed_at、cancelled_at、refunded_at、tracking_company、tracking_no | AC-7.1（发货记物流、确认记完成时间）、AC-7.3（退款记 `refunded_at`） | 无唯一约束；时间统一 `nowIso()` 写 ISO 字符串 | 服务端按状态流转写入，接口不可直接改 |

### B3 批准

> 这一行**只能由学生在 pi 里输 `/approve` 生成**，AI 自己写出来无效。
> 校验：批准标记里含 A 区内容的摘要；改了 A 区任何一行，摘要对不上，批准自动失效，需要重新审。

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

---

## 开工前自检（学生做，AI 只读）

- [ ] A1 每个场景都是独立一段、六行齐全（没有又退回表格）
- [ ] A1 每条 Then 都是机器能判的，没有 L1 混进来
- [ ] A1 每条都指到了测试文件
- [ ] A2 每一行都写了“谁的什么需求没被满足”
- [ ] A3 写了变异方法和预期变红的场景编号
- [ ] B1 每个 `B-AC-n.m` 都有判断与理由，不是清一色“同意”
- [ ] B2 写清了 AI 可能脑补的一处
- [ ] 批准标记存在，且与 A 区内容匹配（改过 A 区就要重新 `/approve`）
