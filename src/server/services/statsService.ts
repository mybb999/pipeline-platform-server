import { getPool } from '../db/pool'
import type { PvSummary, DeviceDistribution } from '../../types'

/**
 * 查询 PV/UV 趋势（按小时）
 */
export async function getPvTrend(
  appId: number,
  rangeDays: number
): Promise<PvSummary[]> {
  const pool = getPool('pipeline_stats')
  const since = new Date()
  since.setDate(since.getDate() - rangeDays)

  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    `SELECT app_id, hour, pv, uv
     FROM pv_summary
     WHERE app_id = ? AND hour >= ?
     ORDER BY hour ASC`,
    [appId, since]
  )
  return rows as PvSummary[]
}

/**
 * 查询设备分布
 */
export async function getDeviceDistribution(
  appId: number
): Promise<DeviceDistribution[]> {
  const pool = getPool('pipeline_stats')

  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    `SELECT app_id, date, device, count
     FROM device_distribution
     WHERE app_id = ?
     ORDER BY date DESC, count DESC`,
    [appId]
  )
  return rows as DeviceDistribution[]
}

/**
 * 查询实时事件（最近 20 条，给 WebSocket 或轮询用）
 */
export async function getRealtimeEvents(
  appId: number,
  limit = 20
): Promise<any[]> {
  const pool = getPool('pipeline_log')

  // 查今天和昨天的表
  const tables = []
  const now = new Date()
  for (let i = 0; i < 2; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    tables.push(`events_${y}${m}${day}`)
  }

  // 从这两张表里查最新数据
  const unionQueries = tables.map(t =>
    `SELECT app_id, event_type, url, device_type, city, created_at
     FROM \`${t}\` WHERE app_id = ?`
  )

  try {
    const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
      `${unionQueries.join(' UNION ALL ')}
       ORDER BY created_at DESC
       LIMIT ?`,
      [...tables.map(() => appId), limit]
    )
    return rows
  } catch {
    // 表可能不存在（还没建）
    return []
  }
}
