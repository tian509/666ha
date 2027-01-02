# 迭代 3 · 证据（找书与加购：AC-3.1、AC-3.2、AC-4.1）

## 1 红证据（实现前）

- 实现前失败输出未留存；以第 3 节变异 M3 红替代。

<!-- ev AC-3.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-3.2 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-4.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->

## 2 绿证据（2026-12-30T14:50+08:00）

- 命令：`SJ_BASE=http://172.30.41.78:3000 node --test tests/acceptance.test.js`（内部执行 `tests/acceptance.mjs` 的 224 项回归）
- 日志：`docs/evidence/regress-20261230.log` 节 [5]、[9]；`docs/evidence/nodetest-20261230.log`
- 结果：`===== 回归结果：通过 224 项，失败 0 项 =====`；`# tests 15`、`# pass 15`、`# fail 0`

```text
[5] 浏览 / 搜索 / 筛选 / 分页
  ok  关键词搜索命中 4 本测试书
  ok  价格升序排序正确
  ok  按品相筛选仅剩 1 本
  ok  按分类筛选仅剩 2 本
  ok  价格区间 20-30 命中 2 本（30 元与 25 元）
  ok  包邮筛选 2 本
  ok  分页第 1 页 2 条 / totalPages=2
  ok  分页第 2 页 2 条且不重复
  ok  无结果搜索 total=0
  ok  下架后搜索不出现在列表

[9] 购物车
  ok  加入购物车 201
  ok  重复加购累加成功
  ok  累加超库存 → 409
  ok  修改数量超库存 → 409
  ok  加购自己发布的书 → 400
```

<!-- ev AC-3.1 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-3.2 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-4.1 green 2026-12-30T14:50+08:00 -->

## 3 变异验证（2026-12-30T14:51+08:00，真实执行）

- **M3**：`server/routes/trade.js:83` 的 `if (next > book.stock) throw ...` 改成 `if (next > book.stock + 100) throw ...`
  - 结果：`通过 222 项，失败 2 项` —— `累加超库存 → 409`、`购物车 2 行，book1 数量 2` 变红（`docs/evidence/mutation-20261230.log` M3）

<!-- ev AC-4.1 mutation 2026-12-30 -->
