import { Router } from 'express'
import { gatewayMiddleware } from '../middleware/gateway'
import { rateLimitMiddleware } from '../middleware/rateLimit'
import { pushToQueue } from '../services/collectorService'

const router = Router()

// 收集器链路：网关鉴权 → 限流 → 收集
router.post(
  '/api/collect',
  gatewayMiddleware,                                  // 第1关：验签
  rateLimitMiddleware({ max: 1000, windowSeconds: 60 }), // 第2关：限流
  async (req, res) => {
    try {
      const { appKey, events } = req.body

      if (!appKey || !events || !Array.isArray(events) || events.length === 0) {
        return res.status(400).json({ code: -1, message: '无效的上报数据' })
      }

      // 写入 Redis 队列，不等处理结果
      const queueLength = await pushToQueue(appKey, events)

      // 立刻返回
      res.json({
        code: 0,
        message: 'ok',
        data: { received: events.length, queue_length: queueLength },
      })
    } catch (err: any) {
      console.error('[collector] 上报失败:', err)
      res.status(500).json({ code: -1, message: '服务器错误' })
    }
  }
)

export default router
