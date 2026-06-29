import { Request, Response, NextFunction } from 'express'
import { verifyToken } from '../services/authService'

/**
 * JWT 鉴权中间件
 * 从 Authorization 头取出 Bearer Token → 验证 → 把用户信息挂到 req 上
 *
 * 这就是"中间件层"——在请求到达路由之前先拦一手
 * 类似 Vue Router 的 beforeEach 导航守卫
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization

  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ code: -1, message: '未登录' })
    return
  }

  const token = header.slice(7) // 去掉 "Bearer " 前缀

  try {
    const user = verifyToken(token)
    // 把解析出来的用户信息挂到 req 上，后续路由可以直接用
    ;(req as any).user = user
    next()
  } catch {
    res.status(401).json({ code: -1, message: 'Token 无效或已过期' })
    return
  }
}



