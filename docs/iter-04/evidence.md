# 迭代 4 · 证据（会话与多卖家拆单支付：AC-5.1、AC-5.2、AC-6.1）

## 1 红证据（实现前）

- 实现前失败输出未留存；以第 3 节变异 M4 红替代。

<!-- ev AC-5.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-5.2 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-6.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->

## 2 绿证据（2026-12-30T14:50+08:00）

- 命令：`SJ_BASE=http://172.30.41.78:3000 node --test tests/acceptance.test.js`（内部执行 `tests/acceptance.mjs` 的 224 项回归）
- 日志：`docs/evidence/regress-20261230.log` 节 [7]、[10]、[12]；`docs/evidence/nodetest-20261230.log`
- 结果：`===== 回归结果：通过 224 项，失败 0 项 =====`；`# tests 15`、`# pass 15`、`# fail 0`

```text
[7] 买卖双方聊天
  ok  买家发起会话 201
  ok  同一书同一买家复用会话
  ok  买家发消息 201
  ok  卖家会话列表含该会话且未读 1
  ok  卖家标记已读 200
  ok  已读后未读为 0
  ok  对方消息 readAt 已写入
  ok  买家侧未读 1
  ok  第三方读取会话 → 403
  ok  第三方发消息 → 403
  ok  匿名读取会话 → 401

[10] 结算预览与下单（多卖家拆单）
  ok  预览拆为 2 个卖家分组
  ok  预览金额：货款 85 运费 14 合计 99
  ok  分组运费取同卖家最高
  ok  提交订单 201 拆成 2 单
  ok  订单金额/运费归属正确
  ok  下单后购物车清空
  ok  book1 售罄（stock 0 / sold）
  ok  book3 库存 3→2

[12] 支付（模拟）
  ok  支付订单 B 成功
  ok  重复支付订单 B 幂等（paidIds 为空）
  ok  非买家支付订单 → 403
  ok  订单 A → pending_shipment 且有 paidAt/alipay
  ok  支付后写入系统消息
```

<!-- ev AC-5.1 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-5.2 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-6.1 green 2026-12-30T14:50+08:00 -->

## 3 变异验证（2026-12-30T14:51+08:00，真实执行）

- **M4**：删除 `server/routes/chat.js:11` 的 `if (conv.buyer_id !== userId && conv.seller_id !== userId) throw new ApiError(403, '无权访问这个会话')`
  - 结果：`通过 222 项，失败 2 项` —— `第三方读取会话 → 403`、`第三方发消息 → 403` 变红（`docs/evidence/mutation-20261230.log` M4）

<!-- ev AC-5.2 mutation 2026-12-30 -->
