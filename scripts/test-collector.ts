import crypto from 'crypto'

async function main() {
  // 先登录拿 Token
  const loginRes = await fetch('http://localhost:3000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'test@example.com', password: '123456' }),
})
const loginData = await loginRes.json()
const token = loginData.data.token

// 创建应用
const appRes = await fetch('http://localhost:3000/api/apps', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ name: '测试网站' }),
})
const appData = await appRes.json()
const { app_key, secret_key } = appData.data

console.log('AppKey:', app_key)
console.log('SecretKey:', secret_key)

// 构造上报数据
const body = JSON.stringify({
  appKey: app_key,
  events: [
    {
      event_type: 'page_view',
      url: '/home',
      ua: 'Mozilla/5.0',
      ip: '',
      extra: { title: '首页' },
    },
  ],
})

const timestamp = Date.now().toString()
const signData = body + timestamp
const sign = crypto.createHmac('sha256', secret_key).update(signData).digest('hex')

console.log('Timestamp:', timestamp)
console.log('Sign:', sign)

// 上报
const collectRes = await fetch('http://localhost:3000/api/collect', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-AppKey': app_key,
    'X-Timestamp': timestamp,
    'X-Sign': sign,
  },
  body,
})
  const collectData = await collectRes.json()
  console.log('上报结果:', JSON.stringify(collectData))
}

main()
