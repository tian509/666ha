# 代码地图 · 第 03 组 · 拾卷 SHIJUAN BOOKS

> 用途：答辩时用一张图回答"代码怎么分层、每轮加了哪些实体、表从哪来、配置改哪里、最容易坏在哪"。
> 事实基线：`server/` 11 文件 2,792 行、`src/` 16 页面 + 4 组件 + 5 模块 9,7xx 行（合计 `src`+`server`+`tests` 41 文件 12,948 行），`tests/acceptance.mjs` 1 个回归脚本 225 处 `check(`（224 项断言 + 1 个定义）；`tests/acceptance.test.js` 15 个 `node:test` 用例（一条 AC 一个，带 `@ac` 标记）。

## 1 一张图：目录分层

```text
2026-12-28-21-16-10/
├─ index.html                 Vite 入口（SPA 单页）
├─ vite.config.js             开发/预览服务：host=HOTSPOT_HOST、/api 与 /uploads 代理
├─ package.json               scripts: start / dev / build / db:reset
├─ server/                    ── 后端：单端口 Express 5 + 内置 node:sqlite ──
│  ├─ index.js                入口：托管 dist、挂 /api、/uploads 静态、SPA 回退、监听 HOTSPOT_HOST:PORT
│  ├─ network.js              唯一网络配置源（HOTSPOT_HOST / PORT / DEV_PORT / PREVIEW_PORT / PUBLIC_ORIGIN）
│  ├─ db.js                   建库建表（13 张表 DDL + 索引）、tx() 事务包装、nowIso()、ROOT/DATA/UPLOAD 目录
│  ├─ security.js             scrypt 密码哈希、随机 id、session token 生成与 sha256
│  ├─ helpers.js              attachUser / requireAuth / requireSeller / 参数校验 / 金额与分页小工具
│  ├─ covers.js               自动书封 SVG 生成（/api/covers/auto.svg）
│  ├─ chat-service.js         会话与系统消息的公共逻辑（下单/发货/售后写系统消息）
│  ├─ seed-data.js            演示数据：8 用户、8 分类、31 本书、6 历史订单、5 会话、35 消息
│  ├─ reset.js                db:reset：DROP 全部表 + 清 sqlite_sequence 后重新播种（服务运行中也可重置）
│  └─ routes/
│     ├─ auth.js   (139)      注册/登录/退出/me/改资料/改密/开通书摊/摘要
│     ├─ books.js  (501)      meta/home/categories/covers/books 列表与详情/卖家页/发布/编辑/上下架/上传
│     ├─ trade.js  (686)      收藏、购物车、地址、结算预览、下单、支付、订单、发货、收货、评价、售后
│     └─ chat.js   (143)      会话列表/发起会话/消息列表/发消息/标记已读
├─ src/                       ── 前端：React 19 + Vite 8 + react-router-dom 7 ──
│  ├─ main.jsx / App.jsx      路由表（16 个页面 + 404）与路由守卫
│  ├─ api.js                  唯一请求封装：相对路径 /api/... + credentials:'include'
│  ├─ store.jsx / hooks.js    登录态、摘要、Toast、轮询等全局状态
│  ├─ pages/                  16 个页面（见 §5 关键文件）
│  ├─ components/             Layout（顶栏/底栏/抽屉）、BookCard、Ui（按钮/输入/空态/徽标）、modals
│  └─ index.css               约 1,400 行样式 + 4 档响应式断点（含 390×844 手机）
├─ data/                      SQLite 文件 shijuan.db(+wal/shm) 与 uploads/ 实拍图
├─ dist/                      最新构建产物（由 server/index.js 直接托管）
├─ tests/acceptance.mjs       224 项 HTTP 回归（Node 原生 fetch，无第三方测试框架）
├─ tests/acceptance.test.js   15 个 node:test 用例（一条 AC 一个，挂 @ac 与断言标签）
├─ docs/                      课程交付物（grill / iter-01..05 / evidence / defense / trace）
└─ agent-notes.md             两人逐轮自述（简阳 唐浩泉）
```

**三层职责与关注点分离**：

