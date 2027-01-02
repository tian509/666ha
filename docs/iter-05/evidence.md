# 迭代 5 · 证据（履约、评价与售后：AC-7.1、AC-7.2、AC-7.3）

## 1 红证据（实现前）

- 实现前失败输出未留存；以第 3 节变异 M5、M6 红替代。

<!-- ev AC-7.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-7.2 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-7.3 red waived 既有实现回溯验收，实现前失败输出未留存 -->

## 2 绿证据（2026-12-30T14:50+08:00）

- 命令：`SJ_BASE=http://172.30.41.78:3000 node --test tests/acceptance.test.js`（内部执行 `tests/acceptance.mjs` 的 224 项回归）
- 日志：`docs/evidence/regress-20261230.log` 节 [13]、[14]、[15]；`docs/evidence/nodetest-20261230.log`
- 结果：`===== 回归结果：通过 224 项，失败 0 项 =====`；`# tests 15`、`# pass 15`、`# fail 0`

```text
[13] 发货与确认收货
  ok  买家发货 → 403
  ok  非本单卖家发货 → 403
  ok  物流公司过短 → 400
  ok  卖家发货 200
  ok  订单 A → shipped 且有物流信息
  ok  重复发货 → 400
  ok  未发货订单确认收货 → 400
  ok  卖家确认收货 → 403
  ok  买家确认收货 200
  ok  订单 A → completed

[14] 评价
  ok  评分越界 → 400
  ok  评价内容过短 → 400
  ok  卖家评价 → 403
  ok  评价成功 201 且标签最多 4 个
  ok  重复评价 → 409
  ok  卖家书摊展示该评价且均分 5
  ok  图书详情返回卖家评价/评分
  ok  订单详情带 review

[15] 售后申请与处理
  ok  非法售后类型 → 400
  ok  缺少售后原因 → 400
  ok  申请售后 201 pending
  ok  处理中重复申请 → 409
  ok  非本单卖家处理 → 403
  ok  卖家拒绝售后 200 rejected
  ok  拒绝后订单仍为 completed
  ok  已处理售后再次处理 → 400
  ok  拒绝后可再次申请售后 201
  ok  卖家同意售后 200 approved
  ok  同意后订单 → refunded 且有 refundedAt
  ok  退款后 book1 库存回补 2 且恢复 on_sale
  ok  退款回补后重新可被搜索到
  ok  已退款订单再申请售后被拒（400/409）
```

<!-- ev AC-7.1 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-7.2 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-7.3 green 2026-12-30T14:50+08:00 -->

## 3 变异验证（2026-12-30T14:51+08:00，真实执行）

- **M5**：删除 `server/routes/trade.js:667` 的 `restoreOrderStock(order.id, now)`
  - 结果：`通过 221 项，失败 3 项` —— `退款后 book1 库存回补 2 且恢复 on_sale`、`退款回补后重新可被搜索到`、`book3 库存 2→3 恢复` 变红（`docs/evidence/mutation-20261230.log` M5）
- **M6**：删除 `server/routes/trade.js:551` 的 `if (get('SELECT id FROM reviews WHERE order_id = ?', [id])) throw new ApiError(409, '这笔订单已经评价过了')`
  - 结果：`通过 223 项，失败 1 项` —— `重复评价 → 409` 变红（实际返回 500 `服务器开小差了，请稍后重试`，由 `reviews.order_id UNIQUE` 兜底；`docs/evidence/mutation-20261230.log` M6）

<!-- ev AC-7.2 mutation 2026-12-30 -->
<!-- ev AC-7.3 mutation 2026-12-30 -->
