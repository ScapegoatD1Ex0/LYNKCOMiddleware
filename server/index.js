import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { WebSocketServer } from 'ws'
import { loadAllConfigs } from './lib/config-loader.js'
import { SixAxisService } from './lib/six-axis-service.js'
import { VrHeadsetService } from './lib/vr-headset-service.js'
import { createApiRouter } from './routes/api.js'

const PORT = Number(process.env.PORT ?? 8080)
const PUBLIC_DIR = resolve(fileURLToPath(new URL('./public', import.meta.url)))
const INDEX_HTML = join(PUBLIC_DIR, 'index.html')

const log = (text) => console.log(`${new Date().toLocaleTimeString('zh-CN')} ${text}`)

async function main () {
  const configs = await loadAllConfigs()
  log(`[配置] VR 头显 ${configs.vrHeadset.devices.length} 台，心跳 ${configs.vrHeadset.heartbeatPacketTime}s，本地端口 ${configs.vrHeadset.localPort || '随机'}`)
  log(`[配置] 六轴 ${configs.sixAxis.cellCount} 台，共用 ${configs.sixAxis.target.ip}:${configs.sixAxis.target.port}`)

  const vrHeadsetService = new VrHeadsetService(configs.vrHeadset)
  const sixAxisService = new SixAxisService(configs.sixAxis)

  const app = express()
  app.use(express.json())
  app.use('/api', createApiRouter({ vrHeadsetService, sixAxisService, configs }))

  if (existsSync(INDEX_HTML)) {
    app.use(express.static(PUBLIC_DIR))
    app.get('*', (req, res) => res.sendFile(INDEX_HTML))
  } else {
    app.get('*', (req, res) => {
      res.status(503).type('text/plain; charset=utf-8').send(
        '前端尚未构建。请先在 web 目录执行 install.bat，或运行 npm run build。'
      )
    })
    log('[警告] 未找到 server/public/index.html，前端未构建')
  }

  const httpServer = createServer(app)
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' })

  const broadcast = (message) => {
    const payload = JSON.stringify(message)
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(payload)
    }
  }

  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'vr-status', statuses: vrHeadsetService.getStatuses() }))
  })

  vrHeadsetService.on('status', (statuses) => broadcast({ type: 'vr-status', statuses }))
  for (const service of [vrHeadsetService, sixAxisService]) {
    service.on('log', (text) => {
      log(text)
      broadcast({ type: 'log', text, at: Date.now() })
    })
  }

  await vrHeadsetService.start()
  await sixAxisService.start()

  httpServer.listen(PORT, () => {
    log(`[服务] 已启动 -> http://localhost:${PORT}`)
  })

  const shutdown = () => {
    log('[服务] 正在关闭...')
    vrHeadsetService.stop()
    sixAxisService.stop()
    httpServer.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 1000).unref()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((error) => {
  console.error(`启动失败：${error.message}`)
  process.exit(1)
})
