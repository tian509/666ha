# 验收记录 · 第 4 轮

## 第 4 轮（2026-12-28）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-4.1 | 陈野确认收货返回 200、sold、buyerId=2、soldAt 非空；匿名列表 total=0，all 列表 sold 且 soldAt 一致 | 陈野 | `tests/listing-confirm-remove.test.ts:69`；`docs/iter-04/evidence.md` | 通过 | 简阳（组内交叉） |
| AC-4.2 | 周宁确认返回 403 `NOT_BUYER` 且提示“仅预约买家可确认”；状态仍 reserved、buyerId=2、soldAt=null，公开列表 total=0 | 简阳 | `tests/listing-confirm-remove.test.ts:90`；变异 `canConfirm` 买家判断取反后变红 | 通过 | 陈野（组内交叉） |
| AC-4.3 | 管理员下架返回 200、removed、removedAt 非空；公开列表只剩第二条，all 列表可见 removed；陈野预约 409 `LISTING_NOT_AVAILABLE` 且状态仍 removed；林晓自行下架 403 `ADMIN_ONLY` 且第二条仍 available | 陈野 | `tests/listing-confirm-remove.test.ts:112`；抽验单 `docs/iter-04/spot-check-2026-12-28-011219-jv39.md`；变异 `canRemove` 管理员判断取反后 AC-4.3 红 | 通过 | 简阳（组内交叉） |

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | 3 条 AC 全部通过；`remove-listing.ts` 条件更新的 `status: In(['available','reserved'])` 在接口层已有前置状态判断，删除该条件的变异当前未被 AC 抓到，记入残余风险并转第 5 轮观察 | — | 记入 `evidence.md` §5 与 `retro.md` 下轮候选 |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（3/3）
- [x] 每条证据指向真实文件 / 命令输出
- [x] `node tools/ac-coverage.mjs --iter 4` 全绿（无豁免）
- [x] 负责人列两人都有（简阳 1 条、陈野 2 条）

## 教师怎么用

- 本轮抽验单抽到 AC-4.3（分支）；教师可另行指定 AC-4.2：把 `src/domain/rules.ts` 中 `canConfirm` 的 `listing.buyerId !== actorId` 改成 `===` 后跑 `tests/listing-confirm-remove.test.ts`，应看到 AC-4.1/4.2 红；还原后绿。
- 本表“通过”仅指 3 条 AC 的自动断言通过；真实跨组互验与教师现场签字见 `peer-review.md` 待签栏。
