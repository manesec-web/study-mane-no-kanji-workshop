<script setup>
import { inject, onBeforeUnmount, ref } from 'vue'

const props = defineProps({
  kanjiId: { type: String, default: '' },
})

const store = inject('store')
const copied = ref(false)
let timer = null

async function copy() {
  const result = await store.send('link.copy', { kanjiId: props.kanjiId })
  if (!result.ok) return
  copied.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    copied.value = false
  }, 1600)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button class="copy-link" type="button" @click="copy">
    {{ copied ? '已複製鏈接' : '分享' }}
  </button>
</template>

<style scoped>
.copy-link {
  flex: 0 0 auto;
  padding: 4px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-soft);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: background-color 140ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .copy-link:hover {
    background: var(--tint);
  }
}

@media (prefers-reduced-motion: reduce) {
  .copy-link {
    transition: none;
  }
}
</style>
