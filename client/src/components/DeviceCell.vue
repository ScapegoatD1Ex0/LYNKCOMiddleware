<script setup>
defineProps({
  /** 第一行：IP:端口 + 编号 */
  title: { type: String, required: true },
  /** 第二行：连接状态。不传则不渲染该行（六轴页面用） */
  status: { type: Object, default: null },
  /** 按钮列表，每项 { label, commandIndex } */
  buttons: { type: Array, required: true },
  disabled: { type: Boolean, default: false }
})

defineEmits(['command'])
</script>

<template>
  <div class="device-cell">
    <div class="device-cell__title">{{ title }}</div>

    <div v-if="status" class="device-cell__status" :class="`device-cell__status--${status.tone}`">
      {{ status.text }}
    </div>

    <div class="device-cell__buttons">
      <button
        v-for="button in buttons"
        :key="button.commandIndex"
        class="control-button"
        :disabled="disabled"
        @click="$emit('command', button.commandIndex)"
      >
        {{ button.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.device-cell {
  display: flex;
  flex-direction: column;
  padding: 0 0 12px;
  overflow: hidden;
  background: var(--color-cell);
  border-radius: 6px;
}

.device-cell__title {
  padding: 12px 10px;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  background: var(--color-cell-header);
}

.device-cell__status {
  padding: 8px 10px;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  letter-spacing: 0.5px;
}

.device-cell__status--online {
  color: var(--color-status-online);
}

.device-cell__status--offline {
  color: var(--color-status-offline);
}

.device-cell__status--waiting {
  color: var(--color-status-waiting);
}

.device-cell__buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 12px;
}
</style>
