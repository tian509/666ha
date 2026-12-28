# 闲置集市 · 校园二手交易平台

《软件开发项目实训》第 03 组项目（简阳、陈野）。技术栈：TypeScript + Node 22 + Fastify 5 + Zod 4 + Vitest 4 + TypeORM 0.3 + better-sqlite3；包管理 pnpm 12。

## 一键运行

```bash
pnpm install
pnpm start                # 默认 http://127.0.0.1:3000，数据库 data/idle-market.sqlite
# 可选：PORT=3117 DATABASE_PATH=data/demo.sqlite pnpm start
```

启动后浏览器打开 `http://127.0.0.1:3000/`：顶部下拉框选择预置身份（游客 / 林晓 / 陈野 / 周宁 / 平台管理员），即可发布、检索、预约、确认收货、取消预约、管理员下架。接口说明见下方“HTTP 接口”。

## 校验与测试

```bash
pnpm verify     # tsc --noEmit && tsc --noEmit --noUnusedLocals --noUnusedParameters && vitest run
```

当前结果：10 个测试文件、38 条测试全部通过；15 条验收标准（AC-1.1～AC-5.3）均在 `tests/` 有对应 `@ac` 验收测试。

## 预置身份

| ID | 姓名 | 角色 |
|---|---|---|
| 1 | 林晓 | 学生 |
| 2 | 陈野 | 学生 |
| 3 | 周宁 | 学生 |
| 4 | 平台管理员 | 管理员 |

身份通过请求头 `x-user-id: <ID>` 传递，前端页面用下拉框选择。

## HTTP 接口

| 方法 | 路径 | 说明 | 主要错误码 |
|---|---|---|---|
| GET | `/` | 同源最小前端页面（`public/index.html`） | — |
| GET | `/api/health` | 健康检查 | — |
| GET | `/api/users` | 预置用户列表 | — |
| POST | `/api/listings` | 发布闲置（标题 2–40、描述 2–500、价格 0.01–99999.99 两位小数、分类、成色；每人活跃发布 ≤5） | 401 / 422 / 409 `LISTING_QUOTA_EXCEEDED` |
| GET | `/api/listings` | 检索：`q`、`category`、`status`（available/reserved/sold/all，默认 available；`all` 对管理员含 removed）、`page`（默认 1）、`pageSize`（默认 10，最大 50） | 401（带了无效身份）/ 422 |
| POST | `/api/listings/:id/reserve` | 预约在售闲置（不能预约自己的；并发只成功一人） | 403 `CANNOT_RESERVE_OWN` / 404 / 409 `LISTING_NOT_AVAILABLE` |
| POST | `/api/listings/:id/confirm` | 预约买家确认收货 → `sold` | 403 `NOT_BUYER` / 404 / 409 `INVALID_STATE` |
| POST | `/api/listings/:id/cancel` | 买卖双方取消预约 → `available`，清空买家与预约时间 | 403 `NOT_PARTY` / 404 / 409 `INVALID_STATE` |
| POST | `/api/listings/:id/remove` | 管理员下架在售或已预约商品 → `removed` | 403 `ADMIN_ONLY` / 404 / 409 `INVALID_STATE` |
| GET | `/api/stats` | 闲置总数（演示用） | — |

## 分层结构

```text
public/index.html          最小同源前端（无构建步骤）
src/entities/              TypeORM 实体（表结构唯一真源）：User、Listing
src/domain/                Zod schema 与纯规则（errors / rules / schemas / query），不碰 IO
src/use-cases/             用例编排：create / search / reserve / confirm / cancel / remove / listing-view
src/infra/                 DataSource 工厂（createDataSource）与种子用户（seedDemoUsers）
src/app.ts                 Fastify 组装、路由、错误映射
src/server.ts              启动入口（PORT、DATABASE_PATH）
tests/                     验收测试（每文件 3 条 @ac）与 tests/unit 纯规则单测
tools/                     课程门禁脚本（approve / gate-check / plan-check / ac-coverage / spot-check / trace-log 等）
docs/                      选题说明、盘问记录、PRD、迭代计划、各轮过程文档、轨迹与答辩材料
```

## 文档索引

- 选题与需求：`docs/选题说明.md`、`docs/grill/`、`docs/需求文档.md`、`docs/整体迭代计划.md`
- 五轮迭代过程（`docs/iter-01`～`docs/iter-05`）：`gate.md`（签字）、`evidence.md`（红/绿/变异）、`acceptance-record.md`、`peer-review.md`、`retro.md`、`spot-check-*.md`
- 轨迹与自述：`docs/trace/iter-1..5.jsonl`、`docs/trace/学情分析.md`、`docs/trace/报告素材.md`、`agent-notes.md`
- 答辩：`docs/defense/demo-script.md`、`docs/defense/code-map.md`、`docs/defense/group-03-packet.md`
- 实训报告：`《软件开发项目实训》实训报告.docx`
