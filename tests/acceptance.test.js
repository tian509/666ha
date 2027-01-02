// 验收测试（Node 原生测试运行器 node:test）
// 一条 AC 一个 test；每个 test 复用同一次 HTTP 回归运行（tests/acceptance.mjs），
// 断言本 AC 对应的断言标签在输出中为 ok。运行前先启动服务：
//   SJ_HOST=<ip> npm start
//   SJ_BASE=http://<ip>:3000 node --test tests/acceptance.test.js
// 回归会修改演示数据，跑完请执行 `npm run db:reset` 还原。

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = process.env.SJ_BASE || 'http://172.30.41.78:3000';

let out = '';
let status = null;

before(() => {
  const r = spawnSync(process.execPath, [path.join(here, 'acceptance.mjs')], {
    env: { ...process.env, SJ_BASE: base },
    encoding: 'utf8',
    timeout: 150000,
  });
  status = r.status;
  out = `${r.stdout || ''}\n${r.stderr || ''}`;
});

function expectOk(label) {
  const okLine = out.split('\n').find((l) => l.trim() === `ok  ${label}`);
  assert.ok(okLine, `断言未通过或未执行：${label}（${base}）`);
  assert.ok(!/^FAIL/m.test(out), `回归存在失败项：${label}`);
}

// @ac AC-1.1 注册买家并自动登录
test('AC-1.1 注册买家并自动登录', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('注册买家 200/201');
  expectOk('买家 role=buyer, canSell=false');
});

// @ac AC-1.2 未开通书摊发布图书被拒
test('AC-1.2 未开通书摊发布图书被拒', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('未开通卖家发布图书 → 403 not_seller');
  expectOk('未开通卖家访问卖家统计 → 403');
});

// @ac AC-1.3 未登录访问购物车被拒
test('AC-1.3 未登录访问购物车被拒', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('匿名访问购物车 → 401');
  expectOk('匿名访问订单 → 401');
  expectOk('匿名改资料 → 401');
});

// @ac AC-2.1 开通书摊并发布图书
test('AC-2.1 开通书摊并发布图书', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('开通书摊 → 200 且 canSell=true role=both');
  expectOk('发布图书（实拍图）201');
  expectOk('封面=首张实拍图 & 状态 on_sale');
});

// @ac AC-2.2 非法字段发布被拒
test('AC-2.2 非法字段发布被拒', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('空书名 → 400');
  expectOk('售价为 0 → 400');
  expectOk('介绍过短 → 400');
  expectOk('非法图片地址 → 400');
  expectOk('非法品相 → 400');
  expectOk('非法库存 → 400');
});

// @ac AC-2.3 越权编辑他人图书被拒
test('AC-2.3 越权编辑他人图书被拒', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('非本人编辑图书 → 403');
  expectOk('他人编辑图书 → 403');
  expectOk('非卖家下架 → 403');
});

// @ac AC-3.1 关键词与分类组合检索
test('AC-3.1 关键词与分类组合检索', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('关键词搜索命中 4 本测试书');
  expectOk('按分类筛选仅剩 2 本');
  expectOk('价格升序排序正确');
  expectOk('价格降序排序正确');
});

// @ac AC-3.2 无匹配搜索返回空列表
test('AC-3.2 无匹配搜索返回空列表', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('无结果搜索 total=0');
});

// @ac AC-4.1 加购累加与库存拦截
test('AC-4.1 加购累加与库存拦截', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('加入购物车 201');
  expectOk('重复加购累加成功');
  expectOk('累加超库存 → 409');
  expectOk('购物车 2 行，book1 数量 2');
  expectOk('修改数量超库存 → 409');
});

// @ac AC-5.1 发起会话与未读已读
test('AC-5.1 发起会话与未读已读', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('买家发起会话 201');
  expectOk('同一书同一买家复用会话');
  expectOk('买家发消息 201');
  expectOk('卖家会话列表含该会话且未读 1');
  expectOk('卖家标记已读 200');
  expectOk('已读后未读为 0');
});

// @ac AC-5.2 非参与方读取会话被拒
test('AC-5.2 非参与方读取会话被拒', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('第三方读取会话 → 403');
  expectOk('第三方发消息 → 403');
  expectOk('匿名读取会话 → 401');
});

// @ac AC-6.1 多卖家购物车拆单并支付
test('AC-6.1 多卖家购物车拆单并支付', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('预览拆为 2 个卖家分组');
  expectOk('预览金额：货款 85 运费 14 合计 99');
  expectOk('分组运费取同卖家最高');
  expectOk('提交订单 201 拆成 2 单');
  expectOk('订单金额/运费归属正确');
  expectOk('下单后购物车清空');
  expectOk('book1 售罄（stock 0 / sold）');
  expectOk('支付订单 A 成功');
  expectOk('订单 A → pending_shipment 且有 paidAt/alipay');
});

// @ac AC-7.1 卖家发货与买家确认收货
test('AC-7.1 卖家发货与买家确认收货', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('买家发货 → 403');
  expectOk('非本单卖家发货 → 403');
  expectOk('卖家发货 200');
  expectOk('订单 A → shipped 且有物流信息');
  expectOk('重复发货 → 400');
  expectOk('未发货订单确认收货 → 400');
  expectOk('卖家确认收货 → 403');
  expectOk('买家确认收货 200');
  expectOk('订单 A → completed');
});

// @ac AC-7.2 评价一单一评
test('AC-7.2 评价一单一评', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('评分越界 → 400');
  expectOk('评价内容过短 → 400');
  expectOk('卖家评价 → 403');
  expectOk('评价成功 201 且标签最多 4 个');
  expectOk('重复评价 → 409');
});

// @ac AC-7.3 售后同意后订单退款并回补库存
test('AC-7.3 售后同意后订单退款并回补库存', () => {
  assert.equal(status, 0, '回归脚本退出码 ' + String(status));
  expectOk('申请售后 201 pending');
  expectOk('卖家拒绝售后 200 rejected');
  expectOk('拒绝后可再次申请售后 201');
  expectOk('卖家同意售后 200 approved');
  expectOk('同意后订单 → refunded 且有 refundedAt');
  expectOk('退款后 book1 库存回补 2 且恢复 on_sale');
  expectOk('退款回补后重新可被搜索到');
  expectOk('已退款订单再申请售后被拒（400/409）');
});

