import { Request, Response, NextFunction } from 'express'
import { getRedis } from '../db/redis'

/**
 * 速率限制中间件（Redis 滑动窗口）
 * 每个 AppKey 每分钟最多 1000 次
 * 超过返回 429
 */
export function rateLimitMiddleware(opts?: { max?: number; windowSeconds?: number }) {
  const MAX = opts?.max || 1000
  const WINDOW = opts?.windowSeconds || 60

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const appKey = req.headers['x-appkey'] as string | undefined
    if (!appKey) {
      res.status(401).json({ code: -1, message: '缺少 AppKey' })
      return
    }

    const redis = getRedis()
    const key = `rate:${appKey}`

    // Redis INCR：每次请求 +1
    const count = await redis.incr(key)

    // 如果是第一次请求，设置过期时间
    if (count === 1) {
      await redis.expire(key, WINDOW)
    }

    // 设置响应头，告诉客户端还能用多少次
    res.setHeader('X-RateLimit-Limit', MAX)
    res.setHeader('X-RateLimit-Remaining', Math.max(0, MAX - count))

    if (count > MAX) {
      res.status(429).json({ code: -1, message: '请求过于频繁' })
      res.setHeader('Retry-After', WINDOW)
      return
    }

    next()
  }
}