| 层 | 文件 | 负责 | 不负责 |
|---|---|---|---|
| 接入层（HTTP） | `server/routes/*.js` + `helpers.js` 中间件 | 鉴权（`requireAuth`/`requireSeller`）、入参校验、状态码与错误码、响应装饰（`isSeller/isBuyer/favorited`） | 不直接拼跨表业务、不自己开事务 |
| 领域/服务层 | `db.js` 的 `tx()`、`trade.js` 的 `resolveCheckout/restoreOrderStock`、`chat-service.js` | 拆单与运费、库存扣减/回补、订单状态机、系统消息 | 不感知 HTTP（除抛 `ApiError`） |
| 数据层 | `server/db.js`（13 张表 + 索引 + `DatabaseSync`） | 表结构、唯一约束、索引、WAL | 不做业务判断（除 CHECK/UNIQUE 兜底） |

## 2 逐轮增量清单（本轮"新增了什么"，对应闸门 A0）

| 迭代 | 主功能 | 新增/使用的表（实体） | 对应 AC | 关键入口 |
|---|---|---|---|---|
| 1 | 账号与权限 | `users`、`sessions` | AC-1.1–1.3 | `POST /api/auth/register`、`POST /api/me/seller`、`GET /api/cart`(401) |
| 2 | 书摊与发布 | `books`、`categories`（读） | AC-2.1–2.3 | `POST /api/books`、`PATCH /api/books/:id`、`POST /api/books/:id/off-shelf|relist` |
| 3 | 找书与加购 | `cart_items`、`books`（查询） | AC-3.1–4.1 | `GET /api/books`、`POST /api/cart`、`PATCH /api/cart/:id` |
| 4 | 会话与拆单支付 | `conversations`、`messages`、`orders`、`order_items`、`addresses` | AC-5.1–6.1 | `POST /api/conversations`、`POST /api/orders/preview`、`POST /api/orders`、`POST /api/orders/pay` |
| 5 | 履约、评价、售后 | `reviews`、`after_sales`、`orders` 的状态列与时间列 | AC-7.1–7.3 | `POST /api/orders/:id/ship|confirm|review`、`POST /api/orders/:id/after-sales`、`POST /api/after-sales/:id/resolve` |
| 不排期（既有） | 收藏、上传、下架、改密 | `favorites`、`uploads/`、`addresses`、`sessions` | AC-8.1–11.2 | 见 `docs/整体迭代计划.md` §3 |

## 3 表结构（自动生成的 Schema，13 张，取自 `data/shijuan.db` 的 `sqlite_master`，与 `server/db.js` 的 `SCHEMA` 常量一致）

| # | 表 | 关键列 | 约束 / 索引 | 谁可写 |
|---|---|---|---|---|
| 1 | `users` | id, account, password_hash, nickname, role, can_sell, avatar_color, city, bio, created_at, updated_at | `account UNIQUE COLLATE NOCASE`；`CHECK(role IN ('buyer','seller','both'))` | 注册写入；本人经 `PATCH /api/me` 改昵称等；`can_sell` 只经 `POST /api/me/seller` |
| 2 | `sessions` | token_hash(PK), user_id, expires_at, created_at | FK `user_id`；`idx_sessions_user` | 登录/退出；改密删除其它会话 |
| 3 | `categories` | id, name, slug, tagline, tone, sort_order | `name UNIQUE`、`slug UNIQUE` | 种子数据，无写接口 |
| 4 | `books` | id, seller_id, title, author, publisher, publish_year, category_id, condition, condition_note, description, original_price, price, stock, shipping_fee, cover_image, images, cover_theme, cover_style, city, status, created_at, updated_at | `CHECK(condition IN (五档))`；`CHECK(status IN ('on_sale','sold','off_shelf'))`；FK seller/category；`idx_books_status(status,created_at)`、`idx_books_seller`、`idx_books_category` | 发布者本人（`seller_id` 校验，`books.js:406/452/462`）；库存与状态由下单/回补改 |
| 5 | `favorites` | user_id, book_id, created_at | `PRIMARY KEY(user_id, book_id)`；FK 双向 ON DELETE CASCADE | 本人 |
| 6 | `cart_items` | id, user_id, book_id, quantity, created_at, updated_at | `UNIQUE(user_id, book_id)`；FK 双向 CASCADE | 本人 |
| 7 | `addresses` | id, user_id, name, phone, region, detail, is_default, created_at | FK user；默认地址唯一性由 `trade.js` 事务内先清后设保证 | 本人 |
| 8 | `conversations` | id, book_id, buyer_id, seller_id, created_at, updated_at | `UNIQUE(book_id, buyer_id, seller_id)`；`idx_conversations_buyer/seller` | 参与者创建（`chat.js` 复用同一行） |
| 9 | `messages` | id, conversation_id, sender_id, type, content, created_at, read_at | `CHECK(type IN ('text','system'))`；FK conversation CASCADE；`idx_messages_conv(conversation_id,id)` | 会话双方发 `text`；`system` 由服务端写（不计未读） |
| 10 | `orders` | id, order_no, buyer_id, seller_id, status, goods_amount, shipping_fee, total_amount, receiver_*, buyer_note, payment_method, paid_at, shipped_at, completed_at, cancelled_at, refunded_at, tracking_company, tracking_no, created_at | `order_no UNIQUE`；`CHECK(status IN ('pending_payment','pending_shipment','shipped','completed','cancelled','refunded'))`；`idx_orders_buyer(buyer_id,created_at)`、`idx_orders_seller` | 服务端按状态机改；买家只能 pay/cancel/confirm/申请售后，卖家只能 ship/resolve |
| 11 | `order_items` | id, order_id, book_id, title, author, cover_image, condition, price, quantity, shipping_fee | FK order CASCADE；`idx_order_items_order` | 下单时一次性写入（书籍快照），之后不可改 |
| 12 | `reviews` | id, order_id, book_id, buyer_id, seller_id, rating, content, tags, created_at | `order_id UNIQUE`（一单一评的存储层兜底）；`CHECK(rating BETWEEN 1 AND 5)`；`idx_reviews_book/seller` | 仅该订单买家创建一次 |
| 13 | `after_sales` | id, order_id, buyer_id, seller_id, type, reason, description, status, reply, created_at, resolved_at | `CHECK(type IN ('refund','return_refund'))`、`CHECK(status IN ('pending','approved','rejected'))`；`idx_after_sales_order/seller`；**"同订单仅一条 pending/approved"只在代码层查，无数据库约束** | 买家申请；该订单卖家 `resolve` |

