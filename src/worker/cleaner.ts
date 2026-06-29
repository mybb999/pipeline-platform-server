import { getPool } from '../server/db/pool'

const TTL_DAYS = 30

/**
 * 清理过期分表
 * 删掉 30 天前的 events_YYYYMMDD 表
 */
export async function cleanExpiredTables(): Promise<void> {
  const pool = getPool('pipeline_log')

  // 列出所有 events_ 开头的表
  const [tables] = await pool.query<import('mysql2').RowDataPacket[]>(
    `SHOW TABLES LIKE 'events_%'`
  )

  // 计算 30 天前的日期 → events_20260519 之前的都要删
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - TTL_DAYS)
  const cutoffStr = formatDate(cutoff) // events_20260519

  let dropped = 0
  for (const row of tables) {
    const tableName = Object.values(row)[0] as string
    // 只删日期早于截止日的表（排除 events_template）
    if (tableName === 'events_template') continue
    if (tableName < cutoffStr) {
      await pool.query(`DROP TABLE \`${tableName}\``)
      console.log('[cleaner] 已删除:', tableName)
      dropped++
    }
  }

  if (dropped === 0) {
    console.log('[cleaner] 没有过期表')
  } else {
    console.log('[cleaner] 清理完成，共删除', dropped, '张表')
  }
}

/** 生成表名前缀：events_20260618 */
function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `events_${y}${m}${d}`
}
