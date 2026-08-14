<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { sendHomeAction } from '../services/api.js'
import PageLogo from '../components/PageLogo.vue'

const router = useRouter()

/** 与 HomeManager.cs 6 个方法一一对应 */
const HOME_ACTIONS = [
  { id: 'start', label: '一键开始' },
  { id: 'stop', label: '一键停止' },
  { id: 'up', label: '一键压杆升起' },
  { id: 'down', label: '一键压杆降下' },
  { id: 'back', label: '一键回正' },
  { id: 'reset', label: '一键重置' }
]

const running = ref(null)
const lastResult = ref('')

const runAction = async (action) => {
  if (running.value) return
  running.value = action
  lastResult.value = ''
  try {
    const result = await sendHomeAction(action)
    const summary = (result.results ?? [])
      .map((entry) => `${entry.target}  ←  ${entry.command}`)
      .join('\n')
    lastResult.value = summary
  } catch (error) {
    lastResult.value = `失败：${error.message}`
  } finally {
    running.value = null
  }
}
</script>

<template>
  <div class="page page--home">
    <PageLogo />
    <h1 class="page__title">控制面板</h1>

    <div class="home-grid">
      <section class="home-section">
        <h2 class="home-section__title">切换页面</h2>
        <button class="control-button home-nav" @click="router.push('/vr-headset')">VR头显</button>
        <button class="control-button home-nav" @click="router.push('/six-axis')">六轴模拟器</button>
      </section>

      <section class="home-section">
        <h2 class="home-section__title">便捷控制</h2>
        <button
          v-for="action in HOME_ACTIONS"
          :key="action.id"
          class="control-button"
          :disabled="running !== null"
          @click="runAction(action.id)"
        >
          {{ running === action.id ? '执行中…' : action.label }}
        </button>
        <pre v-if="lastResult" class="home-result">{{ lastResult }}</pre>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page--home {
  /* 背景由 .page 提供（品牌紫 + 渐变） */
}

.home-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 60px;
  max-width: 900px;
  margin: 0 auto;
}

.home-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.home-section__title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 500;
  text-align: center;
  letter-spacing: 1px;
}

.home-nav {
  padding: 16px;
  font-size: 18px;
}

.home-result {
  margin: 12px 0 0;
  padding: 12px;
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: 12px;
  white-space: pre-wrap;
  color: #b5e3c5;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 4px;
}

@media (max-width: 720px) {
  .home-grid {
    grid-template-columns: 1fr;
  }
}
</style>
