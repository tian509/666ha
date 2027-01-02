// 统一网络配置：服务监听地址、对外访问地址、开发代理目标都从这里取值。
// 当前使用热点（WLAN）分配给本机的 IP 地址；如热点重新分配了 IP，
// 只需修改 HOTSPOT_HOST 一处（或用环境变量 SJ_HOST / SJ_PORT 临时覆盖）。
export const HOTSPOT_HOST = process.env.SJ_HOST || '172.30.41.78'
export const PORT = Number(process.env.PORT || process.env.SJ_PORT) || 3000
export const DEV_PORT = Number(process.env.SJ_DEV_PORT) || 5173
export const PREVIEW_PORT = Number(process.env.SJ_PREVIEW_PORT) || 4173
// 前后端统一访问入口（单端口同时托管页面与 API）
export const PUBLIC_ORIGIN = `http://${HOTSPOT_HOST}:${PORT}`
