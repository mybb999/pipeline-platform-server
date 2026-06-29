import { getRedis } from '../db/redis'

const QUEUE_KEY = 'event:queue'

export interface IncomingEvent {
  event_type: string
  url: string
  ua: string
  ip: string
  extra?: Record<string, unknown>
}

/**
 * 批量事件写入 Redis 队列
 * 这就是"异步任务"的关键一步——收到请求立刻返回，数据丢队列让 Worker 慢慢处理
 */
export async function pushToQueue(appKey: string, events: IncomingEvent[]): Promise<number> {
  const redis = getRedis()

  // 为每条事件包上 appKey，塞进 Redis List
  const items = events.map(e =>
    JSON.stringify({ ...e, app_key: appKey, created_at: new Date().toISOString() })
  )

  // RPUSH：推入队列右端，返回队列长度
  const length = await redis.rpush(QUEUE_KEY, ...items)
  return length
}
