import crypto from 'crypto'
import { getPool } from '../db/pool'

export interface AppInfo {
  id: number
  name: string
  app_key: string
  secret_key: string
  domain: string | null
  status: number
  created_at: string
}

/**
 * 生成 AppKey（24 位 hex）和 SecretKey（32 位 hex）
 */
function generateKeys(): { appKey: string; secretKey: string } {
  return {
    appKey: crypto.randomBytes(12).toString('hex'),
    secretKey: crypto.randomBytes(16).toString('hex'),
  }
}

/**
 * 创建应用
 */
export async function createApp(
  userId: number,
  name: string,
  domain?: string
): Promise<AppInfo> {
  const pool = getPool('pipeline_user')
  const { appKey, secretKey } = generateKeys()

  await pool.query(
    'INSERT INTO apps (user_id, name, app_key, secret_key, domain) VALUES (?, ?, ?, ?, ?)',
    [userId, name, appKey, secretKey, domain || null]
  )

  // 取回刚创建的应用
  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    'SELECT id, name, app_key, secret_key, domain, status, created_at FROM apps WHERE app_key = ?',
    [appKey]
  )

  return rows[0] as AppInfo
}

/**
 * 获取用户的所有应用
 */
export async function listApps(userId: number): Promise<AppInfo[]> {
  const pool = getPool('pipeline_user')

  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    'SELECT id, name, app_key, secret_key, domain, status, created_at FROM apps WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  )

  return rows as AppInfo[]
}

/**
 * 删除应用（只能删自己的）
 */
export async function deleteApp(userId: number, appId: number): Promise<boolean> {
  const pool = getPool('pipeline_user')

  const [result] = await pool.query<import('mysql2').ResultSetHeader>(
    'DELETE FROM apps WHERE id = ? AND user_id = ?',
    [appId, userId]
  )

  return result.affectedRows > 0
}
