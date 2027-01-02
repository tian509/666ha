# 迭代 4 · 判据闸门

---

## A · AI 起草（学生只读，不许替它写）

### A0 本轮取自哪些用户故事

- **US-5（买卖双方会话）** → 本轮取 AC-5.1（正常主路径）、AC-5.2（第三方越权异常）
- **US-6（多卖家购物车拆单与支付）** → 本轮取 AC-6.1（正常主路径 + 拆单/运费边界）
- 编号照抄 `docs/需求文档.md` §6.5、§6.6，未新增、未改号。

### A1 判据（一个场景一段）

#### AC-5.1　发起会话与未读已读

- **类型**：正常
- **Given**：买家已登录；卖家有一本在售图书 `book1`；双方尚无会话
- **When**：买家 `POST /api/conversations`（体 `{bookId}`）并发一条文本消息，再以卖家身份 `GET /api/conversations`，随后 `POST /api/conversations/:id/read`
- **Then**：创建返回 201 且 `conversationId>0`；同一买家对同一本书再次发起返回同一 `conversationId`（不新建）；卖家会话列表中该会话 `unreadCount=1`、`lastMessage.content` 含所发内容；标记已读返回 200 后 `unreadCount=0` 且消息 `readAt` 非空
- **级别**：L2
- **测试**：`tests/acceptance.test.js:111`

#### AC-5.2　非参与方读取会话被拒

- **类型**：异常
- **Given**：买家与卖家围绕 `book1` 已有会话；第三方用户（既非该会话买家也非卖家）已登录
- **When**：第三方提交 `GET /api/conversations/<id>/messages`
- **Then**：返回 403 且响应不包含 `messages` 字段；第三方 `POST /api/conversations/<id>/messages` 同样返回 403，会话消息条数不变
- **级别**：L2
- **测试**：`tests/acceptance.test.js:122`

#### AC-6.1　多卖家购物车拆单并支付

- **类型**：正常
- **Given**：买家已登录且有 1 个默认收货地址；购物车含卖家甲 1 本书 2 本（`book1` 售价 30、运费 6，数量 2）与卖家乙 1 本（`book3` 售价 25、运费 8），对应图书库存充足
- **When**：先 `POST /api/orders/preview`（`source=cart`），再 `POST /api/orders`（带 `addressId`），最后 `POST /api/orders/pay`（`orderIds` 为刚生成的两单）
- **Then**：预览返回 `groups.length=2`、`goodsTotal=85`、`shippingTotal=14`、`grandTotal=99`、`itemCount=3`；卖家甲组 `shippingFee=6`、`total=66`，卖家乙组 `shippingFee=8`、`total=33`；下单返回 201 且 `orderIds.length=2`、`totalAmount=99`；订单行 `goodsAmount/shippingFee/totalAmount` 分别为 60/6/66 与 25/8/33；支付后两单 `status=pending_shipment`，售罄图书 `stock=0` 且 `status=sold`，购物车清空（`items.length=0`）
- **级别**：L3
- **测试**：`tests/acceptance.test.js:130`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| US-7 履约与售后（AC-7.1–7.3） | 买家能付款但卖家还不能发货、买家不能确认收货/评价/售后，第 5 轮补 |
| AC-9.2 取消未付款订单并回补库存 | 未付款订单暂时只能继续支付，取消与库存回补不排课程验收（计划 §3） |
| AC-9.1 实拍图上传、AC-11.1 地址管理 | 本轮用演示账号已有地址与既有图片，不单独出验收证据 |
| 卖家主动发起会话 | 平台已有实现（`POST /api/conversations` 带 `buyerId`），非本轮 AC，不立判据 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 会话越权、未读已读、拆单与运费取最高均已由三条 AC 覆盖 | — | — |

### A3 反向验证（变异）