> 完整建表语句在 `server/db.js:53–235`（`SCHEMA` 常量），可用 `sqlite3 data/shijuan.db ".schema"` 或 `SELECT sql FROM sqlite_master` 复核。

## 4 配置说明（改哪里、影响什么）

| 配置 | 位置 | 当前值 | 影响 | 怎么改 |
|---|---|---|---|---|
| 监听/访问主机 | `server/network.js:4` `HOTSPOT_HOST = process.env.SJ_HOST \|\| '172.30.41.78'` | 当前热点 IP `172.30.41.78`，运行时可用 `SJ_HOST` 覆盖 | `app.listen(PORT, HOTSPOT_HOST)`、Vite `host/allowedHosts`、`/api` 代理目标 `PUBLIC_ORIGIN` | 改 `network.js` 一处，或用 `SJ_HOST=<ip> npm start` |
| 端口 | `server/network.js:5` `PORT`（或 `SJ_PORT`），默认 3000 | 3000（`PORT`/`SJ_PORT` 可覆盖）；`DEV_PORT=5173`、`PREVIEW_PORT=4173` | 后端与 Vite 代理都指向它 | 同上 |
| `PUBLIC_ORIGIN` | `server/network.js:9` | `http://<HOTSPOT_HOST>:<PORT>` | 前端 dev 代理与绝对地址拼接 | 自动派生，无需手改 |
| 数据库文件 | `server/db.js` 的 `DB_PATH`（`data/shijuan.db`） | 本地文件 + WAL | 全部业务数据 | 备份/迁移改 `DATA_DIR` |
| 上传目录与上限 | `server/db.js` `UPLOAD_DIR`；`server/routes/books.js:482/488/491` | 最多 5 张、base64 ≤6.5M 字符、解码后 ≤4.5MB、仅 jpg/png/gif/webp | 实拍图 | 改常量即可 |
| 验收基地址 | `tests/acceptance.mjs:5`、`tests/acceptance.test.js:15` `SJ_BASE` | 默认 `http://172.30.41.78:3000` | 回归打向哪台服务 | `SJ_BASE=http://<ip>:<port> node --test tests/acceptance.test.js` |
| 演示数据 | `server/seed-data.js`；`npm run db:reset` | 8 用户 / 8 分类 / 31 本书 / 6 历史订单 + 1 待发货 | 演示与回归的初始状态 | 改 seed 后 `db:reset` |

## 5 关键文件说明（答辩时会被指到的几处）

