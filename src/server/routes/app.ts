import { Router } from 'express'
import { authMiddleware } from '../middleware/auth'
import { createApp, listApps, deleteApp } from '../services/appService'

const router = Router()

// 应用管理都需要登录
router.use('/api/apps', authMiddleware)

/**
 * POST /api/apps — 创建应用
 * Body: { name, domain? }
 */
router.post('/api/apps', async (req, res) => {
  try {
    const userId = req.user!.id
    const { name, domain } = req.body

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ code: -1, message: '应用名不能为空' })
    }

    const app = await createApp(userId, name, domain)
    res.json({ code: 0, message: '创建成功', data: app })
  } catch (err: any) {
    console.error('[app] 创建失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

/**
 * GET /api/apps — 获取应用列表
 */
router.get('/api/apps', async (req, res) => {
  try {
    const userId = req.user!.id
    const apps = await listApps(userId)
    res.json({ code: 0, data: apps })
  } catch (err: any) {
    console.error('[app] 查询失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

/**
 * DELETE /api/apps/:id — 删除应用
 */
router.delete('/api/apps/:id', async (req, res) => {
  try {
    const userId = req.user!.id
    const appId = Number(req.params.id)

    const ok = await deleteApp(userId, appId)
    if (!ok) {
      return res.status(404).json({ code: -1, message: '应用不存在' })
    }

    res.json({ code: 0, message: '删除成功' })
  } catch (err: any) {
    console.error('[app] 删除失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

export default router
