# 验收记录 · 第 3 轮

## 第 3 轮（2026-12-28）

| 验收标准 | 判定条件（抄闸门 A1 一句话） | 负责人 | 证据（测试文件 / 命令输出 / 提交） | 判定 | 验收员 |
|---|---|---|---|---|---|
| AC-3.1 | 陈野预约林晓在售闲置返回 200、reserved、buyerId=2、reservedAt 非空；公开列表 total=0，all 列表可见 | 简阳 | `tests/listing-reserve.test.ts:53`；`docs/iter-03/evidence.md` | 通过 | 陈野（组内交叉） |
| AC-3.2 | 林晓预约自己商品返回 403 `CANNOT_RESERVE_OWN`，状态仍 available、buyerId=null，公开列表仍可见 | 陈野 | `tests/listing-reserve.test.ts:77`；`docs/iter-03/evidence.md` | 通过 | 简阳（组内交叉） |
| AC-3.3 | 陈野与周宁并发预约恰为 [200, 409]，冲突码 `LISTING_NOT_AVAILABLE`，库中仅 1 条记录且买家为成功者 | 简阳 | `tests/listing-reserve.test.ts:93`；抽验单 `docs/iter-03/spot-check-2026-12-28-010812-bqxm.md`；变异证据去除条件后 `[200,200]` | 通过 | 陈野（组内交叉） |

---

## 未通过 / 阻断项

| 验收标准 | 为什么未通过 | 属阻断吗 | 处置（修 / 记入 retro 下轮候选） |
|---|---|---|---|
| 无 | 3 条通过；发现并修复“单进程 Promise.all 不交错导致并发变异未被抓到”的测试弱点，见 `retro.md` | — | 已在 `reserveListing` 条件更新前让出事件循环并用变异证实 |

---

## 本轮覆盖自检

- [x] 闸门 A 区每条 AC 都出现在本表（3/3）
- [x] 每条证据指向真实文件 / 命令输出
- [x] `node tools/ac-coverage.mjs --iter 3` 全绿（无豁免）
- [x] 负责人列两人都有（简阳 2 条、陈野 1 条）

## 教师怎么用

- 本轮抽验单抽到 AC-3.2（异常）；教师可另行指定 AC-3.3：改 `src/use-cases/reserve-listing.ts:25` 删除 `status: 'available'` 后跑 `tests/listing-reserve.test.ts`，应看到 `[200, 200]` 红；还原后绿。
- 本表“通过”仅指 3 条 AC 的自动断言通过；真实跨组互验与教师现场签字见 `peer-review.md` 待签栏。
