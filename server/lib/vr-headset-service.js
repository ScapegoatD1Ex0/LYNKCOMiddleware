import { EventEmitter } from 'node:events'
import { COMMAND_DELAY_MSEC, VR_COMMAND } from './config-loader.js'
import { UdpEndpoint, delay } from './udp-endpoint.js'

const STATUS_WAITING = 'waiting'
const STATUS_DISCONNECTED = 'disconnected'

/**
 * VR 头显控制服务。
 *
 * 每台头显有独立 IP，指令原样发送（不拼编号）。
 * 每 heartbeatPacketTime 秒向全部头显发一次 check：
 *   - 收到回执  -> 状态 = 回执原文（前端绿色显示）
 *   - 下一次 check 发出前仍无回执 -> 状态 = disconnected（前端红色显示）
 */
export class VrHeadsetService extends EventEmitter {
  #endpoint
  #timer = null

  constructor (config) {
    super()
    this.config = config
    this.devices = config.devices.map((device) => ({
      ...device,
      status: STATUS_WAITING,
      connected: false,
      repliedSinceLastCheck: false,
      checkSent: false,
      updatedAt: null
    }))

    this.#endpoint = new UdpEndpoint({ localPort: config.localPort, name: 'VR' })
    this.#endpoint.on('log', (text) => this.emit('log', text))
    this.#endpoint.on('error', (error) => this.emit('log', `[VR] socket 错误: ${error.message}`))
    this.#endpoint.on('message', (text, rinfo) => this.#handleReply(text, rinfo))
  }

  async start () {
    await this.#endpoint.bind()
    if (this.config.heartbeatPacketTime > 0) {
      this.#tick()
      this.#timer = setInterval(() => this.#tick(), this.config.heartbeatPacketTime * 1000)
    } else {
      this.emit('log', '[VR] heartbeat_packet_time 为 0，心跳已停用')
    }
  }

  stop () {
    if (this.#timer) clearInterval(this.#timer)
    this.#timer = null
    this.#endpoint.close()
  }

  getStatuses () {
    return this.devices.map(({ index, no, ip, port, status, connected, updatedAt }) => ({
      index, no, ip, port, status, connected, updatedAt
    }))
  }

  async sendCommand (deviceIndex, commandIndex) {
    const device = this.devices[deviceIndex]
    const command = this.config.commands[commandIndex]
    if (!device) throw new Error(`没有编号为 ${deviceIndex} 的头显`)
    if (!command) throw new Error(`没有编号为 ${commandIndex} 的指令`)
    await this.#sendWithRepeat(device, command, commandIndex)
    return { target: `${device.ip}:${device.port}`, command }
  }

  /** 群发。对齐 Unity SendAllCommand：逐台发送，每台之间间隔 200ms */
  async sendAllCommand (commandIndex) {
    const command = this.config.commands[commandIndex]
    if (!command) throw new Error(`没有编号为 ${commandIndex} 的指令`)
    for (const device of this.devices) {
      await this.#sendWithRepeat(device, command, commandIndex)
      await delay(COMMAND_DELAY_MSEC)
    }
    return { target: `全部 ${this.devices.length} 台`, command }
  }

  // ==================================================

  /** 现场要求：reset 指令需连续发送两遍，其他指令单次 */
  #repeatCountFor (commandIndex) {
    return commandIndex === VR_COMMAND.RESET ? 2 : 1
  }

  /** reset 连发两遍之间的间隔（毫秒）；其他指令不发连发，间隔为 0 */
  #interSendGapMsFor (commandIndex) {
    return commandIndex === VR_COMMAND.RESET ? 1000 : 0
  }

  async #sendWithRepeat (device, command, commandIndex) {
    const count = this.#repeatCountFor(commandIndex)
    const gapMs = this.#interSendGapMsFor(commandIndex)
    for (let i = 0; i < count; i++) {
      await this.#endpoint.send(device.ip, device.port, command)
      if (i < count - 1) await delay(gapMs)
    }
  }

  // ==================================================

  #tick () {
    for (const device of this.devices) {
      // 上一轮 check 已发出、却没等到回执 -> 判定掉线。首轮 checkSent 为 false，不误判。
      if (device.checkSent && !device.repliedSinceLastCheck) {
        this.#setStatus(device, STATUS_DISCONNECTED, false)
      }
      device.repliedSinceLastCheck = false
      device.checkSent = true
    }
    this.#broadcast()
    this.sendAllCheck()
  }

  async sendAllCheck () {
    const command = this.config.commands[VR_COMMAND.CHECK]
    if (!command) {
      this.emit('log', '[VR] commands 中缺少 check 指令，心跳跳过')
      return
    }
    for (const device of this.devices) {
      await this.#endpoint.send(device.ip, device.port, command)
    }
  }

  #handleReply (text, rinfo) {
    const device = this.devices.find((item) => item.ip === rinfo.address)
    if (!device) {
      this.emit('log', `[VR] 收到未知来源回执 ${rinfo.address}:${rinfo.port} -> "${text}"`)
      return
    }
    device.repliedSinceLastCheck = true
    this.emit('log', `[VR] #${device.no} ${device.ip} 回执 "${text.trim()}"`)
    this.#setStatus(device, text.trim() || 'unknown', true)
    this.#broadcast()
  }

  #setStatus (device, status, connected) {
    device.status = status
    device.connected = connected
    device.updatedAt = Date.now()
  }

  #broadcast () {
    this.emit('status', this.getStatuses())
  }
}
