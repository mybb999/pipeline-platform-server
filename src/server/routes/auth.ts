import { Router } from 'express'
import { register, login } from '../services/authService'

const router = Router()

/**
 * POST /api/auth/register
 * Body: { email, password }
 */
router.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ code: -1, message: '邮箱和密码不能为空' })
    }
    if (password.length < 6) {
      return res.status(400).json({ code: -1, message: '密码至少 6 位' })
    }

    const result = await register(email, password)
    res.json({ code: 0, message: '注册成功', data: result })
  } catch (err: any) {
    // 邮箱已存在
    if (err.message === '邮箱已被注册') {
      return res.status(409).json({ code: -1, message: err.message })
    }
    console.error('[auth] 注册失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
router.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ code: -1, message: '邮箱和密码不能为空' })
    }

    const result = await login(email, password)
    res.json({ code: 0, message: '登录成功', data: result })
  } catch (err: any) {
    if (err.message === '邮箱或密码错误') {
      return res.status(401).json({ code: -1, message: err.message })
    }
    console.error('[auth] 登录失败:', err)
    res.status(500).json({ code: -1, message: '服务器错误' })
  }
})

export default router
