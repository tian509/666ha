# 迭代 2 · 证据（卖家书摊与图书发布：AC-2.1、AC-2.2、AC-2.3）

## 1 红证据（实现前）

- 实现前失败输出未留存；以第 3 节变异 M2 红替代。

<!-- ev AC-2.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-2.2 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-2.3 red waived 既有实现回溯验收，实现前失败输出未留存 -->

## 2 绿证据（2026-12-30T14:50+08:00）

- 命令：`SJ_BASE=http://172.30.41.78:3000 node --test tests/acceptance.test.js`（内部执行 `tests/acceptance.mjs` 的 224 项回归）
- 日志：`docs/evidence/regress-20261230.log` 节 [1]、[4]；`docs/evidence/nodetest-20261230.log`
- 结果：`===== 回归结果：通过 224 项，失败 0 项 =====`；`# tests 15`、`# pass 15`、`# fail 0`

```text
[4] 发布 / 编辑 / 下架 / 上架
  ok  空书名 → 400
  ok  售价为 0 → 400
  ok  介绍过短 → 400
  ok  非法图片地址 → 400
  ok  非法品相 → 400
  ok  非法库存 → 400
  ok  发布图书（实拍图）201
  ok  封面=首张实拍图 & 状态 on_sale
  ok  发布图书（自动书封）201
  ok  非本人编辑图书 → 403
  ok  他人编辑图书 → 403
  ok  非卖家下架 → 403
  ok  编辑图书 200 且价格更新为 30
  ok  下架 → off_shelf
  ok  重新上架 → on_sale
```

- AC-2.1 的开通书摊断言在节 [1]：`ok  开通书摊 → 200 且 canSell=true role=both`。

<!-- ev AC-2.1 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-2.2 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-2.3 green 2026-12-30T14:50+08:00 -->

## 3 变异验证（2026-12-30T14:51+08:00，真实执行）

- **M2**：删除 `server/routes/books.js:406` 的 `if (existingRow.seller_id !== req.user.id) throw new ApiError(403, '只能编辑自己发布的图书')`
  - 结果：`通过 222 项，失败 2 项` —— `非本人编辑图书 → 403`、`他人编辑图书 → 403` 变红（`docs/evidence/mutation-20261230.log` M2）

<!-- ev AC-2.3 mutation 2026-12-30 -->
