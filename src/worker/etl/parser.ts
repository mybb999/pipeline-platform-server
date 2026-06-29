/**
 * 数据清洗（Transform）
 * UA → 设备类型 / IP → 城市（暂用占位，后续可接 GeoIP 库）
 */

export interface RawEvent {
  event_type: string
  url: string
  ua: string
  ip: string
  extra?: Record<string, unknown>
  app_key: string
  created_at: string
}

export interface CleanedEvent {
  app_id: number             // 后续 loader 补上
  event_type: string
  url: string
  ua: string
  ip: string
  extra: string              // JSON 字符串，给 MySQL JSON 字段
  device_type: 'desktop' | 'mobile' | 'tablet'
  city: string
  page_path: string
  created_at: string
}

/**
 * UA → 设备类型
 */
function parseDevice(ua: string): 'desktop' | 'mobile' | 'tablet' {
  const u = ua.toLowerCase()
  if (/tablet|ipad|playbook|silk/.test(u)) return 'tablet'
  if (/mobile|android|iphone|ipod|blackberry|opera mini|iemobile/.test(u)) return 'mobile'
  return 'desktop'
}

/**
 * IP → 城市（简易版，只做国内/海外判断，后续可挂 GeoIP 数据库）
 */
function parseCity(ip: string): string {
  if (!ip || ip === 'unknown') return '未知'

  // 内网 IP
  if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.)/.test(ip)) {
    return '内网'
  }

  // 简单版：只做标记，真实项目接入 GeoIP 离线库
  return '未知'
}

/**
 * URL → 页面路径（去掉域名，只保留 /xxx）
 */
function parsePath(url: string): string {
  try {
    return new URL(url).pathname || '/'
  } catch {
    return url.startsWith('/') ? url : '/'
  }
}

/**
 * 清洗一条原始事件
 */
export function cleanEvent(raw: RawEvent): CleanedEvent {
  return {
    app_id: 0, // 占位，后续由 loader 根据 app_key 查 apps 表补上
    event_type: raw.event_type,
    url: raw.url,
    ua: raw.ua,
    ip: raw.ip,
    extra: raw.extra ? JSON.stringify(raw.extra) : 'null',
    device_type: parseDevice(raw.ua),
    city: parseCity(raw.ip),
    page_path: parsePath(raw.url),
    created_at: raw.created_at,
  }
}
