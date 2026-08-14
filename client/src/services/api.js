const jsonHeaders = { 'Content-Type': 'application/json' }

async function post (url, body) {
  const response = await fetch(url, { method: 'POST', headers: jsonHeaders, body: JSON.stringify(body) })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error ?? `请求失败 (${response.status})`)
  }
  return payload
}

export const fetchConfig = async () => {
  const response = await fetch('/api/config')
  if (!response.ok) throw new Error(`读取配置失败 (${response.status})`)
  return response.json()
}

export const sendVrHeadsetCommand = (deviceIndex, commandIndex) =>
  post('/api/vr-headset/command', { deviceIndex, commandIndex })

export const sendSixAxisCommand = (cellIndex, commandIndex) =>
  post('/api/six-axis/command', { cellIndex, commandIndex })

export const sendHomeAction = (action) => post('/api/home/action', { action })

/**
 * 连接后端 WebSocket，接收 VR 头显状态推送。断线后自动重连。
 * @returns {() => void} 取消订阅
 */
export function connectStatusStream (handlers = {}) {
  let socket = null
  let retryTimer = null
  let closed = false

  const open = () => {
    if (closed) return
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    socket = new WebSocket(`${protocol}//${location.host}/ws`)

    socket.addEventListener('message', (event) => {
      let message
      try {
        message = JSON.parse(event.data)
      } catch {
        return
      }
      if (message.type === 'vr-status') handlers.onVrStatus?.(message.statuses)
      else if (message.type === 'log') handlers.onLog?.(message)
    })

    socket.addEventListener('open', () => handlers.onOpen?.())
    socket.addEventListener('close', () => {
      handlers.onClose?.()
      if (!closed) retryTimer = setTimeout(open, 2000)
    })
    socket.addEventListener('error', () => socket?.close())
  }

  open()

  return () => {
    closed = true
    clearTimeout(retryTimer)
    socket?.close()
  }
}
