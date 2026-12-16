<script setup>
import { computed } from 'vue'
import { Info } from 'lucide-vue-next'
import { buildBasicInfoItems } from '../study/kanji.js'
import SectionCard from './SectionCard.vue'

const props = defineProps({
  kanji: { type: Object, default: null },
})

const items = computed(() => buildBasicInfoItems(props.kanji))

function isWide(label) {
  return label === '語境標籤' || label === '名乗り讀音'
}
</script>

<template>
  <SectionCard v-if="items.length > 0" title="基本資訊" :icon="Info" aria-label="基本資訊">
    <div class="basic-grid">
      <div
        v-for="item in items"
        :key="item.label"
        class="basic-cell"
        :class="{ 'basic-cell--wide': isWide(item.label) }"
      >
        <span class="basic-label">{{ item.label }}</span>
        <span class="basic-value">{{ item.value }}</span>
      </div>
    </div>
  </SectionCard>
</template>

<style scoped>
.basic-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.basic-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--surface-strong);
  min-width: 0;
}

.basic-cell--wide {
  grid-column: 1 / -1;
}

.basic-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--muted);
  letter-spacing: 0.04em;
}

.basic-value {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
</style>
