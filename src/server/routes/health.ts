import { Router } from 'express'
import { checkHealth } from '../services/healthService'

/**
 * 健康检查路由
 * 这就是"路由层"——只负责 URL 映射和 HTTP 响应，不写业务逻辑
 */
const router = Router()

router.get('/api/health', async (_req, res) => {
  try {
    const data = await checkHealth()
    res.json({ code: 0, message: 'ok', data })
  } catch (err: any) {
    res.status(500).json({
      code: -1,
      message: `数据库连接失败: ${err.message}`,
    })
  }
})

export default router
