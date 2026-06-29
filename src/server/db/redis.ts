import Redis from 'ioredis'

let redis: Redis | null = null

/**
 * 获取 Redis 连接（单例）
 * ioredis 自带连接池，不需要手动管理
 */
export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis({
      host: process.env.REDIS_HOST || '127.0.0.1',
      port: Number(process.env.REDIS_PORT) || 6379,
      maxRetriesPerRequest: 3,
      lazyConnect: false,
    })

    redis.on('error', (err) => {
      console.error('[redis] 连接错误:', err.message)
    })
  }
  return redis
}
