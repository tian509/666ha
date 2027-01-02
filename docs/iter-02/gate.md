# 迭代 2 · 判据闸门

---

## A · AI 起草（学生只读，不许替它写）

### A0 本轮取自哪些用户故事

- **US-2（开通书摊与发布图书）** → 本轮取 AC-2.1（正常主路径）、AC-2.2（非法字段异常）、AC-2.3（越权编辑异常）
- 编号照抄 `docs/需求文档.md` §6.2，未新增、未改号。

### A1 判据（一个场景一段）

#### AC-2.1　开通书摊并发布图书

- **类型**：正常
- **Given**：买家 `buyer@shijuan.cn` 已登录且 `can_sell=0`；`categories` 表中存在分类 `文学小说`；请求体含合法书名、作者、分类、品相"九成新"、售价 20、库存 2、运费 0、介绍 10 字以上
- **When**：先提交 `POST /api/me/seller` 开通书摊，再提交 `POST /api/books`
- **Then**：开通返回 200 且 `user.canSell=true`、`user.role=both`；发布返回 201 且 `book.id>0`、`book.status=on_sale`；随后 `GET /api/books?q=<书名>` 的 `total≥1` 且结果含该 `book.id`
- **级别**：L2
- **测试**：`tests/acceptance.test.js:59`

#### AC-2.2　非法字段发布被拒

- **类型**：异常
- **Given**：已开通书摊的卖家 `seller@shijuan.cn` 已登录
- **When**：分别提交 6 个非法请求：① 书名为空白；② 售价为 0；③ 介绍只有 3 个字；④ 图片地址为 `javascript:alert(1)`；⑤ 品相填"九成"；⑥ 库存填 1.5。每次除被改字段外其余字段合法
- **Then**：6 次均返回 400；每次之后 `GET /api/me/books` 的条数不变（库中无新增行），且失败请求不消耗上传/不产生封面
- **级别**：L3
- **测试**：`tests/acceptance.test.js:67`

#### AC-2.3　越权编辑他人图书被拒

- **类型**：异常
- **Given**：卖家乙 `seller2@shijuan.cn` 有一本在售图书 `book1`；另有两位非本人账号已登录：未开通书摊的买家 `buyer@shijuan.cn`、另一卖家 `seller3@shijuan.cn`
- **When**：买家提交 `PATCH /api/books/<book1.id>`（改售价 0.01），卖家 3 提交 `PATCH /api/books/<book1.id>`（改售价 0.01）
- **Then**：两次都返回 403；`book1` 的售价、品相、库存与修改前完全一致
- **级别**：L2
- **测试**：`tests/acceptance.test.js:78`

### A2 本轮不做什么

| 砍掉的 | 谁的什么需求这轮没被满足 |
|---|---|
| US-3/4 检索与加购（AC-3.1–4.1） | 买家只能看默认列表，不能按关键词+分类找书、不能加购，第 3 轮补 |
| US-5/6 会话与拆单支付（AC-5.1–6.1） | 有书可看但不能问卖家、不能下单，第 4 轮补 |
| US-7 履约售后（AC-7.1–7.3） | 发布之后没有交易过程，第 5 轮补 |
| AC-8.2 下架/重上架、AC-9.1 实拍图上传 | 平台已实现，但按计划不排课程验收（`docs/整体迭代计划.md` §3），本轮不为其出验收证据 |

### A2b 新增场景申请（默认留空）

| 想补的情况 | 为什么 PRD 当时没想到 | 建议编号 | 学生确认（是/否） |
|---|---|---|---|
| 无 | AC-2.2 已用"多请求逐个拒绝"覆盖空书名/零价/非法品相/非法库存，未发现需新增编号的情况 | — | — |

### A3 反向验证（变异）

