# 验收记录 · 第 1 轮

## 第 1 轮（2026-12-28）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-1.1 | 合法发布返回 201，状态 available、卖家林晓、价格 2550 分，列表 total=1 | 简阳 | `tests/listing-create.test.ts:33`；`docs/iter-01/evidence.md`；提交 `test(iter-01)` → `feat(iter-01)` | 通过 | 陈野（组内交叉） |
| AC-1.2 | 空白标题 + 负价格返回 422，`VALIDATION_ERROR`，列表 total=0 | 陈野 | `tests/listing-create.test.ts:53`；`docs/iter-01/evidence.md` | 通过 | 简阳（组内交叉） |
| AC-1.3 | 已有 4 条：第 5 条 201、第 6 条 409 `LISTING_QUOTA_EXCEEDED`，total 保持 5 | 简阳 | `tests/listing-create.test.ts:65`；变异证据 `src/use-cases/create-listing.ts:27 >= → >` | 通过 | 陈野（组内交叉） |

> 判定只填“通过 / 不通过”；未通过项写原因到下一行。

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | 本轮三条 AC 均通过，无阻断项 | — | — |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（3/3）
- [x] 每条证据指向真实文件 / 命令输出
- [x] `node tools/ac-coverage.mjs --iter 1` 全绿
- [x] 负责人列两人都有（简阳 2 条、陈野 1 条）

## 教师怎么用

- 只看这张表 + 闸门 A 区；未做的计入分母。
- 本轮无“通过但无证据”的条目；抽验单见 `docs/iter-01/spot-check-2026-12-28-010119-eka8.md`。
