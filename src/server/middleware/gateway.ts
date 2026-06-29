import { Request, Response, NextFunction } from 'express'
import crypto from 'crypto'
import { getPool } from '../db/pool'

/**
 * 网关鉴权中间件
 * 验证 AppKey + HMAC-SHA256 签名 + 5 分钟时间戳窗口（防重放）
 *
 * 接入方发起请求时需带三个头：
 *   X-AppKey:   你的 AppKey
 *   X-Timestamp: 当前时间戳（毫秒）
 *   X-Sign:     HMAC-SHA256(secretKey, body + timestamp)
 */
export async function gatewayMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const appKey = req.headers['x-appkey'] as string | undefined
  const timestamp = req.headers['x-timestamp'] as string | undefined
  const sign = req.headers['x-sign'] as string | undefined

  // 1. 检查三个头是否齐全
  if (!appKey || !timestamp || !sign) {
    res.status(401).json({ code: -1, message: '缺少鉴权参数' })
    return
  }

  // 2. 时间戳窗口检查（±5 分钟，防重放）
  const now = Date.now()
  const reqTime = Number(timestamp)
  if (Math.abs(now - reqTime) > 5 * 60 * 1000) {
    res.status(401).json({ code: -1, message: '请求已过期' })
    return
  }

  // 3. 根据 AppKey 查 SecretKey
  const pool = getPool('pipeline_user')
  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    'SELECT secret_key, status FROM apps WHERE app_key = ?',
    [appKey]
  )

  if (rows.length === 0) {
    res.status(401).json({ code: -1, message: '无效的 AppKey' })
    return
  }

  const app = rows[0]
  if (app.status !== 1) {
    res.status(403).json({ code: -1, message: '应用已停用' })
    return
  }

  // 4. 验签（HMAC-SHA256）
  // 签名规则：body 原始文本 + timestamp
  const body = JSON.stringify(req.body)
  const signData = body + timestamp
  const expected = crypto
    .createHmac('sha256', app.secret_key)
    .update(signData)
    .digest('hex')

  if (sign !== expected) {
    res.status(401).json({ code: -1, message: '签名验证失败' })
    return
  }

  // 放行，把 app_id 传给后续路由
  ;(req as any).appId = rows[0].id
  next()
}
