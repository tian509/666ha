# 验收记录 · 第 5 轮

## 第 5 轮（2026-12-28）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-5.1 | 陈野取消预约返回 200 且 available、buyerId/buyerName/reservedAt 均为 null；all 列表一致、匿名 total=1；周宁再预约 200、buyerId=3、reservedAt 非空 | 简阳 | `tests/listing-cancel-lifecycle.test.ts:80`；`docs/iter-05/evidence.md` §1 红、§2 绿、§4 变异 1–3 红 | 通过 | 陈野（组内交叉） |
| AC-5.2 | 管理员下架已预约闲置 200、removed、buyerId=2、removedAt 非空；陈野确认 409 `INVALID_STATE`；all 列表仍 removed、buyerId=2、soldAt=null；匿名 total=0 | 陈野 | `tests/listing-cancel-lifecycle.test.ts:105`；`docs/iter-05/evidence.md` §1 waived 说明、§4 变异 4 | 通过（附条件） | 简阳（组内交叉） |
| AC-5.3 | 文件库应用发布“毕业季折叠台灯”→按 q 检索命中→陈野预约并确认 200 sold→关闭重开同一文件库→all 列表仍 sold、buyerId=2、soldAt 一致，匿名 q 检索 total=0 | 简阳 | `tests/listing-cancel-lifecycle.test.ts:128`；`docs/iter-05/evidence.md` §1 waived 说明、§2 绿 | 通过（附条件） | 陈野（组内交叉） |

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | 3 条 AC 自动断言全部通过；AC-5.2、AC-5.3 无自然红，已在 `evidence.md` §1 以 `red waived` 如实登记并由 `ac-coverage` 列示；`cancel-rules.test.ts` 无自然红导致 W3 提示保留 | — | 豁免原因与变异佐证见 §4；不补造红记录 |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（3/3）
- [x] 每条证据指向真实文件 / 命令输出
- [x] `node tools/ac-coverage.mjs --iter 5` 全过（2 项红证据豁免可见，无硬失败）
- [x] 负责人列两人都有（简阳 2 条、陈野 1 条）
- [x] 附带回应用例“管理员下架已售出商品被拒且状态不变”不标 `@ac`，不占业务场景编号

## 教师怎么用

- 本轮抽验单抽到 AC-5.1（分支）；教师可另行指定 AC-5.2：把 `src/domain/rules.ts` 的 `canConfirm` 状态判断改为 `listing.status === 'never-reserved'`，跑 `tests/unit/confirm-remove-rules.test.ts` 会红；接口级 AC-5.2 仍绿是因条件更新兜底，可现场讲解“两道闸”。
- 本表“通过”仅指 3 条 AC 的自动断言通过；真实跨组互验与教师现场签字见 `peer-review.md` 待签栏。
