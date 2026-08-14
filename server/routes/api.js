import { Router } from 'express'
import { SIX_AXIS_COMMAND, VR_COMMAND } from '../lib/config-loader.js'

/** 对齐 Unity HomeManager.cs 的 6 个一键方法 */
const HOME_ACTIONS = {
  start: { vr: VR_COMMAND.PLAY, sixAxis: SIX_AXIS_COMMAND.START },
  stop: { vr: VR_COMMAND.STOP, sixAxis: SIX_AXIS_COMMAND.STOP },
  up: { sixAxis: SIX_AXIS_COMMAND.UP },
  down: { sixAxis: SIX_AXIS_COMMAND.DOWN },
  back: { sixAxis: SIX_AXIS_COMMAND.BACK },
  reset: { vr: VR_COMMAND.RESET }
}

const asInt = (value) => (typeof value === 'number' ? value : Number.parseInt(value, 10))

function wrap (handler) {
  return (req, res) => {
    Promise.resolve(handler(req, res))
      .then((payload) => res.json({ ok: true, ...payload }))
      .catch((error) => res.status(400).json({ ok: false, error: error.message }))
  }
}

export function createApiRouter ({ vrHeadsetService, sixAxisService, configs }) {
  const router = Router()

  router.get('/config', (req, res) => {
    res.json({
      vrHeadset: {
        devices: configs.vrHeadset.devices,
        commands: configs.vrHeadset.commands,
        heartbeatPacketTime: configs.vrHeadset.heartbeatPacketTime,
        localPort: configs.vrHeadset.localPort
      },
      sixAxis: {
        target: configs.sixAxis.target,
        commands: configs.sixAxis.commands,
        cellCount: configs.sixAxis.cellCount
      }
    })
  })

  router.get('/vr-headset/status', (req, res) => {
    res.json({ ok: true, statuses: vrHeadsetService.getStatuses() })
  })

  router.post('/vr-headset/command', wrap(async (req) => {
    const { deviceIndex, commandIndex } = req.body ?? {}
    const command = asInt(commandIndex)
    if (deviceIndex === 'all') return { result: await vrHeadsetService.sendAllCommand(command) }
    return { result: await vrHeadsetService.sendCommand(asInt(deviceIndex), command) }
  }))

  router.post('/six-axis/command', wrap(async (req) => {
    const { cellIndex, commandIndex } = req.body ?? {}
    const command = asInt(commandIndex)
    if (cellIndex === 'all') return { result: await sixAxisService.sendAllCommand(command) }
    return { result: await sixAxisService.sendCommand(asInt(cellIndex), command) }
  }))

  router.post('/home/action', wrap(async (req) => {
    const { action } = req.body ?? {}
    const plan = HOME_ACTIONS[action]
    if (!plan) throw new Error(`未知的一键操作 "${action}"`)

    // 六轴是单条 xxxall，瞬时完成；VR 是逐台间隔 200ms。并发触发以贴合 Unity 的行为。
    const tasks = []
    if (plan.sixAxis !== undefined) tasks.push(sixAxisService.sendAllCommand(plan.sixAxis))
    if (plan.vr !== undefined) tasks.push(vrHeadsetService.sendAllCommand(plan.vr))
    const results = await Promise.all(tasks)
    return { action, results }
  }))

  return router
}
