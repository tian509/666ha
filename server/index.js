import express from 'express'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { attachUser, ApiError } from './helpers.js'
import { UPLOAD_DIR, ROOT_DIR } from './db.js'
import { HOTSPOT_HOST, PORT, PUBLIC_ORIGIN } from './network.js'
import authRouter from './routes/auth.js'
import booksRouter from './routes/books.js'
import tradeRouter from './routes/trade.js'
import chatRouter from './routes/chat.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const DIST_DIR = path.join(ROOT_DIR, 'dist')

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '32mb' }))

// 静态上传文件
app.use('/uploads', express.static(UPLOAD_DIR, {
  fallthrough: true,
  index: false,
  setHeaders(res) {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Cache-Control', 'public, max-age=604800')
  },
}))
app.use('/uploads', (_req, res) => res.status(404).json({ error: '图片不存在' }))

// API 统一鉴权上下文
app.use('/api', attachUser)
app.use('/api', authRouter)
app.use('/api', booksRouter)
app.use('/api', tradeRouter)
app.use('/api', chatRouter)
app.use('/api', (_req, res) => res.status(404).json({ error: '接口不存在' }))

// 生产环境前端静态资源
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.set('Cache-Control', 'no-cache')
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
} else {
  app.get('/', (_req, res) => {
    res.status(200).send('拾卷后端已启动。请先运行 npm run build 构建前端，或使用 npm run dev 启动开发服务器。')
  })
}

// 统一错误处理
app.use((err, req, res, _next) => {
  if (res.headersSent) return
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, code: err.code })
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: '上传内容过大，请压缩图片后重试' })
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求内容格式不正确' })
  }
  console.error('[server error]', err)
  res.status(500).json({ error: '服务器开小差了，请稍后重试' })
})

app.listen(PORT, HOTSPOT_HOST, () => {
  console.log(`拾卷二手书已启动：${PUBLIC_ORIGIN}（监听 ${HOTSPOT_HOST}:${PORT}）`)
})
