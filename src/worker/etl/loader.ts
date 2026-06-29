import { getPool } from '../../server/db/pool'
import { getTableName } from '../../server/db/shard'
import type { CleanedEvent } from './parser'

/**
 * Load: 按天分表 + 批量写入 MySQL
 *
 * 批量 INSERT 示例:
 *   INSERT INTO events_20260617 (app_id, event_type, ...) VALUES
 *     (1, 'page_view', ...),
 *     (2, 'error', ...),
 *     (3, 'page_view', ...)
 *   ON DUPLICATE KEY UPDATE id=id  ← 遇到重复主键就跳过，不报错
 */

export async function batchLoad(events: CleanedEvent[]): Promise<number> {
  if (events.length === 0) return 0

  const pool = getPool('pipeline_log')

  // 按日期分组（同一天的数据写入同一张表）
  const groups: Record<string, CleanedEvent[]> = {}
  for (const e of events) {
    const date = new Date(e.created_at)
    const table = getTableName(date)
    if (!groups[table]) groups[table] = []
    groups[table].push(e)
  }

  let total = 0

  for (const [table, rows] of Object.entries(groups)) {
    // 确保表存在（不存在就按模板建）
    await pool.query(
      `CREATE TABLE IF NOT EXISTS \`${table}\` LIKE events_template`
    )

    // 构造批量 INSERT
    const placeholders = rows.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ')
    const values: any[] = []
    for (const r of rows) {
      values.push(
        r.app_id, r.event_type, r.url, r.ua, r.ip,
        r.extra, r.device_type, r.city, r.page_path
      )
    }

    const sql = `
      INSERT INTO \`${table}\`
        (app_id, event_type, url, ua, ip, extra, device_type, city, page_path)
      VALUES ${placeholders}
    `

    await pool.query(sql, values)
    total += rows.length
  }

  return total
}
