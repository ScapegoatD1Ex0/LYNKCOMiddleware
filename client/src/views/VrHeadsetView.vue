<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import DeviceCell from '../components/DeviceCell.vue'
import PageLogo from '../components/PageLogo.vue'
import { connectStatusStream, fetchConfig, sendVrHeadsetCommand } from '../services/api.js'

const router = useRouter()

const config = ref(null)
const statuses = ref([])
const sending = ref(false)
const errorMessage = ref('')

/** 0=play 1=pause 2=stop 3=reset，与后端 VR_COMMAND 对应 */
const VR_BUTTONS = [
  { commandIndex: 0, label: '播放' },
  { commandIndex: 1, label: '暂停' },
  { commandIndex: 2, label: '停止' },
  { commandIndex: 3, label: '重置' }
]

const computeStatus = (entry) => {
  if (!entry) return { text: '等待中…', tone: 'waiting' }
  if (entry.status === 'disconnected') return { text: 'disconnected', tone: 'offline' }
  if (entry.status === 'waiting') return { text: '等待中…', tone: 'waiting' }
  return { text: entry.status, tone: 'online' }
}

const loadConfig = async () => {
  try {
    config.value = await fetchConfig()
    statuses.value = config.value.vrHeadset.devices.map((device) => ({
      ...device,
      status: 'waiting',
      connected: false
    }))
  } catch (error) {
    errorMessage.value = error.message
  }
}

const send = async (deviceIndex, commandIndex) => {
  if (sending.value) return
  sending.value = true
  try {
    await sendVrHeadsetCommand(deviceIndex, commandIndex)
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    sending.value = false
  }
}

let disconnect
onMounted(async () => {
  await loadConfig()
  disconnect = connectStatusStream({
    onVrStatus: (next) => {
      // 保留 configs 里的设备顺序，长度按 json 走
      statuses.value = next
    }
  })
})

onBeforeUnmount(() => disconnect?.())
</script>

<template>
  <div class="page page--vr">
    <PageLogo />
    <h1 class="page__title">VR头显控制</h1>
    <button class="page__close" @click="router.push('/')">×</button>

    <p v-if="errorMessage" class="page__error">{{ errorMessage }}</p>

    <div v-if="config" class="device-grid">
      <DeviceCell
        v-for="entry in statuses"
        :key="entry.no"
        :title="`${entry.ip}:${entry.port} (#${entry.no})`"
        :status="computeStatus(entry)"
        :buttons="VR_BUTTONS"
        :disabled="sending"
        @command="(cmd) => send(entry.index, cmd)"
      />
    </div>
    <p v-else class="page__loading">加载中…</p>
  </div>
</template>

<style scoped>
.page--vr {
  /* 背景由 .page 提供（品牌紫 + 渐变） */
}

.device-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 18px 14px;
  max-width: 1200px;
  margin: 0 auto;
}

.page__error {
  color: var(--color-status-offline);
  text-align: center;
  margin: -16px 0 24px;
}

.page__loading {
  text-align: center;
  color: var(--color-status-waiting);
}

@media (max-width: 900px) {
  .device-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 520px) {
  .device-grid {
    grid-template-columns: 1fr;
  }
}
</style>
