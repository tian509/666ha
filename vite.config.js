import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { HOTSPOT_HOST, DEV_PORT, PREVIEW_PORT, PUBLIC_ORIGIN } from './server/network.js'

// 开发环境：Vite 绑定热点 IP，并把接口/图片请求代理到热点 IP 上的后端；
// 生产环境：Express 单端口（PUBLIC_ORIGIN）同时托管页面与 API。
export default defineConfig({
  plugins: [react()],
  server: {
    host: HOTSPOT_HOST,
    port: DEV_PORT,
    // 访问白名单：仅允许通过热点分配的 IP 访问开发服务器
    allowedHosts: [HOTSPOT_HOST],
    proxy: {
      '/api': PUBLIC_ORIGIN,
      '/uploads': PUBLIC_ORIGIN,
    },
  },
  preview: {
    host: HOTSPOT_HOST,
    port: PREVIEW_PORT,
    allowedHosts: [HOTSPOT_HOST],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
