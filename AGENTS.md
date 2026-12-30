# AGENTS.md — 闲置集市（校园二手交易平台）

> Pi 在该项目下自动加载，无需 trust。只写 Pi 自己读文档查不到的约定。

## 项目一句话

面向在校学生的校园二手交易平台（闲置集市）：发布闲置物品、检索、预约、确认收货与管理员下架。

## 命令

- 安装依赖：`pnpm install`
- 运行测试：`pnpm test`（Vitest 全量）
- 构建 / 启动：`pnpm start`（开发热重载 `pnpm dev`）
- 代码检查（lint / typecheck）：`pnpm check`（类型检查）、`pnpm lint`（未使用符号检查）、`pnpm verify`（check + lint + test，提交前必跑）

## 约定

- 包管理器：只允许使用 pnpm
- 测试框架：Vitest，新测试放在 `tests/`
- 分支与提交：conventional commits；禁止直接 push `main`，经 PR + CI 合入
- 禁止事项：不要提交 `.env`、`*.key` 或任何密钥；不要把个人数据/密钥写进仓库

## 文档位置

- 领域词汇表 / 决策记录：`docs/`
- Spec 与 tickets 的去向：`docs/` 下按迭代归档（具体目录约定在首轮 `/topic`、`/needs` 后补全）

## 环境

- Node 版本：≥ 22.19（当前开发机 v22.24.0）
- 需要的环境变量（只写名字，不写值）：`API_BASE_URL`、`API_KEY`（仅模型调用/CI 使用，不进仓库）
