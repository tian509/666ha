# retro.md · 第 5 轮复盘

## 第 5 轮（2026-12-30）

- **卡在哪 / 怎么解**：售后同意后只回补 `stock` 不够——`sold` 的书补了库存依然 `status='sold'`，列表和搜索都看不到（`server/routes/trade.js:466–479` 的 `CASE WHEN status='sold' THEN 'on_sale'`）。解法：回补库存与状态回退放在同一条 `UPDATE` 里，且回归用"库存回补 + 重新可被搜到"两条一起断言（`tests/acceptance.mjs:567`、`:569`）；变异 M5 删掉 `restoreOrderStock` 后三条断言同时变红，变异 M6 删掉重复评价检查后 `reviews.order_id UNIQUE` 把请求挡成 500，说明存储层还有一道硬约束兜底。（证据：`server/routes/trade.js:466–479`、`:551`、`docs/evidence/mutation-20261230.log` M5/M6）
- **代价**：砍掉"售后唯一性的数据库约束"（同一订单不可并存 pending/approved 只靠 `trade.js` 查询保证）与"已退款再申请"的单一状态码判定（断言放宽为 400/409）；不砍的话要改表结构加部分唯一索引，会影响既有演示数据与全部 224 项回归的基准状态。
- **下轮候选**：给 `after_sales` 加"同订单仅一条 pending/approved"的唯一约束、统一错误码、补 `%`/`_` 与翻页越界断言、做一次真并发下单压测（已写入 `docs/整体迭代计划.md` §5 与报告 §10.3 技术债务）。
