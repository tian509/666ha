# 验收记录 · 第 1 轮

## 第 1 轮（2026-12-30）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-1.1 | 注册买家返回 200/201，`user.role=buyer`、`canSell=false`，写入 `sj_session` 且 `GET /api/me/summary` 可读 | 简阳 | `tests/acceptance.test.js:37`；`docs/evidence/regress-20261230.log` 节 [1]；变异 M1（`docs/evidence/mutation-20261230.log`） | 通过 | 唐浩泉 |
| AC-1.2 | 未开通书摊的买家发布返回 403 `not_seller`，`books` 表无新增行 | 简阳 | `tests/acceptance.test.js:44`；`docs/evidence/regress-20261230.log` 节 [1]；变异 M1 连带变红 | 通过 | 唐浩泉 |
| AC-1.3 | 未登录访问 `GET /api/cart` 返回 401 `unauthorized`，响应无 `items` | 简阳 | `tests/acceptance.test.js:51`；`docs/evidence/regress-20261230.log` 节 [1] `匿名访问购物车 → 401` | 通过 | 唐浩泉 |

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | 本轮 3 条 AC 判定均通过，无阻断项 | — | — |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（3/3）
- [x] 每条的证据指向真实文件 / 命令输出
- [ ] `node <课程包>/harness/bin/ac-coverage.mjs --iter 1` 全绿（有豁免的写了 ≥6 字理由）
- [x] 负责人列两人都有（判据岗 简阳 3 条；互验由唐浩泉执行）

## 教师怎么用

- **只看这张表 + 闸门 A 区**：AC 对不上测试、记录写通过但找不到测试文件 → 前置单会标红，答辩现场必问。
- **未做的计入分母**：空着不填的 AC 不算“跳过”，算“未做”。
- 判定为“通过”但证据栏空 → 按未通过处理。
