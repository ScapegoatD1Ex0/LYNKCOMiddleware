import { EventEmitter } from 'node:events'
import { UdpEndpoint } from './udp-endpoint.js'

/**
 * 六轴模拟器控制服务。
 *
 * 与 VR 头显不同：所有 Cell 共用 devices[0] 的 IP:端口，
 * 靠指令后缀区分是哪一台（源自 Unity SixAxisManager.cs）：
 *   单台 -> command + (cellIndex + 1)   例如 "up3"
 *   全部 -> command + "all"             例如 "upall"
 *
 * 该设备不回执、不需要心跳，只做单向发送。
 */
export class SixAxisService extends EventEmitter {
  #endpoint

  constructor (config) {
    super()
    this.config = config
    this.#endpoint = new UdpEndpoint({ localPort: 0, name: '六轴' })
    this.#endpoint.on('log', (text) => this.emit('log', text))
    this.#endpoint.on('error', (error) => this.emit('log', `[六轴] socket 错误: ${error.message}`))
  }

  async start () {
    await this.#endpoint.bind()
  }

  stop () {
    this.#endpoint.close()
  }

  #resolveCommand (commandIndex, suffix) {
    const command = this.config.commands[commandIndex]
    if (!command) throw new Error(`没有编号为 ${commandIndex} 的指令`)
    return `${command}${suffix}`
  }

  async sendCommand (cellIndex, commandIndex) {
    if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= this.config.cellCount) {
      throw new Error(`没有编号为 ${cellIndex} 的六轴设备`)
    }
    const { ip, port } = this.config.target
    const realCommand = this.#resolveCommand(commandIndex, cellIndex + 1)
    await this.#endpoint.send(ip, port, realCommand)
    return { target: `${ip}:${port}`, command: realCommand }
  }

  async sendAllCommand (commandIndex) {
    const { ip, port } = this.config.target
    const realCommand = this.#resolveCommand(commandIndex, 'all')
    await this.#endpoint.send(ip, port, realCommand)
    return { target: `${ip}:${port}`, command: realCommand }
  }
}
