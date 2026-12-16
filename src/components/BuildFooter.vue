<script setup>
import { APP_CONFIG } from '../config/app.js'

defineProps({
  feedback: { type: Boolean, default: false },
})

defineEmits(['open'])
</script>

<template>
  <footer class="build-footer">
    <button v-if="feedback" class="footer-feedback" type="button" @click="$emit('open')">
      {{ APP_CONFIG.feedbackText }}
    </button>
    <button class="footer-link" type="button" @click="$emit('open')">
      {{ APP_CONFIG.creditText }}
    </button>
  </footer>
</template>

<style scoped>
.build-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
  padding-bottom: 8px;
}

.build-footer button {
  border: 0;
  background: none;
  color: var(--ink-soft);
  font: inherit;
  font-size: 13px;
  padding: 8px 14px;
  cursor: pointer;
  min-height: 36px;
}

.build-footer .footer-feedback {
  color: var(--accent);
  font-weight: 600;
}
</style>
