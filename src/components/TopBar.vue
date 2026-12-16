<script setup>
import { ArrowLeft } from 'lucide-vue-next'

defineProps({
  title: { type: String, required: true },
  showBack: { type: Boolean, default: true },
  align: { type: String, default: 'center' },
})

const emit = defineEmits(['back'])
</script>

<template>
  <header class="bar bar--sticky">
    <button
      v-if="showBack"
      class="icon-button"
      type="button"
      aria-label="返回"
      @click="emit('back')"
    >
      <ArrowLeft :size="22" aria-hidden="true" />
    </button>
    <h1 class="bar-title" :class="{ 'bar-title--left': align === 'left' }">{{ title }}</h1>
    <slot name="right">
      <span v-if="align === 'center' && showBack" class="bar-spacer" aria-hidden="true"></span>
    </slot>
  </header>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 48px;
}

.bar-title {
  flex: 1;
  margin: 0;
  text-align: center;
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.bar-title--left {
  text-align: left;
  font-size: 1.1rem;
}

.bar-spacer {
  flex: 0 0 48px;
}
</style>
