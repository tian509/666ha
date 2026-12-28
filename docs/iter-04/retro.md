# retro.md · 第 4 轮复盘

## 第 4 轮（2026-12-28）

- **卡在哪 / 怎么解**：确认与下架两条路由挂载后，把 `canConfirm` 的买家判断取反时 AC-4.2 不是返回 200 而是 409——因为条件更新 `WHERE buyerId=actor.id` 没有命中行，`affected=0` 回退到 `INVALID_STATE`。这说明“领域规则判断”和“条件更新兜底”是两道独立的闸；为了让 403 与 409 的语义各自准确，保留 `canConfirm` 先给 `NOT_BUYER`，条件更新只对真正的并发竞态返回 `INVALID_STATE`。（证据：`src/domain/rules.ts` 的 `canConfirm`、`docs/iter-04/evidence.md` §4）
- **代价**：`removeListing` 条件更新的 `status: In(['available','reserved'])` 变异存活，未被现有 AC 抓到；没有为它单独加接口级测试，只在单测覆盖 `canRemove` 对 `sold/removed` 的拒绝，留下一条残余风险转第 5 轮。
- **下轮候选**：AC-5.1 取消预约（买卖双方可取消、恢复 available、清空 buyerId/reservedAt）、AC-5.2 管理员下架已预约→买家确认被拒且仍 removed、AC-5.3 文件库跨重启保持；顺带用 `removeListing` 的单测补上 sold 状态守卫。（已写入 `docs/整体迭代计划.md` 第 5 轮）
