import mysql from 'mysql2/promise'

// 连接池配置
const pools: Record<string, mysql.Pool> = {}

/**
 * 获取指定数据库的连接池（单例）
 * 连接池 = 提前建好一捆连接，随用随取，用完归还
 */
export function getPool(database: string): mysql.Pool {
  if (!pools[database]) {
    pools[database] = mysql.createPool({
      host: process.env.MYSQL_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_PORT) || 3306,
      user: process.env.MYSQL_USER || 'pipeline',
      password: process.env.MYSQL_PASSWORD || 'pipeline_dev_2024',
      database,
      waitForConnections: true,   // 连接不够时排队等，不直接报错
      connectionLimit: 10,         // 最多 10 个连接
      queueLimit: 0,               // 排队不设上限
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
    })
  }
  return pools[database]
}

/** 关闭所有连接池（用于优雅退出） */
export async function closeAllPools(): Promise<void> {
  await Promise.all(
    Object.values(pools).map(p => p.end())
  )
}
