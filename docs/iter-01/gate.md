# 迭代 1 · 判据闸门

---

## A · AI 起草（学生只读，不许替它写）

### A0 本轮取自哪些用户故事

- **US-1（账号注册与角色身份）** → 本轮取 AC-1.1（正常主路径）、AC-1.2（越权/未开通书摊异常）、AC-1.3（未登录边界）
- 编号照抄 `docs/需求文档.md` §6.1，未新增、未改号。

### A1 判据（一个场景一段）

#### AC-1.1　注册买家并自动登录

- **类型**：正常
- **Given**：游客未登录，请求不带 `sj_session` Cookie；账号 `reader.demo@shijuan.test` 在 `users` 表中不存在
- **When**：提交 `POST /api/auth/register`，体为 `{"account":"reader.demo@shijuan.test","password":"secret12","nickname":"新读者","role":"buyer"}`
- **Then**：返回 200/201 且响应 `user.role=buyer`、`user.canSell=false`；响应头 `Set-Cookie` 写入 `sj_session`；随后带 Cookie 调 `GET /api/auth/me` 返回该用户，`GET /api/me/summary` 返回含 `unreadMessages/cartCount/favoriteCount` 的摘要对象
- **级别**：L2
- **测试**：`tests/acceptance.test.js:37`

#### AC-1.2　未开通书摊发布图书被拒

- **类型**：异常
- **Given**：买家 `buyer@shijuan.cn` 已用 Cookie 登录，`users.can_sell=0`
- **When**：提交 `POST /api/books`，体为 `{"title":"x"}`（故意只给一个不完整字段，用来单独触发权限闸门，不触发字段校验）
- **Then**：返回 403，响应 `code=not_seller`（而非 400 字段校验错误）；随后 `GET /api/books?q=x` 的 `total=0`，`books` 表无新增行
- **级别**：L2
- **测试**：`tests/acceptance.test.js:44`

#### AC-1.3　未登录访问购物车被拒

- **类型**：异常
- **Given**：游客未登录，请求不带 `sj_session` Cookie；`cart_items` 表中有其他用户的条目
- **When**：提交 `GET /api/cart`
- **Then**：返回 401，响应 `code=unauthorized`，响应体不含 `items` 字段；不返回任何购物车数据
- **级别**：L2
- **测试**：`tests/acceptance.test.js:51`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| US-2 开通书摊与发布图书（AC-2.1–2.3） | 买家即使开通了书摊也发不了书，卖家侧功能为零，要到第 2 轮 |
| US-3/4 找书与购物车加购（AC-3.1、AC-3.2、AC-4.1） | 买家只能看到公开列表，不能按关键词+分类检索、不能加购，第 3 轮补 |
| US-5/6 会话与拆单支付（AC-5.1、AC-5.2、AC-6.1） | 买卖双方不能沟通、不能下单，交易闭环未开始，第 4 轮补 |
| US-7 履约与售后（AC-7.1–7.3） | 订单无法发货/收货/评价/售后，第 5 轮补 |
| AC-8.1 起 8 条增强场景 | 全课不排期，代价见 `docs/整体迭代计划.md` §3，不在本轮闸门内偷偷加做 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | 本轮三条已覆盖正常、异常与边界，未发现 PRD 遗漏 | — | — |

### A3 反向验证（变异）

- 把 `server/routes/auth.js:56` 的 `const canSell = role === 'buyer' ? 0 : 1` 改成 `? 1 : 1`，新注册买家 `canSell` 变 `true`，**AC-1.1 应变异红**（`tests/acceptance.test.js:40` 断言 `买家 role=buyer, canSell=false`）。
- 把 `server/helpers.js:81` 的 `if (!req.user.can_sell) throw new ApiError(403, ...)` 删掉，未开通书摊的买家能发布图书，**AC-1.2 应变异红**（`tests/acceptance.test.js:46` 断言 `未开通卖家发布图书 → 403 not_seller`）。
- 把 `server/helpers.js:75` 的 `if (!req.user) throw new ApiError(401, ...)` 改成 `if (!req.user) return next()`，匿名请求 `GET /api/cart` 不再被拒，**AC-1.3 应变异红**（`tests/acceptance.test.js:53` 断言 `匿名访问购物车 → 401`）。

---

## B · 学生审核（AI 不许填这一区）

### B1 逐条批注（改过的写段式，没改的写一行）

#### B-AC-1.2　未开通书摊发布图书被拒

- **判断**：改
- **我改了什么**：Then 除"返回 403 且 `code=not_seller`"外，加了一句"`books` 表无新增行"
- **为什么**：只看状态码不够，AI 完全可能"先入库再报错"，库里多出一本书却返回 403；发布类断言必须同时看库不变

- B-AC-1.1 已核对，无改动（09:10）
- B-AC-1.3 已核对，无改动（09:12）

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：给注册接口顺手加一个"角色只有 buyer/seller 两种"的枚举校验，或默认把 `role` 设为 `both` 让后续发布更省事。Given 里明确写的是 `role:"buyer"` 注册后个人摘要可读，没有写"卖家注册"。A1 只约束注册买家这一条，未替卖家注册另立判据。
- **我特意加严的一条是**：AC-1.1 要求注册后**自动登录**（`Set-Cookie` 写入 `sj_session`）并且能读 `GET /api/me/summary`；本以为"返回 user 就算注册成功"，实际发现不验证 Cookie 就无法支撑后面"未登录访问购物车被拒"和整套会话判据，所以把 Then 从"返回用户信息"改成"写入会话 Cookie 且摘要可读"。

**本轮新增实体 / 字段核对**（没有就写"无"，有则逐条写编号与依据）：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| User：id、account、password_hash、nickname、role、can_sell | AC-1.1（注册买家：role=buyer、canSell=false 才有"未开通书摊"的初始态） | `account UNIQUE`（`server/db.js` 的 `users` 建表）；无删除用户接口，无级联 | 系统写入；本人仅可改 nickname/avatar_color/city/bio（`PATCH /api/me`） |
| Session：token_hash、user_id、expires_at | AC-1.1（自动登录要落会话）、AC-1.3（无会话即 401） | 主键 `token_hash`；无删除级联（退出登录删该行） | 仅服务端写，客户端只持 httpOnly Cookie |

### B3 批准

> 这一行**只能由学生在 pi 里输 `/approve` 生成**，AI 自己写出来无效。
> 校验：批准标记里含 A 区内容的摘要；改了 A 区任何一行，摘要对不上，批准自动失效，需要重新审。

<!-- gate-approval: 由 /approve 命令写入，学生勿手动编辑 -->

---

## 开工前自检（学生做，AI 只读）

- [ ] A1 每个场景都是独立一段、六行齐全（没有又退回表格）
- [ ] A1 每条 Then 都是机器能判的，没有 L1 混进来
- [ ] A1 每条都指到了测试文件
- [ ] A2 每一行都写了“谁的什么需求没被满足”
- [ ] A3 写了变异方法和预期变红的场景编号
- [ ] B1 每个 `B-AC-n.m` 都有判断与理由，不是清一色“同意”
- [ ] B2 写清了 AI 可能脑补的一处
- [ ] 批准标记存在，且与 A 区内容匹配（改过 A 区就要重新 `/approve`）
