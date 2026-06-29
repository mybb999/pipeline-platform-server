module.exports = {
  apps: [
    {
      name: 'server',
      script: './src/server/index.ts',
      interpreter: 'npx',
      interpreter_args: 'tsx',
      instances: 2,
      exec_mode: 'cluster',       // 共享 3000 端口
      watch: false,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'worker',
      script: './src/worker/index.ts',
      interpreter: 'npx',
      interpreter_args: 'tsx',
      instances: 4,
      exec_mode: 'fork',          // 独立进程，不需要端口
      watch: false,
      env: { NODE_ENV: 'production' },
    },
  ],
}
