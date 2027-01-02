# docs/trace

本目录存放 5 轮 coding 轨迹 `iter-01.jsonl … iter-05.jsonl`（每行一条 JSON 事件，带哈希链，`h = sha256(prev + stable(event)).slice(0,16)`）。

- `system / verify`：`harness/bin/ac-coverage.mjs --iter N` 每次检查写入一条。
- `agent / verify | tool`：`harness/bin/trace-log.mjs` 按 2026-12-30 实际运行（回归、变异、node:test）补记。
- 链校验：`harness/lib/trace.mjs` 的 `readTrace`；运行记录见 `docs/evidence/quality-20261230.log`。
