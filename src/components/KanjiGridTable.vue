<script setup>
import { ChevronRight } from 'lucide-vue-next'
import { formatKanjiCellTitle } from '../study/kanji.js'

defineProps({
  groups: { type: Array, required: true },
  currentKanjiId: { type: String, default: null },
})

const emit = defineEmits(['select'])
</script>

<template>
  <div class="kanji-table">
    <div v-for="group in groups" :key="group.category" class="kanji-table-group">
      <h2 class="kanji-table-category">{{ group.category }} · {{ group.items.length }}</h2>
      <div class="kanji-table-grid" role="list" :aria-label="`${group.category} 漢字總表`">
        <button
          v-for="item in group.items"
          :key="item.id"
          type="button"
          role="listitem"
          class="kanji-table-cell"
          :class="{
            'kanji-table-cell--current': item.id === currentKanjiId,
            'kanji-table-cell--compare': item.kind === 'compare',
          }"
          :title="formatKanjiCellTitle(item)"
          :aria-label="formatKanjiCellTitle(item)"
          @click="emit('select', item.id)"
        >
          <template v-if="item.kind === 'compare'">
            <span class="kanji-table-compare-body">
              <span class="kanji-table-compare-title">
                <span
                  v-for="(part, pIdx) in item.titleParts"
                  :key="pIdx"
                  :class="{ 'kanji-table-hit': part.highlight }"
                >{{ part.text }}</span>
              </span>
              <span v-if="item.summary" class="kanji-table-compare-summary">
                {{ item.summary }}
              </span>
            </span>
            <ChevronRight class="kanji-table-chevron" :size="16" aria-hidden="true" />
          </template>

          <span v-else class="kanji-table-char">
            <span
              v-for="(part, pIdx) in item.titleParts"
              :key="pIdx"
              :class="{ 'kanji-table-hit': part.highlight }"
            >{{ part.text }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kanji-table {
  display: flex;
  flex-direction: column;
}

.kanji-table-group {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  content-visibility: auto;
  contain-intrinsic-size: auto 360px;
}

.kanji-table-category {
  margin: 10px 0 2px;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--ink-soft);
}

.kanji-table-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 1px;
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: clip;
  background: var(--line);
}

.kanji-table-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50px;
  padding: 4px 2px;
  border: 0;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.kanji-table-cell:hover {
  background: var(--accent-tint);
  color: var(--accent);
}

.kanji-table-cell--current {
  background: var(--accent-tint);
  color: var(--accent);
  box-shadow: inset 0 0 0 1.5px var(--accent);
}

.kanji-table-cell--compare {
  grid-column: 1 / -1;
  justify-content: space-between;
  gap: 10px;
  min-height: 48px;
  padding: 10px 12px;
  text-align: left;
}

.kanji-table-char {
  font-size: 1.35rem;
  font-weight: 700;
  line-height: 1;
}

.kanji-table-hit {
  color: var(--error);
  font-weight: 700;
}

.kanji-table-compare-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kanji-table-compare-title {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--accent);
  line-height: 1.35;
}

.kanji-table-compare-summary {
  font-size: 0.8rem;
  color: var(--ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kanji-table-chevron {
  flex: 0 0 auto;
  color: var(--muted);
}

@media (max-width: 550px) {
  .kanji-table-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

@media (max-width: 350px) {
  .kanji-table-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
</style>
