import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// configs/ 是整个项目唯一的配置数据源，位于仓库根目录（web/ 的上一级）。
export const CONFIGS_DIR = resolve(fileURLToPath(new URL('../../configs', import.meta.url)))

/** Unity 侧的指令索引约定，见 HomeManager.cs / VRHeadsetManager.cs */
export const VR_COMMAND = { PLAY: 0, PAUSE: 1, STOP: 2, RESET: 3, CHECK: 4 }
/** 见 SixAxisManager.cs，注意 3 号是 "Go" 但语义是「降下」 */
export const SIX_AXIS_COMMAND = { START: 0, STOP: 1, UP: 2, DOWN: 3, BACK: 4 }

/** 对应 Unity Constant.COMMAND_DELAY_MSEC */
export const COMMAND_DELAY_MSEC = 200

async function readJson (fileName) {
  const filePath = resolve(CONFIGS_DIR, fileName)
  try {
    return JSON.parse(await readFile(filePath, 'utf8'))
  } catch (error) {
    throw new Error(`读取配置失败 ${filePath}\n${error.message}`)
  }
}

function normalizeDevices (rawDevices, fileName) {
  if (!Array.isArray(rawDevices) || rawDevices.length === 0) {
    throw new Error(`${fileName} 里的 devices 不能为空`)
  }
  return rawDevices.map((device, index) => {
    if (!device?.ip || !device?.port) {
      throw new Error(`${fileName} 里第 ${index + 1} 个 device 缺少 ip 或 port`)
    }
    return {
      index,
      no: index + 1,
      ip: String(device.ip),
      port: Number(device.port)
    }
  })
}

export async function loadVrHeadsetConfig () {
  const raw = await readJson('vrheadset.json')
  return {
    devices: normalizeDevices(raw.devices, 'vrheadset.json'),
    commands: raw.commands ?? [],
    // 心跳间隔，秒
    heartbeatPacketTime: Number(raw.heartbeat_packet_time ?? 5),
    // 后端 UDP socket 绑定的本地端口。收发共用这一个 socket，
    // 因此发送源端口恒等于它，设备「原路返回」的回执必然落回这里。
    // 填 0 表示交给系统随机分配（仍然是同一个 socket 收发）。
    localPort: Number(raw.local_port ?? 0)
  }
}

export async function loadSixAxisConfig () {
  const raw = await readJson('sixaxis.json')
  const devices = normalizeDevices(raw.devices, 'sixaxis.json')
  return {
    // 六轴所有 Cell 共用 devices[0] 的地址，靠指令后缀区分设备
    target: devices[0],
    devices,
    commands: raw.commands ?? [],
    cellCount: Number(raw.cell_count ?? devices.length)
  }
}

export async function loadAllConfigs () {
  const [vrHeadset, sixAxis] = await Promise.all([loadVrHeadsetConfig(), loadSixAxisConfig()])
  return { vrHeadset, sixAxis }
}
