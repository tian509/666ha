# 迭代 1 · 证据（账号与权限：AC-1.1、AC-1.2、AC-1.3）

## 1 红证据（实现前）

- 实现前失败输出未留存；以第 3 节变异红替代。

<!-- ev AC-1.1 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-1.2 red waived 既有实现回溯验收，实现前失败输出未留存 -->
<!-- ev AC-1.3 red waived 既有实现回溯验收，实现前失败输出未留存 -->

## 2 绿证据（2026-12-30T14:50+08:00）

- 命令：`SJ_BASE=http://172.30.41.78:3000 node --test tests/acceptance.test.js`（内部执行 `tests/acceptance.mjs` 的 224 项回归）
- 日志：`docs/evidence/regress-20261230.log` 节 [1]；`docs/evidence/nodetest-20261230.log`
- 结果：`===== 回归结果：通过 224 项，失败 0 项 =====`；`# tests 15`、`# pass 15`、`# fail 0`

```text
[1] 注册登录与角色权限
  ok  注册买家 200/201
  ok  买家 role=buyer, canSell=false
  ok  未开通卖家发布图书 → 403 not_seller
  ok  未开通卖家访问卖家统计 → 403
  ok  开通书摊 → 200 且 canSell=true role=both
  ok  非法账号注册 → 400
  ok  密码过短注册 → 400
  ok  错误密码登录 → 401
  ok  匿名访问购物车 → 401
  ok  匿名访问订单 → 401
  ok  匿名改资料 → 401
  ok  匿名 auth/me → user=null
```

<!-- ev AC-1.1 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-1.2 green 2026-12-30T14:50+08:00 -->
<!-- ev AC-1.3 green 2026-12-30T14:50+08:00 -->

## 3 变异验证（2026-12-30T14:51+08:00，真实执行）

- **M1**：`server/routes/auth.js:56` 的 `role === 'buyer' ? 0 : 1` 改为 `? 1 : 1`
  - 结果：`通过 220 项，失败 4 项` —— `买家 role=buyer, canSell=false`、`未开通卖家发布图书 → 403 not_seller`、`未开通卖家访问卖家统计 → 403`、`开通书摊 → 200 且 canSell=true role=both` 变红（`docs/evidence/mutation-20261230.log` M1）

<!-- ev AC-1.1 mutation 2026-12-30 -->
<!-- ev AC-1.2 mutation 2026-12-30 -->