| 文件:行 | 是什么 | 为什么关键 |
|---|---|---|
| `server/network.js:4–9` | 唯一网络配置源 | 换热点 IP 只改这一处（桌面副本即这么来） |
| `server/db.js:33–42` | `tx(fn)`：`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` | 所有写库存、拆单、售后都在事务里；抛错即整体回滚 |
| `server/helpers.js:74–82` | `requireAuth`(401)、`requireSeller`(403 `not_seller`) | 权限边界的唯一入口，路由最前 |
| `server/routes/auth.js:139` 文件 | 注册默认 `canSell = role==='buyer' ? 0 : 1`（`:56`）、开通书摊（`:127`） | `can_sell` 是"能不能发书"的唯一开关（变异 M1 打这里） |
| `server/routes/books.js:120–126` | 列表固定 `status='on_sale' AND stock>0` + `escapeLike` | 下架/售罄书绝不进公开列表 |
| `server/routes/books.js:345–366` | `normalizeBookInput` 全部字段校验 | AC-2.2 的 6 条 400 都来自这里 |
| `server/routes/books.js:406` | `existingRow.seller_id !== req.user.id` → 403 | 越权编辑的唯一闸口（变异 M2） |
| `server/routes/trade.js:255–272` | `resolveCheckout`：按卖家分组、组内运费 `Math.max`（`:268`）、汇总 `shippingTotal` | 拆单与运费口径的唯一实现，预览/下单共用 |
| `server/routes/trade.js:305–335` | 下单事务：二次校验库存（`:308–314`）、写 `orders`/`order_items`、扣 `stock`（`:333`）、售罄置 `sold`（`:335`）、清购物车 | 并发超卖的最后一道防线 |
| `server/routes/trade.js:466–480` | `restoreOrderStock`：库存加回 + `sold → on_sale`（`:471`） | 取消未付款单与售后同意共用；只加库存不改状态会"补了也搜不到"（变异 M5） |
| `server/routes/trade.js:359–388` | 支付：仅本人（`:368`）、幂等（已支付不再计入 `paidIds`） | 重复支付不扣两次 |
| `server/routes/trade.js:551` | 重复评价 409（+ `reviews.order_id UNIQUE` 兜底） | 一单一评（变异 M6 显示兜底变 500） |
| `server/routes/trade.js:655–668` | 售后同意：`approved` → 订单 `refunded` → `restoreOrderStock` | 状态与库存必须同事务成对 |
| `server/routes/chat.js:11` | 会话参与方校验 403 | 读写两条路径共用（变异 M4） |
| `src/api.js` | 所有请求走相对 `/api` + `credentials:'include'` | 同源 Cookie 会话，换端口/换 IP 不用改前端 |
| `tests/acceptance.mjs` | 224 项断言，按 16 个节组织 | 回归底稿 |
| `tests/acceptance.test.js` | 15 个 `node:test` 用例，一 AC 一用例 | 闸门 A1「测试」栏指向的验收测试文件 |

## 6 哪里最容易坏（按风险排序）

1. **库存并发**：`trade.js:308–314` 的二次校验只在事务内串行化（`BEGIN IMMEDIATE`），没有行锁以外的并发测试；两连接同时下单最后一本的行为**未实测**。
2. **金额口径（预览 vs 下单）**：预览用购物车快照、下单用当前库价重算（`:305–335`），中间卖家改价会出现"预览 66、下单 67"；现有断言只覆盖同价场景。
3. **售后唯一性**：`after_sales` 无"同订单仅一条 pending/approved"的数据库约束，只有 `trade.js` 查询；并发两次申请理论上可绕过。
4. **错误码语义**：`ApiError` 的 `code` 字段多数是通用 `error`（除 `unauthorized`/`not_seller`），"状态冲突 409 / 参数非法 400"靠各路由手写，重复下架用 400、超库存用 409。
5. **PRD 与脚本数值口径**：AC-6.1（PRD 88/20 vs 脚本 66/33、99）、AC-3.1/3.2 示例词（"孤独/钢琴谱" vs `REGTEST/zzzz`）未统一；答辩按 `docs/iter-04/evidence.md` 的脚本实际数值回答（规则一致、示例数值不同）。
6. **图片上传与本地磁盘**：`uploads/` 只在本地，未接对象存储；发布时图片路径正则 `^/uploads/[a-f0-9]{16,64}\.(jpg|jpeg|png|webp|gif)$`（`books.js:364–366`）是唯一防线。
