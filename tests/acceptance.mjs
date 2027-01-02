// 端到端 API 回归脚本（仅用于开发期验证，运行后请 npm run db:reset 恢复演示数据）
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.SJ_BASE || 'http://172.30.41.78:3000'
const UPLOAD_DIR = path.resolve('data/uploads')
let pass = 0
const failures = []

function check(name, cond, extra) {
  if (cond) {
    pass++
    console.log('  ok  ' + name)
  } else {
    failures.push(name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 300) : ''))
    console.log('FAIL  ' + name + (extra !== undefined ? ' :: ' + String(extra).slice(0, 300) : ''))
  }
}

class Client {
  constructor(name) {
    this.name = name
    this.cookie = ''
  }
  async req(method, p, body) {
    const headers = {}
    if (this.cookie) headers.cookie = this.cookie
    if (body !== undefined) headers['content-type'] = 'application/json'
    const res = await fetch(BASE + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
    for (const c of cookies) {
      const kv = c.split(';')[0]
      if (kv.startsWith('sj_session=')) this.cookie = kv
    }
    const text = await res.text()
    let data = null
    try { data = text ? JSON.parse(text) : null } catch { data = text }
    return { status: res.status, data, text, headers: res.headers }
  }
  get(p) { return this.req('GET', p) }
  post(p, b) { return this.req('POST', p, b ?? {}) }
  patch(p, b) { return this.req('PATCH', p, b ?? {}) }
  del(p) { return this.req('DELETE', p) }
}

async function ensureAccount(client, account, nickname, role, password) {
  let r = await client.post('/api/auth/register', { account, nickname, password, role })
  if (r.status === 409) r = await client.post('/api/auth/login', { account, password })
  return r
}

const uploadedFiles = []

async function main() {
  const buyer = new Client('buyer')
  const buyer2 = new Client('buyer2')
  const seller2 = new Client('seller2')
  const seller3 = new Client('seller3')
  const anon = new Client('anon')

  const PASSWORD = 'Test1234'

  // ============ 1. 注册 / 登录 / 权限 ============
  console.log('\n[1] 注册登录与角色权限')
  let r = await ensureAccount(buyer, 'reg.buyer@shijuan.test', '回归买家', 'buyer', PASSWORD)
  check('注册买家 200/201', [200, 201].includes(r.status), r.text)
  check('买家 role=buyer, canSell=false', r.data.user.role === 'buyer' && r.data.user.canSell === false, JSON.stringify(r.data.user))
  const buyerId = r.data.user.id

  r = await buyer.post('/api/books', { title: 'x' })
  check('未开通卖家发布图书 → 403 not_seller', r.status === 403 && r.data.code === 'not_seller', r.text)
  r = await buyer.get('/api/seller/stats')
  check('未开通卖家访问卖家统计 → 403', r.status === 403, r.text)

  r = await buyer.post('/api/me/seller')
  check('开通书摊 → 200 且 canSell=true role=both', r.status === 200 && r.data.user.canSell === true && r.data.user.role === 'both', r.text)

  r = await ensureAccount(seller2, 'reg.seller2@shijuan.test', '回归卖家甲', 'seller', PASSWORD)
  check('注册卖家甲 role=seller canSell=true', [200, 201].includes(r.status) && r.data.user.role === 'seller' && r.data.user.canSell === true, r.text)
  const seller2Id = r.data.user.id

  r = await ensureAccount(seller3, 'reg.seller3@shijuan.test', '回归卖家乙', 'both', PASSWORD)
  check('注册卖家乙 role=both', [200, 201].includes(r.status) && r.data.user.role === 'both', r.text)
  const seller3Id = r.data.user.id

  r = await anon.post('/api/auth/register', { account: 'bad-account', nickname: '测试', password: '123456' })
  check('非法账号注册 → 400', r.status === 400, r.text)
  r = await anon.post('/api/auth/register', { account: 'reg.short@shijuan.test', nickname: '测试', password: '123' })
  check('密码过短注册 → 400', r.status === 400, r.text)
  r = await anon.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: 'wrong-pass' })
  check('错误密码登录 → 401', r.status === 401, r.text)
  r = await anon.get('/api/cart')
  check('匿名访问购物车 → 401', r.status === 401, r.text)
  r = await anon.get('/api/orders')
  check('匿名访问订单 → 401', r.status === 401, r.text)
  r = await anon.patch('/api/me', { nickname: 'hack' })
  check('匿名改资料 → 401', r.status === 401, r.text)
  r = await anon.get('/api/auth/me')
  check('匿名 auth/me → user=null', r.status === 200 && r.data.user === null, r.text)
  r = await anon.get('/api/not-exist')
  check('未知 API → 404 JSON', r.status === 404 && typeof r.data === 'object', r.text)
  r = await anon.get('/uploads/not-exist-file.png')
  check('不存在上传图 → 404 JSON', r.status === 404, r.text)

  // ============ 2. 分类与元信息 ============
  console.log('\n[2] 分类 / 元信息 / 自动书封')
  r = await anon.get('/api/categories')
  const cats = r.data.categories || []
  check('分类列表非空', Array.isArray(cats) && cats.length >= 6, r.text)
  const cat1 = cats[0]
  const cat2 = cats[1]
  r = await anon.get('/api/meta')
  check('meta 含 categories/conditions/themes/styles', r.status === 200 && Array.isArray(r.data.conditions) && Array.isArray(r.data.themes) && Array.isArray(r.data.styles), r.text)
  r = await anon.get('/api/covers/auto.svg?title=' + encodeURIComponent('回归测试之书') + '&author=' + encodeURIComponent('测试作者') + '&theme=navy&style=waves&publisher=' + encodeURIComponent('拾卷'))
  check('自动书封 SVG 200', r.status === 200 && /svg/.test(r.headers.get('content-type') || '') && r.text.includes('<svg'), r.text.slice(0, 80))
  r = await anon.get('/api/home')
  check('首页聚合接口 200', r.status === 200 && Array.isArray(r.data.featured) && r.data.stats && r.data.stats.listingCount > 0, r.text.slice(0, 200))

  // ============ 3. 图片上传 ============
  console.log('\n[3] 图片上传校验')
  const pngBytes = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('regress-png-payload-0123456789')])
  const dataUrl = 'data:image/png;base64,' + pngBytes.toString('base64')
  r = await seller2.post('/api/uploads', { images: [] })
  check('空上传 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/uploads', { images: ['data:image/png;base64,AAAA'] })
  check('无法识别的图片 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/uploads', { images: ['data:text/plain;base64,aGVsbG8='] })
  check('非图片 MIME → 400', r.status === 400, r.text)
  r = await seller2.post('/api/uploads', { images: [dataUrl] })
  check('上传 PNG 201 返回 /uploads/*.png', r.status === 201 && /^\/uploads\/[a-f0-9]{16,}\.png$/.test((r.data.urls || [])[0] || ''), r.text)
  const imgUrl = r.data.urls[0]
  uploadedFiles.push(imgUrl)
  const imgRes = await fetch(BASE + imgUrl)
  const imgBuf = Buffer.from(await imgRes.arrayBuffer())
  check('上传图片可访问且内容一致', imgRes.status === 200 && imgBuf.equals(pngBytes), imgBuf.length)

  // ============ 4. 发布 / 编辑 / 下架 / 上架 ============
  console.log('\n[4] 发布 / 编辑 / 下架 / 上架')
  const baseBook = {
    title: 'REGTEST 算法导论（第3版）', author: 'Thomas H. Cormen', publisher: '机械工业出版社', publishYear: 2013,
    categoryId: cat1.id, condition: '九成新', conditionNote: '书角略有磨损，内页干净', description: '这是一本用于端到端回归测试的二手书，内容完整无缺页，适合算法课程学习。',
    originalPrice: 128, price: 32.5, stock: 2, shippingFee: 6, city: '杭州', images: [imgUrl], coverTheme: 'forest', coverStyle: 'frame',
  }
  r = await seller2.post('/api/books', { ...baseBook, title: '' })
  check('空书名 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books', { ...baseBook, price: 0 })
  check('售价为 0 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books', { ...baseBook, description: '太短' })
  check('介绍过短 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books', { ...baseBook, images: ['http://evil.example/a.png'] })
  check('非法图片地址 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books', { ...baseBook, condition: '不存在品相' })
  check('非法品相 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books', { ...baseBook, stock: 1.5 })
  check('非法库存 → 400', r.status === 400, r.text)

  r = await seller2.post('/api/books', baseBook)
  check('发布图书（实拍图）201', r.status === 201 && r.data.book && r.data.book.id > 0, r.text)
  const book1 = r.data.book
  check('封面=首张实拍图 & 状态 on_sale', book1.coverImage === imgUrl && book1.status === 'on_sale' && book1.stock === 2, JSON.stringify({ c: book1.coverImage, s: book1.status, k: book1.stock }))

  r = await seller2.post('/api/books', {
    ...baseBook, title: 'REGTEST 自动书封测试', images: [], coverTheme: 'clay', coverStyle: 'geometry',
    categoryId: cat2.id, condition: '八成新', price: 18, stock: 1, shippingFee: 0,
  })
  check('发布图书（自动书封）201', r.status === 201, r.text)
  const book2 = r.data.book
  check('自动封面为 /api/covers/auto.svg', String(book2.coverImage).startsWith('/api/covers/auto.svg'), book2.coverImage)

  r = await seller3.post('/api/books', {
    ...baseBook, title: 'REGTEST 自动书封测试二', images: [], coverTheme: 'sage', coverStyle: 'arch',
    categoryId: cat2.id, condition: '七成新', price: 25, stock: 3, shippingFee: 8,
  })
  check('卖家乙发布图书 201', r.status === 201, r.text)
  const book3 = r.data.book

  r = await seller3.post('/api/books', {
    ...baseBook, title: 'REGTEST 待取消订单用书', images: [], coverTheme: 'ink', coverStyle: 'monogram',
    categoryId: cat1.id, condition: '全新', price: 12, stock: 2, shippingFee: 0,
  })
  check('卖家乙发布第二本书 201', r.status === 201, r.text)
  const book4 = r.data.book

  r = await buyer.patch('/api/books/' + book1.id, { price: 0.01 })
  check('非本人编辑图书 → 403', r.status === 403, r.text)
  r = await seller3.patch('/api/books/' + book1.id, { price: 0.01 })
  check('他人编辑图书 → 403', r.status === 403, r.text)
  r = await buyer.post('/api/books/' + book1.id + '/off-shelf')
  check('非卖家下架 → 403', r.status === 403, r.text)

  r = await seller2.patch('/api/books/' + book1.id, { price: 30, stock: 2, conditionNote: '已重新检查，品相良好' })
  check('编辑图书 200 且价格更新为 30', r.status === 200 && r.data.book.price === 30 && r.data.book.conditionNote === '已重新检查，品相良好', r.text)
  check('编辑未传字段保持不变', r.data.book.title === baseBook.title && r.data.book.images.length === 1 && r.data.book.images[0] === imgUrl, JSON.stringify(r.data.book.images))

  r = await seller2.post('/api/books/' + book1.id + '/off-shelf')
  check('下架 → off_shelf', r.status === 200 && r.data.book.status === 'off_shelf', r.text)
  r = await seller2.post('/api/books/' + book1.id + '/off-shelf')
  check('重复下架 → 400', r.status === 400, r.text)
  r = await seller2.post('/api/books/' + book1.id + '/relist')
  check('重新上架 → on_sale', r.status === 200 && r.data.book.status === 'on_sale', r.text)
  r = await seller2.post('/api/books/' + book1.id + '/relist')
  check('已上架再次上架 → 400', r.status === 400, r.text)

  r = await seller2.get('/api/me/books')
  check('我的图书列表含新发 2 本', r.status === 200 && r.data.items.filter((b) => [book1.id, book2.id].includes(b.id)).length === 2, r.text.slice(0, 200))
  r = await seller2.get('/api/seller/stats')
  check('卖家统计 200', r.status === 200 && r.data && typeof r.data === 'object', r.text.slice(0, 200))
  r = await anon.get('/api/sellers/' + seller2Id)
  check('卖家书摊页 200 且仅含在售书', r.status === 200 && r.data.seller.id === seller2Id && r.data.books.every((b) => b.status === 'on_sale') && r.data.books.some((b) => b.id === book1.id), r.text.slice(0, 200))

  // ============ 5. 浏览 / 搜索 / 筛选 / 分页 ============
  console.log('\n[5] 浏览 / 搜索 / 筛选 / 分页')
  r = await anon.get('/api/books?q=REGTEST')
  check('关键词搜索命中 4 本测试书', r.status === 200 && r.data.total === 4, `total=${r.data.total} ` + r.text.slice(0, 200))

  r = await anon.get('/api/books?q=REGTEST&sort=price_asc')
  const prices = (r.data.items || []).map((b) => b.price)
  check('价格升序排序正确', prices.length === 4 && prices.every((p, i) => i === 0 || prices[i - 1] <= p), JSON.stringify(prices))

  r = await anon.get('/api/books?q=REGTEST&sort=price_desc')
  const pricesDesc = (r.data.items || []).map((b) => b.price)
  check('价格降序排序正确', pricesDesc.length === 4 && pricesDesc.every((p, i) => i === 0 || pricesDesc[i - 1] >= p), JSON.stringify(pricesDesc))

  r = await anon.get('/api/books?q=REGTEST&condition=' + encodeURIComponent('九成新'))
  check('按品相筛选仅剩 1 本', r.data.total === 1 && r.data.items[0].id === book1.id, r.text.slice(0, 200))

  r = await anon.get('/api/books?q=REGTEST&category=' + cat2.slug)
  check('按分类筛选仅剩 2 本', r.data.total === 2 && r.data.items.every((b) => b.category.slug === cat2.slug), r.text.slice(0, 200))

  r = await anon.get('/api/books?q=REGTEST&minPrice=20&maxPrice=30')
  check('价格区间 20-30 命中 2 本（30 元与 25 元）', r.data.total === 2 && r.data.items.every((b) => b.price >= 20 && b.price <= 30) && r.data.items.some((b) => b.id === book3.id) && r.data.items.some((b) => b.id === book1.id), r.text.slice(0, 200))

  r = await anon.get('/api/books?q=REGTEST&freeShipping=1')
  check('包邮筛选 2 本', r.data.total === 2 && r.data.items.every((b) => b.shippingFee === 0), r.text.slice(0, 200))

  r = await anon.get('/api/books?q=REGTEST&limit=2&page=1')
  check('分页第 1 页 2 条 / totalPages=2', r.data.items.length === 2 && r.data.totalPages === 2 && r.data.total === 4, JSON.stringify({ l: r.data.items.length, tp: r.data.totalPages }))
  r = await anon.get('/api/books?q=REGTEST&limit=2&page=2')
  check('分页第 2 页 2 条且不重复', r.data.items.length === 2 && r.data.page === 2, JSON.stringify({ l: r.data.items.length, p: r.data.page }))

  r = await anon.get('/api/books?q=' + encodeURIComponent('不存在的关键词zzzz'))
  check('无结果搜索 total=0', r.status === 200 && r.data.total === 0 && r.data.items.length === 0, r.text.slice(0, 100))

  r = await anon.get('/api/books/' + book1.id)
  check('图书详情 200', r.status === 200 && r.data.book.id === book1.id && r.data.book.seller.id === seller2Id && r.data.book.images.length === 1, r.text.slice(0, 160))
  r = await anon.get('/api/books/999999')
  check('不存在图书详情 → 404', r.status === 404, r.text)

  // 下架后不可搜索/收藏/加购
  await seller2.post('/api/books/' + book2.id + '/off-shelf')
  r = await anon.get('/api/books?q=REGTEST')
  check('下架后搜索不出现在列表', r.data.total === 3 && !r.data.items.some((b) => b.id === book2.id), r.text.slice(0, 150))
  r = await buyer.post('/api/favorites', { bookId: book2.id })
  check('收藏下架图书 → 409', r.status === 409, r.text)
  r = await buyer.post('/api/cart', { bookId: book2.id, quantity: 1 })
  check('加购下架图书 → 409', r.status === 409, r.text)
  r = await buyer.post('/api/orders/preview', { source: 'buy', bookId: book2.id, quantity: 1 })
  check('结算预览下架图书 → 409', r.status === 409, r.text)
  r = await seller2.post('/api/books/' + book2.id + '/relist')
  check('重新上架 book2', r.status === 200 && r.data.book.status === 'on_sale', r.text)

  // ============ 6. 收藏 ============
  console.log('\n[6] 收藏')
  r = await buyer.post('/api/favorites', { bookId: book1.id })
  check('收藏 200', r.status === 200 && r.data.favorited === true, r.text)
  r = await buyer.get('/api/favorites')
  check('收藏列表含该书且 favorited=true', r.status === 200 && r.data.items.length === 1 && r.data.items[0].id === book1.id && r.data.items[0].favorited === true, r.text.slice(0, 200))
  r = await buyer.get('/api/books/' + book1.id)
  check('详情标记已收藏 favorited=true', r.data.book.favorited === true, JSON.stringify(r.data.book.favorited))
  r = await buyer.get('/api/me/summary')
  check('摘要 favoriteCount=1', r.data.summary.favoriteCount === 1, JSON.stringify(r.data.summary))
  r = await buyer.post('/api/favorites', { bookId: 999999 })
  check('收藏不存在图书 → 404', r.status === 404, r.text)
  r = await buyer.del('/api/favorites/' + book1.id)
  check('取消收藏 200', r.status === 200 && r.data.favorited === false, r.text)
  r = await buyer.get('/api/favorites')
  check('取消后收藏列表为空', r.data.items.length === 0, r.text.slice(0, 100))

  // ============ 7. 聊天 ============
  console.log('\n[7] 买卖双方聊天')
  r = await buyer.post('/api/conversations', { bookId: book1.id })
  check('买家发起会话 201', r.status === 201 && r.data.conversationId > 0, r.text)
  const convId = r.data.conversationId
  r = await buyer.post('/api/conversations', { bookId: book1.id })
  check('同一书同一买家复用会话', r.data.conversationId === convId, r.text)

  r = await buyer.post(`/api/conversations/${convId}/messages`, { content: '   ' })
  check('空消息 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/conversations/${convId}/messages`, { content: '字'.repeat(501) })
  check('超长消息 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/conversations/${convId}/messages`, { content: '你好，请问这本书里有笔记或划线吗？' })
  check('买家发消息 201', r.status === 201 && r.data.message.id > 0 && r.data.message.isMine === true, r.text)
  const msg1 = r.data.message.id

  r = await seller2.get('/api/conversations')
  const convRow = (r.data.items || []).find((c) => c.id === convId)
  check('卖家会话列表含该会话且未读 1', convRow && convRow.unreadCount === 1 && convRow.lastMessage.content.includes('笔记') && convRow.other.id === buyerId && convRow.iAmBuyer === false, JSON.stringify(convRow && { u: convRow.unreadCount, o: convRow.other?.id }))
  r = await seller2.get('/api/me/summary')
  check('卖家摘要 unreadMessages>=1', r.data.summary.unreadMessages >= 1, JSON.stringify(r.data.summary))

  r = await seller2.get(`/api/conversations/${convId}/messages`)
  check('卖家拉取消息 1 条且 isMine=false', r.status === 200 && r.data.messages.length === 1 && r.data.messages[0].id === msg1 && r.data.messages[0].isMine === false, r.text.slice(0, 200))
  r = await seller2.post(`/api/conversations/${convId}/read`)
  check('卖家标记已读 200', r.status === 200, r.text)
  r = await seller2.get('/api/conversations')
  check('已读后未读为 0', (r.data.items || []).find((c) => c.id === convId).unreadCount === 0, r.text.slice(0, 200))
  r = await seller2.get(`/api/conversations/${convId}/messages`)
  check('对方消息 readAt 已写入', r.data.messages[0].readAt !== null, JSON.stringify(r.data.messages[0].readAt))

  r = await seller2.post(`/api/conversations/${convId}/messages`, { content: '没有笔记，只有少量铅笔划线，已拍照放在详情里了。' })
  check('卖家回复 201', r.status === 201, r.text)
  const msg2 = r.data.message.id
  r = await buyer.get('/api/conversations')
  check('买家侧未读 1', (r.data.items || []).find((c) => c.id === convId).unreadCount === 1, r.text.slice(0, 200))
  r = await buyer.get(`/api/conversations/${convId}/messages?after=${msg1}`)
  check('增量拉取 only 新消息', r.data.messages.length === 1 && r.data.messages[0].id === msg2 && r.data.messages[0].isMine === false, r.text.slice(0, 200))
  r = await buyer.get(`/api/conversations/${convId}/messages?after=${msg2}`)
  check('无新消息返回空数组', r.data.messages.length === 0, r.text.slice(0, 100))
  r = await buyer.post(`/api/conversations/${convId}/read`)
  check('买家标记已读', r.status === 200, r.text)
  r = await buyer.get('/api/me/summary')
  check('买家摘要 unreadMessages=0', r.data.summary.unreadMessages === 0, JSON.stringify(r.data.summary))

  r = await seller3.get(`/api/conversations/${convId}/messages`)
  check('第三方读取会话 → 403', r.status === 403, r.text)
  r = await seller3.post(`/api/conversations/${convId}/messages`, { content: '偷听' })
  check('第三方发消息 → 403', r.status === 403, r.text)
  r = await anon.get(`/api/conversations/${convId}/messages`)
  check('匿名读取会话 → 401', r.status === 401, r.text)
  r = await seller2.post('/api/conversations', { bookId: book1.id })
  check('卖家对自己图书未指定买家 → 400', r.status === 400, r.text)
  r = await seller3.post('/api/conversations', { bookId: book3.id, buyerId: buyerId })
  check('卖家主动联系买家 201', r.status === 201, r.text)
  const conv2 = r.data.conversationId
  r = await seller3.post(`/api/conversations/${conv2}/messages`, { content: '书友你好，这本书还在的，需要的话可以直接下单。' })
  check('卖家主动发消息 201', r.status === 201, r.text)
  r = await buyer.get(`/api/conversations/${conv2}/messages`)
  check('买家可读到卖家主动消息', r.status === 200 && r.data.messages.length === 1 && r.data.conversation.iAmBuyer === true && r.data.conversation.canBuy === true, r.text.slice(0, 200))

  // ============ 8. 地址 ============
  console.log('\n[8] 收货地址')
  r = await buyer.post('/api/addresses', { name: '回归买家', phone: '12345', region: '浙江省 杭州市 西湖区', detail: '文一西路 100 号测试大厦 8 楼' })
  check('手机号错误 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/addresses', { name: '回归买家', phone: '13800138000', region: '浙江省 杭州市 西湖区', detail: '短' })
  check('详细地址过短 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/addresses', { name: '回归买家', phone: '13800138000', region: '浙江省 杭州市 西湖区', detail: '文一西路 100 号测试大厦 8 楼' })
  check('新增首个地址 201 且自动默认', r.status === 201 && r.data.address.isDefault === true, r.text)
  const addrA = r.data.address
  r = await buyer.post('/api/addresses', { name: '回归买家公司', phone: '13900139000', region: '上海市 上海市 浦东新区', detail: '张江路 88 号 B 座 3 层', isDefault: false })
  check('新增第二地址 201 非默认', r.status === 201 && r.data.address.isDefault === false, r.text)
  const addrB = r.data.address
  r = await buyer.patch('/api/addresses/' + addrB.id, { name: '回归买家公司（改）', phone: '13900139000', region: '上海市 上海市 浦东新区', detail: '张江路 88 号 B 座 5 层', isDefault: true })
  check('编辑并设为默认 200', r.status === 200 && r.data.address.isDefault === true && r.data.address.name === '回归买家公司（改）', r.text)
  r = await buyer.get('/api/addresses')
  check('默认地址唯一且为 B', r.data.items.length === 2 && r.data.items.filter((a) => a.isDefault).length === 1 && r.data.items[0].id === addrB.id, JSON.stringify(r.data.items.map((a) => [a.id, a.isDefault])))
  r = await seller2.patch('/api/addresses/' + addrB.id, { name: '越权' })
  check('他人编辑地址 → 404', r.status === 404, r.text)
  r = await buyer.post(`/api/addresses/${addrA.id}/default`)
  check('切换默认地址到 A', r.status === 200, r.text)
  r = await buyer.get('/api/addresses')
  check('默认地址变为 A', r.data.items.filter((a) => a.isDefault).length === 1 && r.data.items.find((a) => a.isDefault).id === addrA.id, JSON.stringify(r.data.items.map((a) => [a.id, a.isDefault])))

  // ============ 9. 购物车 ============
  console.log('\n[9] 购物车')
  r = await buyer.post('/api/cart', { bookId: book1.id, quantity: 1 })
  check('加入购物车 201', r.status === 201, r.text)
  r = await buyer.post('/api/cart', { bookId: book1.id, quantity: 1 })
  check('重复加购累加成功', r.status === 201, r.text)
  r = await buyer.post('/api/cart', { bookId: book1.id, quantity: 1 })
  check('累加超库存 → 409', r.status === 409, r.text)
  r = await buyer.post('/api/cart', { bookId: book3.id, quantity: 1 })
  check('加购另一卖家图书 201', r.status === 201, r.text)
  let cart = (await buyer.get('/api/cart')).data.items
  check('购物车 2 行，book1 数量 2', cart.length === 2 && cart.find((c) => c.book.id === book1.id).quantity === 2 && cart.find((c) => c.book.id === book1.id).available === true, JSON.stringify(cart.map((c) => [c.book.id, c.quantity])))
  const cartRow1 = cart.find((c) => c.book.id === book1.id)
  const cartRow3 = cart.find((c) => c.book.id === book3.id)

  r = await buyer.patch('/api/cart/' + cartRow1.id, { quantity: 3 })
  check('修改数量超库存 → 409', r.status === 409, r.text)
  r = await buyer.patch('/api/cart/' + cartRow1.id, { quantity: 0 })
  check('数量 0 → 400', r.status === 400, r.text)
  r = await buyer.patch('/api/cart/' + cartRow1.id, { quantity: 1 })
  check('修改数量为 1 → 200', r.status === 200, r.text)
  r = await buyer.patch('/api/cart/' + cartRow1.id, { quantity: 2 })
  check('恢复数量为 2 → 200', r.status === 200, r.text)
  r = await seller2.post('/api/cart', { bookId: book1.id, quantity: 1 })
  check('加购自己发布的书 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/cart', { bookId: 999999, quantity: 1 })
  check('加购不存在图书 → 404', r.status === 404, r.text)
  r = await seller3.del('/api/cart/' + cartRow1.id)
  check('删除他人购物车条目 → 404', r.status === 404, r.text)
  r = await buyer.get('/api/me/summary')
  check('摘要 cartCount=3', r.data.summary.cartCount === 3, JSON.stringify(r.data.summary))

  // ============ 10. 结算预览与下单 ============
  console.log('\n[10] 结算预览与下单（多卖家拆单）')
  r = await buyer.post('/api/orders/preview', { source: 'cart' })
  const pv = r.data.preview
  check('预览拆为 2 个卖家分组', r.status === 200 && pv.groups.length === 2, r.text.slice(0, 300))
  check('预览金额：货款 85 运费 14 合计 99', pv.goodsTotal === 85 && pv.shippingTotal === 14 && pv.grandTotal === 99 && pv.itemCount === 3, JSON.stringify({ g: pv.goodsTotal, s: pv.shippingTotal, t: pv.grandTotal, c: pv.itemCount }))
  const g1 = pv.groups.find((g) => g.seller.id === seller2Id)
  const g2 = pv.groups.find((g) => g.seller.id === seller3Id)
  check('分组运费取同卖家最高', g1 && g1.shippingFee === 6 && g1.total === 66 && g2 && g2.shippingFee === 8 && g2.total === 33, JSON.stringify(pv.groups.map((g) => [g.seller.id, g.shippingFee, g.total])))

  r = await buyer.post('/api/orders/preview', { source: 'cart', cartItemIds: [cartRow1.id] })
  check('只结算部分购物车行', r.data.preview.groups.length === 1 && r.data.preview.itemCount === 2 && r.data.preview.grandTotal === 66, r.text.slice(0, 200))

  r = await buyer.post('/api/orders', { source: 'cart', addressId: 999999 })
  check('无有效收货地址 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/orders', { source: 'cart', addressId: addrA.id, note: '请尽快发货，谢谢', paymentMethod: 'wechat' })
  check('提交订单 201 拆成 2 单', r.status === 201 && r.data.orderIds.length === 2 && r.data.totalAmount === 99, r.text)
  const orderId1 = r.data.orderIds.find((id) => false) // placeholder, resolved below
  const ordA = r.data.orders.find((o) => o.sellerId === seller2Id)
  const ordB = r.data.orders.find((o) => o.sellerId === seller3Id)
  const orderA = ordA.id
  const orderB = ordB.id
  void orderId1
  check('订单金额/运费归属正确', ordA.goodsAmount === 60 && ordA.shippingFee === 6 && ordA.totalAmount === 66 && ordB.goodsAmount === 25 && ordB.shippingFee === 8 && ordB.totalAmount === 33, JSON.stringify([ordA, ordB]))

  r = await buyer.get('/api/cart')
  check('下单后购物车清空', r.data.items.length === 0, r.text.slice(0, 100))
  r = await seller2.get('/api/books/' + book1.id)
  check('book1 售罄（stock 0 / sold）', r.data.book.stock === 0 && r.data.book.status === 'sold', JSON.stringify({ s: r.data.book.stock, st: r.data.book.status }))
  r = await buyer.get('/api/books/' + book1.id)
  check('买家侧同样看到 sold 且不可购买', r.data.book.status === 'sold' && r.data.book.stock === 0, r.status)
  r = await seller3.get('/api/books/' + book3.id)
  check('book3 库存 3→2', r.data.book.stock === 2 && r.data.book.status === 'on_sale', JSON.stringify({ s: r.data.book.stock, st: r.data.book.status }))

  r = await buyer.get('/api/orders/' + orderA)
  check('订单详情：待付款 + 收货信息快照', r.status === 200 && r.data.order.status === 'pending_payment' && r.data.order.receiver.name === '回归买家' && r.data.order.receiver.phone === '13800138000' && r.data.order.buyerNote.includes('尽快发货') && r.data.order.items.length === 1 && r.data.order.items[0].quantity === 2, r.text.slice(0, 300))
  r = await seller2.get('/api/orders/' + orderA)
  check('卖家视角订单详情 isSeller=true', r.status === 200 && r.data.order.isSeller === true, r.text.slice(0, 120))
  r = await seller3.get('/api/orders/' + orderA)
  check('无关卖家查看订单 → 403', r.status === 403, r.text)
  r = await seller2.get('/api/orders?role=seller')
  check('卖家订单列表含新订单', r.status === 200 && r.data.orders.some((o) => o.id === orderA), r.text.slice(0, 150))
  r = await buyer.get('/api/orders')
  check('买家订单列表含 2 笔新订单', r.status === 200 && r.data.orders.filter((o) => [orderA, orderB].includes(o.id)).length === 2, r.text.slice(0, 150))

  // ============ 11. 取消订单 ============
  console.log('\n[11] 取消订单回补库存')
  r = await buyer.post('/api/orders', { source: 'buy', bookId: book4.id, quantity: 1, addressId: addrA.id, paymentMethod: 'alipay' })
  check('立即购买下单 201', r.status === 201 && r.data.orders.length === 1, r.text)
  const orderC = r.data.orderIds[0]
  r = await seller3.get('/api/books/' + book4.id)
  check('book4 库存 2→1', r.data.book.stock === 1, r.data.book.stock)
  r = await buyer.post(`/api/orders/${orderC}/after-sales`, { type: 'refund', reason: '不想要了' })
  check('未付款订单申请售后 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/orders/${orderC}/review`, { rating: 5, content: '还没收到货就评价' })
  check('未完成订单评价 → 400', r.status === 400, r.text)
  r = await seller2.post(`/api/orders/${orderC}/cancel`, {})
  check('非本人取消订单 → 403', r.status === 403, r.text)
  r = await buyer.post(`/api/orders/${orderC}/cancel`, { reason: '临时不需要了' })
  check('取消未付款订单 200', r.status === 200, r.text)
  r = await seller3.get('/api/books/' + book4.id)
  check('取消后 book4 库存回补为 2', r.data.book.stock === 2 && r.data.book.status === 'on_sale', JSON.stringify({ s: r.data.book.stock, st: r.data.book.status }))
  r = await buyer.get('/api/orders/' + orderC)
  check('订单状态 cancelled 且记录原因', r.data.order.status === 'cancelled' && r.data.order.cancelReason === '临时不需要了', r.text.slice(0, 200))
  r = await buyer.post(`/api/orders/${orderC}/cancel`, {})
  check('重复取消 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/orders/pay', { orderIds: [orderC], paymentMethod: 'wechat' })
  check('支付已取消订单 → 400', r.status === 400, r.text)
  r = await seller3.post(`/api/orders/${orderC}/ship`, { trackingCompany: '中通快递', trackingNo: 'ZT000000000' })
  check('已取消订单发货 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/orders', { source: 'buy', bookId: book4.id, quantity: 99, addressId: addrA.id })
  check('购买数量超库存 → 409', r.status === 409, r.text)
  r = await seller3.post('/api/orders', { source: 'buy', bookId: book3.id, quantity: 1, addressId: addrA.id })
  check('购买自己发布的书 → 400', r.status === 400, r.text)

  // ============ 12. 支付 ============
  console.log('\n[12] 支付（模拟）')
  r = await buyer.post('/api/orders/pay', { orderIds: [orderB], paymentMethod: 'wechat' })
  check('支付订单 B 成功', r.status === 200 && r.data.paidIds.includes(orderB), r.text)
  r = await buyer.post('/api/orders/pay', { orderIds: [orderB], paymentMethod: 'wechat' })
  check('重复支付订单 B 幂等（paidIds 为空）', r.status === 200 && r.data.paidIds.length === 0, r.text)
  r = await seller2.post('/api/orders/pay', { orderIds: [orderA] })
  check('非买家支付订单 → 403', r.status === 403, r.text)
  r = await buyer.post('/api/orders/pay', { orderIds: [], paymentMethod: 'wechat' })
  check('空订单支付 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/orders/pay', { orderIds: [orderA], paymentMethod: 'alipay' })
  check('支付订单 A 成功', r.status === 200 && r.data.paidIds.includes(orderA), r.text)
  r = await buyer.get('/api/orders/' + orderA)
  check('订单 A → pending_shipment 且有 paidAt/alipay', r.data.order.status === 'pending_shipment' && r.data.order.paidAt && r.data.order.paymentMethod === 'alipay', r.text.slice(0, 250))
  r = await buyer.post('/api/orders/pay', { orderIds: [orderA], paymentMethod: 'alipay' })
  check('重复支付幂等不报错', r.status === 200 && r.data.paidIds.length === 0, r.text)
  r = await seller2.get(`/api/conversations/${convId}/messages?after=${msg2}`)
  check('支付后写入系统消息', r.data.messages.some((m) => m.type === 'system' && m.content.includes('买家已付款')), r.text.slice(0, 300))
  r = await seller2.get('/api/me/summary')
  check('卖家摘要 sellerPendingCount>=1', r.data.summary.sellerPendingCount >= 1, JSON.stringify(r.data.summary))
  r = await buyer.post(`/api/orders/${orderA}/cancel`, {})
  check('已付款订单取消 → 400', r.status === 400, r.text)

  // ============ 13. 发货 / 确认收货 ============
  console.log('\n[13] 发货与确认收货')
  r = await buyer.post(`/api/orders/${orderA}/ship`, { trackingCompany: '中通快递', trackingNo: 'ZT1234567890' })
  check('买家发货 → 403', r.status === 403, r.text)
  r = await seller3.post(`/api/orders/${orderA}/ship`, { trackingCompany: '中通快递', trackingNo: 'ZT1234567890' })
  check('非本单卖家发货 → 403', r.status === 403, r.text)
  r = await seller2.post(`/api/orders/${orderA}/ship`, { trackingCompany: '中', trackingNo: 'ZT1234567890' })
  check('物流公司过短 → 400', r.status === 400, r.text)
  r = await seller2.post(`/api/orders/${orderA}/ship`, { trackingCompany: '中通快递', trackingNo: 'ZT1234567890' })
  check('卖家发货 200', r.status === 200, r.text)
  r = await buyer.get('/api/orders/' + orderA)
  check('订单 A → shipped 且有物流信息', r.data.order.status === 'shipped' && r.data.order.trackingCompany === '中通快递' && r.data.order.trackingNo === 'ZT1234567890' && r.data.order.shippedAt, r.text.slice(0, 250))
  r = await seller2.post(`/api/orders/${orderA}/ship`, { trackingCompany: '中通快递', trackingNo: 'ZT1234567890' })
  check('重复发货 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/orders/${orderB}/confirm`, {})
  check('未发货订单确认收货 → 400', r.status === 400, r.text)
  r = await seller2.post(`/api/orders/${orderA}/confirm`, {})
  check('卖家确认收货 → 403', r.status === 403, r.text)
  r = await buyer.post(`/api/orders/${orderA}/confirm`, {})
  check('买家确认收货 200', r.status === 200, r.text)
  r = await buyer.get('/api/orders/' + orderA)
  check('订单 A → completed', r.data.order.status === 'completed' && r.data.order.completedAt, r.text.slice(0, 200))

  // ============ 14. 评价 ============
  console.log('\n[14] 评价')
  r = await buyer.post(`/api/orders/${orderA}/review`, { rating: 6, content: '书很好' })
  check('评分越界 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/orders/${orderA}/review`, { rating: 5, content: '好' })
  check('评价内容过短 → 400', r.status === 400, r.text)
  r = await seller2.post(`/api/orders/${orderA}/review`, { rating: 5, content: '卖家不能评价' })
  check('卖家评价 → 403', r.status === 403, r.text)
  r = await buyer.post(`/api/orders/${orderA}/review`, { rating: 5, content: '书和描述一致，包装很仔细，卖家沟通也很及时！', tags: ['品相如新', '发货很快', '包装仔细', '描述相符', '多余标签5'] })
  check('评价成功 201 且标签最多 4 个', r.status === 201 && r.data.review.rating === 5 && r.data.review.tags.length === 4, r.text)
  r = await buyer.post(`/api/orders/${orderA}/review`, { rating: 4, content: '重复评价测试' })
  check('重复评价 → 409', r.status === 409, r.text)
  r = await anon.get('/api/sellers/' + seller2Id)
  check('卖家书摊展示该评价且均分 5', r.data.reviews.some((rv) => rv.content.includes('包装很仔细')) && r.data.seller.rating === 5 && r.data.seller.reviewCount === 1, JSON.stringify({ r: r.data.seller.rating, c: r.data.seller.reviewCount }))
  r = await anon.get('/api/books/' + book1.id)
  check('图书详情返回卖家评价/评分', r.status === 200 && Array.isArray(r.data.reviews), r.text.slice(0, 120))
  r = await buyer.get('/api/orders/' + orderA)
  check('订单详情带 review', r.data.order.review && r.data.order.review.rating === 5, JSON.stringify(r.data.order.review))

  // ============ 15. 售后 ============
  console.log('\n[15] 售后申请与处理')
  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'bad', reason: '包装破损' })
  check('非法售后类型 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'refund', reason: '' })
  check('缺少售后原因 → 400', r.status === 400, r.text)
  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'refund', reason: '与描述不符', description: '有几页缺页' })
  check('申请售后 201 pending', r.status === 201 && r.data.afterSale.status === 'pending', r.text)
  const as1 = r.data.afterSale.id
  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'return_refund', reason: '重复申请' })
  check('处理中重复申请 → 409', r.status === 409, r.text)
  r = await seller3.post(`/api/after-sales/${as1}/resolve`, { action: 'approve' })
  check('非本单卖家处理 → 403', r.status === 403, r.text)
  r = await seller2.post(`/api/after-sales/${as1}/resolve`, { action: 'maybe' })
  check('非法处理动作 → 400', r.status === 400, r.text)
  r = await seller2.get('/api/after-sales?role=seller')
  check('卖家售后列表含 pending 且带订单/买家信息', r.status === 200 && r.data.items.some((a) => a.id === as1 && a.status === 'pending' && a.order.id === orderA && a.buyer.id === buyerId && a.orderItems.length === 1), r.text.slice(0, 200))
  r = await seller2.post(`/api/after-sales/${as1}/resolve`, { action: 'reject', reply: '已确认收货且超过描述不符范围，暂不支持退款' })
  check('卖家拒绝售后 200 rejected', r.status === 200 && r.data.afterSale.status === 'rejected' && r.data.afterSale.reply.includes('暂不支持'), r.text)
  r = await buyer.get('/api/orders/' + orderA)
  check('拒绝后订单仍为 completed', r.data.order.status === 'completed' && r.data.order.afterSale.status === 'rejected', JSON.stringify({ s: r.data.order.status, a: r.data.order.afterSale && r.data.order.afterSale.status }))
  r = await seller2.post(`/api/after-sales/${as1}/resolve`, { action: 'reject' })
  check('已处理售后再次处理 → 400', r.status === 400, r.text)

  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'return_refund', reason: '卖家同意退货', description: '协商一致后退货退款' })
  check('拒绝后可再次申请售后 201', r.status === 201, r.text)
  const as2 = r.data.afterSale.id
  r = await seller2.post(`/api/after-sales/${as2}/resolve`, { action: 'approve', reply: '同意退货退款，请注意包装' })
  check('卖家同意售后 200 approved', r.status === 200 && r.data.afterSale.status === 'approved', r.text)
  r = await buyer.get('/api/orders/' + orderA)
  check('同意后订单 → refunded 且有 refundedAt', r.data.order.status === 'refunded' && r.data.order.refundedAt, JSON.stringify({ s: r.data.order.status, r: r.data.order.refundedAt }))
  r = await seller2.get('/api/books/' + book1.id)
  check('退款后 book1 库存回补 2 且恢复 on_sale', r.data.book.stock === 2 && r.data.book.status === 'on_sale', JSON.stringify({ s: r.data.book.stock, st: r.data.book.status }))
  r = await anon.get('/api/books?q=REGTEST')
  check('退款回补后重新可被搜索到', r.data.items.some((b) => b.id === book1.id), r.text.slice(0, 100))
  r = await buyer.get('/api/after-sales?role=buyer')
  check('买家售后列表含 2 条（rejected+approved）', r.status === 200 && r.data.items.filter((a) => a.orderId === orderA).length === 2, r.text.slice(0, 150))
  r = await buyer.post(`/api/orders/${orderA}/after-sales`, { type: 'refund', reason: '已退款再申请' })
  check('已退款订单再申请售后被拒（400/409）', [400, 409].includes(r.status), r.text)

  // 第二单（orderB，卖家乙）走一遍完整流程：发货→收货→售后同意
  r = await buyer.get('/api/orders/' + orderB)
  check('订单 B 已付款待发货', r.data.order.status === 'pending_shipment' && r.data.order.paymentMethod === 'wechat', r.text.slice(0, 200))
  r = await seller3.post(`/api/orders/${orderB}/ship`, { trackingCompany: '顺丰速运', trackingNo: 'SF9876543210' })
  check('卖家乙发货', r.status === 200, r.text)
  r = await buyer.post(`/api/orders/${orderB}/confirm`, {})
  check('确认收货订单 B', r.status === 200, r.text)
  r = await buyer.post(`/api/orders/${orderB}/after-sales`, { type: 'refund', reason: '书脊开裂', description: '收到后发现书脊开裂' })
  check('订单 B 申请售后 201', r.status === 201, r.text)
  const as3 = r.data.afterSale.id
  r = await seller3.post(`/api/after-sales/${as3}/resolve`, { action: 'approve' })
  check('卖家乙同意仅退款', r.status === 200 && r.data.afterSale.status === 'approved', r.text)
  r = await seller3.get('/api/books/' + book3.id)
  check('book3 库存 2→3 恢复', r.data.book.stock === 3 && r.data.book.status === 'on_sale', JSON.stringify({ s: r.data.book.stock, st: r.data.book.status }))
  r = await seller2.get('/api/after-sales?role=seller')
  check('无关卖家售后列表不含他人申请', !r.data.items.some((a) => a.id === as3), r.text.slice(0, 120))

  // ============ 16. 个人中心 ============
  console.log('\n[16] 个人资料 / 密码 / 摘要')
  r = await buyer.patch('/api/me', { nickname: 'a' })
  check('昵称过短 → 400', r.status === 400, r.text)
  r = await buyer.patch('/api/me', { avatarColor: 'red' })
  check('头像颜色非法 → 400', r.status === 400, r.text)
  r = await buyer.patch('/api/me', { bio: '字'.repeat(201) })
  check('简介超长 → 400', r.status === 400, r.text)
  r = await buyer.patch('/api/me', { nickname: '回归买家改名', bio: '喜欢在旧书里找批注', city: '苏州', avatarColor: '#3E5C76' })
  check('修改资料 200', r.status === 200 && r.data.user.nickname === '回归买家改名' && r.data.user.city === '苏州' && r.data.user.bio === '喜欢在旧书里找批注' && r.data.user.avatarColor === '#3E5C76', r.text)
  r = await buyer.get('/api/auth/me')
  check('auth/me 反映最新资料', r.data.user.nickname === '回归买家改名' && r.data.summary && typeof r.data.summary.buyerPendingCount === 'number', r.text.slice(0, 200))

  r = await buyer2.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: PASSWORD })
  check('第二客户端登录成功', r.status === 200 && buyer2.cookie !== '', r.text.slice(0, 80))
  r = await buyer.post('/api/me/password', { oldPassword: 'wrong-old', newPassword: 'NewPass1234' })
  check('旧密码错误 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/me/password', { oldPassword: PASSWORD, newPassword: '123' })
  check('新密码过短 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/me/password', { oldPassword: PASSWORD, newPassword: PASSWORD })
  check('新旧密码相同 → 400', r.status === 400, r.text)
  r = await buyer.post('/api/me/password', { oldPassword: PASSWORD, newPassword: 'NewPass1234' })
  check('修改密码 200', r.status === 200, r.text)
  r = await buyer.get('/api/auth/me')
  check('当前会话仍然有效', r.status === 200 && r.data.user && r.data.user.id === buyerId, r.text.slice(0, 120))
  r = await buyer2.get('/api/auth/me')
  check('其他会话已失效', r.status === 200 && r.data.user === null, r.text.slice(0, 120))
  r = await anon.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: PASSWORD })
  check('旧密码登录失败 → 401', r.status === 401, r.text)
  r = await anon.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: 'NewPass1234' })
  check('新密码登录成功', r.status === 200 && r.data.user.id === buyerId, r.text.slice(0, 120))

  r = await buyer.get('/api/me/summary')
  console.log('  [summary] ' + JSON.stringify(r.data.summary))
  check('摘要字段齐全', r.status === 200 && ['unreadMessages', 'cartCount', 'favoriteCount', 'buyerPendingCount', 'sellerPendingCount', 'pendingAfterSales'].every((k) => k in r.data.summary), JSON.stringify(r.data.summary))

  r = await buyer.post('/api/auth/logout')
  check('退出登录 200', r.status === 200, r.text)
  r = await buyer.get('/api/auth/me')
  check('退出后会话失效', r.data.user === null, r.text.slice(0, 100))
  r = await buyer.get('/api/cart')
  check('退出后访问受保护接口 → 401', r.status === 401, r.text)

  // 删除默认地址后自动转移默认
  r = await anon.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: 'NewPass1234' })
  buyer.cookie = ''
  const relogin = await buyer.post('/api/auth/login', { account: 'reg.buyer@shijuan.test', password: 'NewPass1234' })
  void r
  check('重新登录（写回 cookie）', relogin.status === 200, relogin.text.slice(0, 80))
  r = await buyer.post(`/api/addresses/${addrA.id}/default`)
  r = await buyer.del('/api/addresses/' + addrA.id)
  check('删除默认地址 200', r.status === 200, r.text)
  r = await buyer.get('/api/addresses')
  check('删除默认后剩余地址自动成为默认', r.data.items.length === 1 && r.data.items[0].id === addrB.id && r.data.items[0].isDefault === true, JSON.stringify(r.data.items))
  r = await buyer.del('/api/addresses/' + addrA.id)
  check('删除不存在地址 → 404', r.status === 404, r.text)
  r = await buyer.del('/api/addresses/' + addrB.id)
  check('删除最后一个地址 200', r.status === 200, r.text)
  r = await buyer.get('/api/addresses')
  check('地址列表为空', r.data.items.length === 0, r.text)
}

main()
  .catch((e) => {
    failures.push('脚本异常: ' + (e && e.stack ? e.stack : e))
    console.error('SCRIPT ERROR', e)
  })
  .finally(() => {
    for (const u of uploadedFiles) {
      try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(u))) } catch { /* ignore */ }
    }
    console.log(`\n===== 回归结果：通过 ${pass} 项，失败 ${failures.length} 项 =====`)
    if (failures.length) {
      for (const f of failures) console.log('  ✗ ' + f)
      process.exitCode = 1
    }
  })
