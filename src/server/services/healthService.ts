import { getPool } from '../db/pool'

const DB_LIST = ['pipeline_user', 'pipeline_stats', 'pipeline_log']

/**
 * 检查所有数据库是否连通
 * 这就是"服务层"——只负责业务逻辑，不管请求怎么来的
 */
export async function checkHealth(): Promise<{
  status: string
  uptime: number
  databases: string[]
}> {
  for (const db of DB_LIST) {
    await getPool(db).query('SELECT 1')
  }

  return {
    status: 'healthy',
    uptime: process.uptime(),
    databases: DB_LIST,
  }
}
