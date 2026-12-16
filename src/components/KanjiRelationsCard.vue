<script setup>
import { computed } from 'vue'
import { Network } from 'lucide-vue-next'
import SectionCard from './SectionCard.vue'

const props = defineProps({
  relations: {
    type: Object,
    default: () => ({
      similar: [],
      sameRadical: { items: [], total: 0 },
      sameOnyomi: { items: [], total: 0 },
    }),
  },
  radical: { type: String, default: '' },
  onyomi: { type: String, default: '' },
})

const emit = defineEmits(['select'])

const hasAny = computed(() => {
  const r = props.relations
  return (
    (r?.similar?.length ?? 0) > 0 ||
    (r?.sameRadical?.items?.length ?? 0) > 0 ||
    (r?.sameOnyomi?.items?.length ?? 0) > 0
  )
})

function openItem(id) {
  if (id) emit('select', id)
}
</script>

<template>
  <SectionCard v-if="hasAny" title="關聯字群" :icon="Network" aria-label="關聯字群跳轉">
    <div v-if="relations.similar.length > 0" class="rel-group">
      <div class="rel-group-head">
        <h3 class="sub-heading">形近字對比字群</h3>
      </div>
      <div class="rel-chips">
        <template v-for="chip in relations.similar" :key="`sim-${chip.kanji}`">
          <button
            v-if="chip.id"
            type="button"
            class="rel-chip"
            @click="openItem(chip.id)"
          >
            <span class="rel-kanji">{{ chip.kanji }}</span>
            <span v-if="chip.level" class="rel-level" :class="`rel-level--${chip.levelTone}`">
              {{ chip.level }}
            </span>
            <span v-if="chip.reading" class="rel-reading">{{ chip.reading }}</span>
          </button>
          <span v-else class="rel-chip rel-chip--static" title="未收錄於站內漢字庫">
            <span class="rel-kanji">{{ chip.kanji }}</span>
            <span class="rel-reading">站外參考</span>
          </span>
        </template>
      </div>
    </div>

    <div v-if="relations.sameRadical.items.length > 0" class="rel-group">
      <div class="rel-group-head">
        <h3 class="sub-heading">同部首字群</h3>
        <span class="rel-meta">
          {{ radical }} 部 · 共 {{ relations.sameRadical.total }} 字
        </span>
      </div>
      <div class="rel-chips">
        <button
          v-for="chip in relations.sameRadical.items"
          :key="`rad-${chip.id}`"
          type="button"
          class="rel-chip"
          @click="openItem(chip.id)"
        >
          <span class="rel-kanji">{{ chip.kanji }}</span>
          <span v-if="chip.level" class="rel-level" :class="`rel-level--${chip.levelTone}`">
            {{ chip.level }}
          </span>
        </button>
      </div>
    </div>

    <div v-if="relations.sameOnyomi.items.length > 0" class="rel-group">
      <div class="rel-group-head">
        <h3 class="sub-heading">同音讀字群</h3>
        <span class="rel-meta">
          {{ onyomi }} · 共 {{ relations.sameOnyomi.total }} 字
        </span>
      </div>
      <div class="rel-chips">
        <button
          v-for="chip in relations.sameOnyomi.items"
          :key="`on-${chip.id}`"
          type="button"
          class="rel-chip"
          @click="openItem(chip.id)"
        >
          <span class="rel-kanji">{{ chip.kanji }}</span>
          <span v-if="chip.level" class="rel-level" :class="`rel-level--${chip.levelTone}`">
            {{ chip.level }}
          </span>
        </button>
      </div>
    </div>
  </SectionCard>
</template>

<style scoped>
.rel-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rel-group + .rel-group {
  border-top: 1px dashed var(--line);
  padding-top: 14px;
  margin-top: 4px;
}

.rel-group-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.rel-meta {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--muted);
}

.rel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.rel-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.rel-chip:hover {
  background: var(--accent-tint);
  border-color: var(--accent);
}

.rel-chip--static {
  cursor: default;
  opacity: 0.75;
}

.rel-chip--static:hover {
  background: var(--surface-strong);
  border-color: var(--line);
}

.rel-kanji {
  font-size: 1.08rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--accent);
}

.rel-level {
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.35;
}

.rel-level--green {
  color: var(--tone-green);
  background: var(--tone-green-bg);
  border-color: var(--tone-green-border);
}

.rel-level--blue {
  color: var(--tone-blue);
  background: var(--tone-blue-bg);
  border-color: var(--tone-blue-border);
}

.rel-level--purple {
  color: var(--tone-purple);
  background: var(--tone-purple-bg);
  border-color: var(--tone-purple-border);
}

.rel-level--red {
  color: var(--tone-red);
  background: var(--tone-red-bg);
  border-color: var(--tone-red-border);
}

.rel-level--amber {
  color: var(--tone-amber);
  background: var(--tone-amber-bg);
  border-color: var(--tone-amber-border);
}

.rel-reading {
  font-size: 0.76rem;
  color: var(--ink-soft);
}
</style>
