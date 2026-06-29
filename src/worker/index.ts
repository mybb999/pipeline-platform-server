import 'dotenv/config'
import cron from 'node-cron'
import { getRedis } from '../server/db/redis'
import { getPool } from '../server/db/pool'
import { cleanEvent, type RawEvent } from './etl/parser'
import { batchLoad } from './etl/loader'
import { aggregateLastHour } from './aggregator'
import { cleanExpiredTables } from './cleaner'

const BATCH_SIZE = 200
const IDLE_SLEEP = 1000

// Lua 脚本：原子批量 LPOP（兼容 Redis 5.x）
const BATCH_POP_SCRIPT = `
local result = {}
for i = 1, tonumber(ARGV[1]) do
  local item = redis.call('LPOP', KEYS[1])
  if not item then break end
  table.insert(result, item)
end
return result
`

async function main() {
  console.log('[worker] ETL Worker 启动')

  const redis = getRedis()
  redis.defineCommand('batchPop', {
    numberOfKeys: 1,
    lua: BATCH_POP_SCRIPT,
  })

  // ===== 定时任务（只用当前进程内的一组 worker，加 Redis 锁防重复） =====

  // 每小时第 5 分钟：聚合上个小时的数据
  cron.schedule('5 * * * *', async () => {
    const ok = await tryLock('lock:aggregator', 120)
    if (!ok) return
    try {
      console.log('[cron] 开始聚合...')
      await aggregateLastHour()
    } catch (err: any) {
      console.error('[cron] 聚合失败:', err.message)
    }
  })

  // 每天凌晨 4 点：清理 30 天前旧表
  cron.schedule('0 4 * * *', async () => {
    const ok = await tryLock('lock:cleaner', 300)
    if (!ok) return
    try {
      console.log('[cron] 开始清理...')
      await cleanExpiredTables()
    } catch (err: any) {
      console.error('[cron] 清理失败:', err.message)
    }
  })

  console.log('[worker] 定时任务已注册')

  // ===== 主循环：消费 Redis 队列 =====

  while (true) {
    try {
      const results = await (redis as any).batchPop('event:queue', BATCH_SIZE)

      if (!results || results.length === 0) {
        await sleep(IDLE_SLEEP)
        continue
      }

      // 解析 JSON + 清洗数据
      const rawEvents = results
        .map((r: string) => {
          try { return JSON.parse(r) as RawEvent }
          catch { return null }
        })
        .filter(Boolean) as RawEvent[]

      const cleaned = rawEvents.map(cleanEvent)

      // 根据 app_key 批量查询 app_id
      const appKeys = [...new Set(rawEvents.map(r => r.app_key))]
      const appIdMap = await resolveAppIds(appKeys)
      for (let i = 0; i < cleaned.length; i++) {
        cleaned[i].app_id = appIdMap.get(rawEvents[i].app_key) || 0
      }

      // 批量写入 MySQL（按天分表）
      const written = await batchLoad(cleaned)

      console.log(`[worker] 消费 ${results.length} 条, 写入 ${written} 条`)
    } catch (err: any) {
      console.error('[worker] 处理失败:', err.message)
      await sleep(1000)
    }
  }
}

// ===== 工具函数 =====

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** 批量查询 app_key → app_id 映射 */
async function resolveAppIds(appKeys: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (appKeys.length === 0) return map

  const pool = getPool('pipeline_user')
  const placeholders = appKeys.map(() => '?').join(',')
  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    `SELECT id, app_key FROM apps WHERE app_key IN (${placeholders})`,
    appKeys
  )
  for (const row of rows) {
    map.set(row.app_key, row.id)
  }
  return map
}

/**
 * Redis 分布式锁（SET NX EX）
 * 只有抢到锁的 Worker 才执行，避免 4 个 Worker 重复运行
 */
async function tryLock(key: string, ttlSeconds: number): Promise<boolean> {
  const redis = getRedis()
  const result = await redis.set(key, '1', 'EX', ttlSeconds, 'NX')
  return result === 'OK'
}

main().catch(err => {
  console.error('[worker] 启动失败:', err)
  process.exit(1)
})
