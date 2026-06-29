import { Router } from 'express'
import { authMiddleware } from '../middleware/auth'
import { getPvTrend, getDeviceDistribution, getRealtimeEvents } from '../services/statsService'

const router = Router()

// 统计接口需要登录
router.use('/api/stats', authMiddleware)

/**
 * GET /api/stats/pv?appId=1&range=7
 */
router.get('/api/stats/pv', async (req, res) => {
  try {
    const appId = Number(req.query.appId)
    const range = Number(req.query.range) || 7

    if (!appId) {
      return res.status(400).json({ code: -1, message: '缺少 appId' })
    }

    const data = await getPvTrend(appId, range)
    res.json({ code: 0, data })
  } catch (err: any) {
    console.error('[stats] PV 查询失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

/**
 * GET /api/stats/device?appId=1
 */
router.get('/api/stats/device', async (req, res) => {
  try {
    const appId = Number(req.query.appId)

    if (!appId) {
      return res.status(400).json({ code: -1, message: '缺少 appId' })
    }

    const data = await getDeviceDistribution(appId)
    res.json({ code: 0, data })
  } catch (err: any) {
    console.error('[stats] 设备分布查询失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

/**
 * GET /api/stats/realtime?appId=1
 */
router.get('/api/stats/realtime', async (req, res) => {
  try {
    const appId = Number(req.query.appId)

    if (!appId) {
      return res.status(400).json({ code: -1, message: '缺少 appId' })
    }

    const data = await getRealtimeEvents(appId)
    res.json({ code: 0, data })
  } catch (err: any) {
    console.error('[stats] 实时事件查询失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

export default router