- 把 `server/routes/auth.js:127` 的 `if (!current.can_sell)` 开通逻辑改成空操作，买家的 `canSell` 保持 `false`，**AC-2.1 应变异红**（`tests/acceptance.test.js:61` 断言 `开通书摊 → 200 且 canSell=true role=both`）。
- 把 `server/routes/books.js:358` 的 `price <= 0` 改成 `price < 0`，售价 0 变成合法，**AC-2.2 应变异红**（`tests/acceptance.test.js:70` 断言 `售价为 0 → 400`）。
- 把 `server/routes/books.js:359` 的 `Number.isInteger(stock)` 判断去掉（只留 `stock < 1`），库存 1.5 通过校验，**AC-2.2 应变异红**（`tests/acceptance.test.js:74` 断言 `非法库存 → 400`）。
- 把 `server/routes/books.js:406` 的 `if (existingRow.seller_id !== req.user.id) throw ...` 删掉，卖家甲能改卖家乙的书，**AC-2.3 应变异红**（`tests/acceptance.test.js:80`、`tests/acceptance.test.js:81` 断言 `非本人编辑图书 → 403`、`他人编辑图书 → 403`）。

---

## B · 学生审核（AI 不许填这一区）

### B1 逐条批注（改过的写段式，没改的写一行）

#### B-AC-2.2　非法字段发布被拒

- **判断**：改
- **我改了什么**：把 When 从"提交空白书名、售价 0、库存 1.5、品相不在五档"细化为 6 个独立请求（补了"介绍过短"与"非法图片地址"），Then 增加"每次失败后库中条数不变"
- **为什么**：AI 起草时容易把多个非法字段塞进同一个请求——那样一次只暴露第一个错误，其余校验即使漏了也不会红；拆成逐个请求才能一条条验到

#### B-AC-2.3　越权编辑他人图书被拒

- **判断**：改
- **我改了什么**：Then 从"返回 403"加严为"返回 403 且以卖家乙身份重读 `book1` 内容与修改前完全一致"
- **为什么**：越权请求被拒但字段已被写入（先 UPDATE 后鉴权）是典型的"看着拒了、其实脏了"，必须回读验证

- B-AC-2.1 已核对，无改动（09:40）

### B2 本轮我的判断

- **AI 最可能脑补的一处是**：给发布接口加 PRD 里没有的字段（如"是否包邮"开关、"ISBN"必填、"成色评分"）或把库存上限写成 999。A1 只出现 PRD 与 `PRD §4.3` 已列字段（书名/作者/出版社/年份/分类/品相/品相说明/介绍/原价/售价/运费/库存/城市/图片），库存边界照 §4.3 的 1–99。
- **我特意加严的一条是**：AC-2.1 要求"先 `POST /api/me/seller` 再发布"两步成对并在同一轮验，而不是允许注册时直接选卖家绕开"开通书摊"；本以为注册成卖家就能发书，实际发现 `can_sell` 才是权限唯一来源，于是把 When 固定为"先开通、再发布"，Then 同时断言 `user.role=both`。

**本轮新增实体 / 字段核对**：

| 新增的实体类 / 字段 | 被哪条 `AC-n.m` 逼出来 | 唯一约束用什么装饰器 / 删除关联 | 谁可改 |
|---|---|---|---|
| Book：id、title、author、publisher、publish_year、category_id、condition、condition_note、description、original_price、price、stock、shipping_fee、city、images、cover_image、status、seller_id、created_at、updated_at | AC-2.1（发布合法图书，字段齐全且在售）；AC-2.2（每个非法字段一一对应一条校验）；AC-2.3（归属 seller_id 才能判越权） | 主键 id；`category_id REFERENCES categories(id)`；无唯一约束（同一卖家可发同名书）；无删除接口、无级联 | 发布者本人可改（`PATCH /api/books/:id`）；其他人 403 |
| Book.images / cover_image | AC-2.2（非法图片地址被拒） | 存 JSON 字符串；`images ≤5`、路径须匹配 `^/uploads/[a-f0-9]{16,64}\.(jpg\|jpeg\|png\|webp\|gif)$`；无实拍图时取自动书封 `/api/covers/auto.svg` | 发布者本人 |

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
