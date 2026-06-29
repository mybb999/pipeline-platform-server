import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import healthRouter from './routes/health'
import authRouter from './routes/auth'
import appRouter from './routes/app'
import collectorRouter from './routes/collector'
import statsRouter from './routes/stats'

const app = express()
const PORT = Number(process.env.PORT) || 3000

// --- 全局中间件 ---
app.use(cors())
// collect 路由需要读取原始 body 用于 HMAC 验签，所以把 json 解析挂到全局
app.use(express.json())

// --- 路由挂载 ---
app.use(healthRouter)       // 健康检查
app.use(authRouter)         // 注册 / 登录
app.use(appRouter)          // 应用管理（需登录）
app.use(collectorRouter)    // 事件收集（需验签 + 限流）
app.use(statsRouter)        // 统计数据（需登录）

// --- 启动 ---
app.listen(PORT, () => {
  console.log('[server] 启动成功，端口', PORT)
  console.log('[server] 健康检查: http://localhost:3000/api/health')
})

// --- 优雅退出 ---
process.on('SIGTERM', async () => {
  console.log('[server] 收到 SIGTERM，优雅退出...')
  const { closeAllPools } = await import('./db/pool')
  await closeAllPools()
  process.exit(0)
})
