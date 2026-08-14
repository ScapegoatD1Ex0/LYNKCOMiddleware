<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import DeviceCell from '../components/DeviceCell.vue'
import PageLogo from '../components/PageLogo.vue'
import { fetchConfig, sendSixAxisCommand } from '../services/api.js'

const router = useRouter()

const config = ref(null)
const sending = ref(false)
const errorMessage = ref('')

/** 与后端 SIX_AXIS_COMMAND 一致：0=start 1=stop 2=up 3=Go(降下) 4=back */
const SIX_AXIS_BUTTONS = [
  { commandIndex: 0, label: '开始' },
  { commandIndex: 1, label: '停止' },
  { commandIndex: 2, label: '升起' },
  { commandIndex: 3, label: '降下' },
  { commandIndex: 4, label: '回正' }
]

const loadConfig = async () => {
  try {
    config.value = await fetchConfig()
  } catch (error) {
    errorMessage.value = error.message
  }
}

const send = async (cellIndex, commandIndex) => {
  if (sending.value) return
  sending.value = true
  try {
    await sendSixAxisCommand(cellIndex, commandIndex)
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    sending.value = false
  }
}

onMounted(loadConfig)
</script>

<template>
  <div class="page page--sixaxis">
    <PageLogo />
    <h1 class="page__title">六轴模拟器控制</h1>
    <button class="page__close" @click="router.push('/')">×</button>

    <p v-if="errorMessage" class="page__error">{{ errorMessage }}</p>

    <div v-if="config" class="device-grid">
      <DeviceCell
        v-for="no in config.sixAxis.cellCount"
        :key="no"
        :title="`${config.sixAxis.target.ip}:${config.sixAxis.target.port} (${no})`"
        :buttons="SIX_AXIS_BUTTONS"
        :disabled="sending"
        @command="(cmd) => send(no - 1, cmd)"
      />
    </div>
    <p v-else class="page__loading">加载中…</p>
  </div>
</template>

<style scoped>
.page--sixaxis {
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
