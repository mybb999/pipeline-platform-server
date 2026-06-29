import { getPool } from '../server/db/pool'
import { getTableName } from '../server/db/shard'

/**
 * 聚合上个小时的数据 → pipeline_stats 库
 *
 * 产出两张表：
 *   pv_summary:          每个应用每小时 PV / UV
 *   device_distribution: 每个应用每天每种设备的数量
 */

export async function aggregateLastHour(): Promise<void> {
  const logPool = getPool('pipeline_log')
  const statsPool = getPool('pipeline_stats')

  // 上个小时的时间范围
  const now = new Date()
  const lastHour = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - 1)
  const hourStart = new Date(lastHour.getFullYear(), lastHour.getMonth(), lastHour.getDate(), lastHour.getHours(), 0, 0, 0)
  const hourEnd   = new Date(lastHour.getFullYear(), lastHour.getMonth(), lastHour.getDate(), lastHour.getHours(), 59, 59, 999)

  const tableName = getTableName(hourStart)

  // 检查表存不存在
  const [tables] = await logPool.query<import('mysql2').RowDataPacket[]>(
    `SHOW TABLES LIKE ?`, [tableName]
  )
  if (tables.length === 0) {
    console.log('[aggregator] 表不存在，跳过:', tableName)
    return
  }

  // ① 聚合 PV/UV
  const [pvRows] = await logPool.query<import('mysql2').RowDataPacket[]>(`
    SELECT
      app_id,
      DATE_FORMAT(created_at, '%Y-%m-%d %H:00:00') AS hour,
      COUNT(*) AS pv,
      COUNT(DISTINCT ip) AS uv
    FROM \`${tableName}\`
    WHERE created_at >= ? AND created_at <= ?
    GROUP BY app_id, hour
  `, [hourStart, hourEnd])

  for (const row of pvRows) {
    await statsPool.query(`
      INSERT INTO pv_summary (app_id, hour, pv, uv)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE pv = pv + VALUES(pv), uv = uv + VALUES(uv)
    `, [row.app_id, row.hour, row.pv, row.uv])
  }

  console.log('[aggregator] PV/UV 聚合完成:', pvRows.length, '条')

  // ② 聚合设备分布
  const [deviceRows] = await logPool.query<import('mysql2').RowDataPacket[]>(`
    SELECT
      app_id,
      DATE(created_at) AS date,
      device_type AS device,
      COUNT(*) AS count
    FROM \`${tableName}\`
    WHERE created_at >= ? AND created_at <= ?
    GROUP BY app_id, date, device_type
  `, [hourStart, hourEnd])

  for (const row of deviceRows) {
    await statsPool.query(`
      INSERT INTO device_distribution (app_id, date, device, count)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE count = count + VALUES(count)
    `, [row.app_id, row.date, row.device, row.count])
  }

  console.log('[aggregator] 设备分布聚合完成:', deviceRows.length, '条')
}
