# 拾卷 SHIJUAN BOOKS · 二手书交易平台

《软件开发项目实训》第 03 组项目 · 作者：简阳 唐浩泉

面向大众的二手书交易平台：浏览选书、沟通确认、下单履约、评价售后的完整闭环。

- 前端：React 19 + Vite 8 + lucide-react
- 后端：Express 5 + Node.js 22 内置 `node:sqlite`（SQLite 数据文件 `data/shijuan.db`）
- 交付文档：`docs/`（选题说明、需求文档 PRD、整体迭代计划、盘问记录、iter-01..05 验收记录、答辩材料与证据日志）

## 运行

```bash
npm install        # 依赖已随仓库工作区提供（node_modules/ 不入库），一般无需重装
npm run db:reset   # 重置演示数据（清掉上次演示残余的测试书/订单）
npm start          # 启动单端口服务：http://<SJ_HOST>:3000/（默认 SJ_HOST=172.30.41.78）
```

- 换地址或端口：`SJ_HOST=127.0.0.1 SJ_PORT=3000 npm start`
- 开发模式：`npm run dev`（Vite 开发服务器）、`npm run dev:server`（后端热重载）、`npm run build`（构建到 `dist/`）
- 演示账号（密码均为 `123456`）：买家 `buyer@shijuan.cn`，卖家 `seller@shijuan.cn` / `seller2@shijuan.cn`

## 回归与验收测试

先启动服务，再在另一个终端运行（`SJ_BASE` 指向服务地址）：

```bash
SJ_BASE=http://<SJ_HOST>:3000 node tests/acceptance.mjs        # 全量 HTTP 回归
SJ_BASE=http://<SJ_HOST>:3000 node --test tests/acceptance.test.js   # 按 AC 逐条验收
```

回归会修改演示数据，跑完执行 `npm run db:reset` 还原。

## 目录

| 路径 | 说明 |
|---|---|
| `src/`、`public/`、`index.html`、`vite.config.js` | React 前端（页面、组件、样式、接口封装） |
| `server/` | Express 服务：`routes/`（auth / books / trade / chat）、`db.js`、`seed-data.js`、`covers.js` |
| `tests/` | `acceptance.mjs` 回归脚本与 `acceptance.test.js` 验收测试 |
| `docs/` | 课程交付文档：`选题说明.md`、`需求文档.md`（PRD）、`整体迭代计划.md`、`grill/`、`iter-01..05/`、`defense/`、`evidence/`、`trace/` |
| `data/` | 运行时数据（SQLite 与上传图片，已被 `.gitignore` 忽略） |
| `tools/`、`templates/`、`.pi/prompts/` | 课程门禁脚本、模板与 Pi 斜杠命令（`/topic` `/needs` `/tdd` `/gate` `/approve` `/done`） |
| `.github/workflows/pi-agent.yml` | PR 触发的 Pi Agent 审查工作流 |
| `agent-notes.md` | 两人逐轮自述（每轮三行，带证据） |
| `《软件开发项目实训》实训报告.docx` | 实训报告定稿 |
