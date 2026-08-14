import dgram from 'node:dgram'
import { EventEmitter } from 'node:events'

/**
 * 一个长期存在的 UDP 端点：发送和接收共用同一个 socket。
 *
 * 这是 VR 头显能收到回执的关键 —— socket 绑定在固定端口后，
 * 每次 send 的源端口都等于该端口，设备把回执「原路发回」就会落进同一个 socket。
 */
export class UdpEndpoint extends EventEmitter {
  #socket = null

  constructor ({ localPort = 0, name = 'udp' } = {}) {
    super()
    this.localPort = localPort
    this.name = name
  }

  bind () {
    return new Promise((resolve, reject) => {
      const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true })

      socket.on('message', (buffer, rinfo) => {
        this.emit('message', buffer.toString('utf8'), rinfo)
      })

      socket.on('error', (error) => {
        this.emit('error', error)
      })

      socket.once('listening', () => {
        const address = socket.address()
        this.#socket = socket
        this.emit('log', `[${this.name}] UDP 已绑定 ${address.address}:${address.port}`)
        resolve(address)
      })

      socket.once('error', reject)
      socket.bind(this.localPort)
    })
  }

  /** @returns {Promise<void>} */
  send (ip, port, message) {
    return new Promise((resolve) => {
      if (!this.#socket) {
        this.emit('log', `[${this.name}] socket 未就绪，丢弃指令 "${message}"`)
        resolve()
        return
      }
      const payload = Buffer.from(message, 'utf8')
      this.#socket.send(payload, 0, payload.length, port, ip, (error) => {
        if (error) {
          this.emit('log', `[${this.name}] 发送失败 -> ${ip}:${port} "${message}" : ${error.message}`)
        } else {
          this.emit('log', `[${this.name}] 已发送 "${message}" -> ${ip}:${port}`)
        }
        resolve()
      })
    })
  }

  close () {
    if (this.#socket) {
      this.#socket.close()
      this.#socket = null
    }
  }
}

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
