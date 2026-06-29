import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { getPool } from '../db/pool'

const SALT_ROUNDS = 10
const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production'
const JWT_EXPIRES = '7d'

export interface UserPayload {
  id: number
  email: string
}

/**
 * 生成 JWT Token
 */
function signToken(user: UserPayload): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: JWT_EXPIRES })
}

/**
 * 注册
 * 1. 查邮箱是否已存在
 * 2. bcrypt 加密密码
 * 3. 插入用户
 * 4. 返回 Token
 */
export async function register(email: string, password: string): Promise<{
  id: number
  email: string
  token: string
}> {
  const pool = getPool('pipeline_user')

  // 查重
  const [existing] = await pool.query<import('mysql2').RowDataPacket[]>(
    'SELECT id FROM users WHERE email = ?',
    [email]
  )
  if (existing.length > 0) {
    throw new Error('邮箱已被注册')
  }

  // 加密
  const hashed = await bcrypt.hash(password, SALT_ROUNDS)

  // 插入
  const [result] = await pool.query<import('mysql2').ResultSetHeader>(
    'INSERT INTO users (email, password) VALUES (?, ?)',
    [email, hashed]
  )

  const userId = result.insertId
  return {
    id: userId,
    email,
    token: signToken({ id: userId, email }),
  }
}

/**
 * 登录
 * 1. 查邮箱
 * 2. bcrypt 比对密码
 * 3. 返回 Token
 */
export async function login(email: string, password: string): Promise<{
  id: number
  email: string
  token: string
}> {
  const pool = getPool('pipeline_user')

  const [rows] = await pool.query<import('mysql2').RowDataPacket[]>(
    'SELECT id, email, password FROM users WHERE email = ?',
    [email]
  )

  if (rows.length === 0) {
    throw new Error('邮箱或密码错误')
  }

  const user = rows[0]
  const match = await bcrypt.compare(password, user.password)
  if (!match) {
    throw new Error('邮箱或密码错误')
  }

  return {
    id: user.id,
    email: user.email,
    token: signToken({ id: user.id, email: user.email }),
  }
}

/**
 * 验证 Token（给中间件用）
 */
export function verifyToken(token: string): UserPayload {
  return jwt.verify(token, JWT_SECRET) as UserPayload
}