- 把 `server/routes/chat.js:11` 的 `if (conv.buyer_id !== userId && conv.seller_id !== userId) throw ...` 删掉，第三方能读能写会话，**AC-5.2 应变异红**（`tests/acceptance.test.js:124`、`tests/acceptance.test.js:125` 断言 `第三方读取会话 → 403`、`第三方发消息 → 403`）。
- 把 `server/routes/chat.js` 中标记已读的 `UPDATE messages SET read_at = ...` 改成空操作，未读一直为 1，**AC-5.1 应变异红**（`tests/acceptance.test.js:118` 断言 `已读后未读为 0`）。
- 把 `server/routes/trade.js:333` 的 `UPDATE books SET stock = stock - ?` 删掉（下单不扣库存），**AC-6.1 应变异红**（`tests/acceptance.test.js:138` 断言 `book1 售罄（stock 0 / sold）`）。
- 把 `server/routes/trade.js:268` 的拆单运费聚合 `Math.max(g.shippingFee, book.shippingFee)` 改成累加，卖家甲单运费变为 12，**AC-6.1 应变异红**（`tests/acceptance.test.js:133` 断言 `预览金额：货款 85 运费 14 合计 99`、`tests/acceptance.test.js:134` 断言 `分组运费取同卖家最高`）。

---

## B · 学生审核（AI 不许填这一区）

### B1 逐条批注（改过的写段式，没改的写一行）

#### B-AC-5.1　发起会话与未读已读

- **判断**：改
- **我改了什么**：加严了 Then——除"创建成功"外必须验证"同一买家同一本书再次发起返回同一 `conversationId`"，并验证"标记已读后未读为 0 且 `readAt` 写入"
- **为什么**：会话复用是 PRD "同一本书同一个人再问要接在原来聊天里"的原话；初稿只验"能建会话、能发消息"，建重复会话也会过

#### B-AC-6.1　多卖家购物车拆单并支付

- **判断**：改
- **我改了什么**：把 Given 的金额/运费固定为可手算的数据（30×2 运费 6、25 运费 8），Then 逐项断言 `goodsTotal=85`、`shippingTotal=14`、`grandTotal=99`、甲组 `66`、乙组 `33`，并增加"购物车清空"和"售罄书变 sold"
- **为什么**：AI 初稿只写"生成两个订单、金额正确"。"金额正确"无法判定；固定数据后运费取最高（6 而不是 11）才能被抓住。购物车清空与售罄状态是事务是否完整的直接证据

- B-AC-5.2 已核对，无改动（10:45）

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：在拆单时按"每本书单收运费"或"取最低运费"算，或在订单里塞 PRD 没有的字段（如优惠券、积分抵扣、预计送达时间）。A1 只出现 PRD 已定的 `goodsAmount/shippingFee/total`，促销/时效类字段一律没有。
- **我特意加严的一条是**：AC-6.1 要求"预览、下单、支付"三接口连续成链且交叉校验（预览金额=订单金额=支付后状态），而不是各自单测；本以为分开测就够了，实际发现预览与真实下单常各算各的（预览用购物车快照、下单用当前价），只有把预览数字与订单行数字对账才能抓住不一致，所以 Then 从"订单金额等于预览"细化为逐字段数值断言。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| Conversation：id、book_id、buyer_id、seller_id、created_at、updated_at | AC-5.1（同一书同一买卖双方复用同一会话） | `UNIQUE(book_id, buyer_id, seller_id)`（`conversations` 建表约束）；无删除接口 | 只有 buyer/seller 双方可读写 |
| Message：id、conversation_id、sender_id、type(text/system)、content、read_at、created_at | AC-5.1（未读/已读、消息记录可读） | 外键 `conversation_id REFERENCES conversations(id)`；无删除级联 | 会话双方可发；已读由接收方标记 |
| Order：id、order_no、buyer_id、seller_id、status、goods_amount、shipping_fee、total_amount、收货四字段、buyer_note、payment_method、paid_at、shipped_at、completed_at、cancelled_at、refunded_at、created_at | AC-6.1（每卖家一单、金额与运费口径、支付后待发货） | 主键 id；`order_no` 唯一（代码生成防重）；`buyer_id/seller_id` 外键；无删除接口 | 买家可发起支付；卖家可发货；状态由服务端按状态机改 |
| OrderItem：id、order_id、book_id、title、author、cover_image、condition、price、quantity、shipping_fee | AC-6.1（订单行金额与书籍快照，拆单后按卖家归集） | 外键 `order_id`；无唯一约束（同一单同一书一行，由下单逻辑保证） | 下单时一次性写入，之后不可改 |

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
