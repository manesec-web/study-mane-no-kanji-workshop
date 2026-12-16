<script setup>
import { computed, inject, onMounted, watch } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { buildKanjiRelations, buildKanjiTags, findKanji, neighborKanji } from '../study/kanji.js'
import { splitBlocksBeforeHeading } from '../study/markdown.js'
import TopBar from '../components/TopBar.vue'
import StickyFooter from '../components/StickyFooter.vue'
import CopyLink from '../components/CopyLink.vue'
import MarkdownBlocks from '../components/MarkdownBlocks.vue'
import KanjiStrokeCompare from '../components/KanjiStrokeCompare.vue'
import KanjiBasicInfo from '../components/KanjiBasicInfo.vue'
import KanjiRelationsCard from '../components/KanjiRelationsCard.vue'

const store = inject('store')
const session = store.session

const kanji = computed(() => findKanji(session.kanjiList, session.currentKanjiId))
const neighbors = computed(() =>
  neighborKanji(session.kanjiList, session.currentKanjiId),
)
const tags = computed(() => buildKanjiTags(kanji.value))
const strokeData = computed(() =>
  kanji.value ? session.kanjiStrokes[kanji.value.id] ?? null : null,
)
const blocks = computed(() => {
  if (!kanji.value) return []
  return session.kanjiBlocks[kanji.value.id] ?? kanji.value.blocks ?? []
})
const splitBlocks = computed(() =>
  splitBlocksBeforeHeading(blocks.value, '進階與實用補充'),
)
const relations = computed(() =>
  buildKanjiRelations(session.kanjiList, kanji.value),
)

const topTitle = computed(() => {
  if (!kanji.value) return '漢字筆記'
  return kanji.value.kind === 'compare'
    ? kanji.value.kanji
    : `漢字「${kanji.value.kanji}」`
})

const glyphSizeClass = computed(() => {
  if (!kanji.value) return ''
  const len = kanji.value.kanji.length
  if (kanji.value.kind === 'compare' || len >= 6) return 'kanji-glyph--long'
  if (len >= 3) return 'kanji-glyph--medium'
  return ''
})

watch(
  () => session.currentKanjiId,
  () => window.scrollTo({ top: 0, behavior: 'auto' }),
)

onMounted(() => window.scrollTo({ top: 0, behavior: 'auto' }))

function back() {
  store.send('kanji.back')
}

function backToList() {
  store.send('nav.go', { screen: 'learn' })
}

function goPrev() {
  store.send('kanji.prev')
}

function goNext() {
  store.send('kanji.next')
}

function retryLoad() {
  if (kanji.value) {
    store.send('kanji.open', { id: kanji.value.id })
  }
}

function openKanji(id) {
  if (id) {
    store.send('kanji.open', { id })
  }
}
</script>

<template>
  <section class="kanji-page">
    <TopBar
      :title="topTitle"
      align="left"
      @back="back"
    >
      <template #right>
        <CopyLink v-if="kanji" :kanji-id="kanji.id" />
      </template>
    </TopBar>

    <div v-if="kanji" class="kanji-body">
      <header class="kanji-hero">
        <div class="kanji-glyph-wrap">
          <span class="kanji-glyph" :class="glyphSizeClass">{{ kanji.kanji }}</span>
        </div>
        <div class="kanji-tags">
          <span
            v-for="tag in tags"
            :key="tag.text"
            class="tag"
            :class="tag.tone !== 'default' ? `tag--${tag.tone}` : ''"
          >{{ tag.text }}</span>
        </div>

        <div v-if="kanji.onyomi || kanji.kunyomi" class="kanji-readings">
          <div v-if="kanji.onyomi" class="kanji-reading-row">
            <span class="kanji-reading-label kanji-reading-label--on">音讀</span>
            <span class="kanji-reading-value">{{ kanji.onyomi }}</span>
          </div>
          <div v-if="kanji.kunyomi" class="kanji-reading-row">
            <span class="kanji-reading-label kanji-reading-label--kun">訓讀</span>
            <span class="kanji-reading-value">{{ kanji.kunyomi }}</span>
          </div>
        </div>

        <p v-if="kanji.summary" class="kanji-summary">{{ kanji.summary }}</p>
      </header>

      <KanjiBasicInfo
        v-if="kanji.kind !== 'compare'"
        :kanji="kanji"
      />

      <KanjiStrokeCompare
        v-if="kanji.kind !== 'compare' && strokeData"
        :stroke="strokeData"
        :kanji-id="kanji.id"
        :kanji="kanji.kanji"
      />

      <p v-if="session.kanjiDetailLoading && blocks.length === 0" class="kanji-detail-status">
        正在載入詳細筆記…
      </p>
      <div v-else-if="session.kanjiDetailError && blocks.length === 0" class="kanji-detail-error">
        <p>{{ session.kanjiDetailError.message || '載入詳細筆記失敗' }}</p>
        <button class="button primary" type="button" @click="retryLoad">重試</button>
      </div>
      <template v-else-if="kanji.kind === 'compare'">
        <MarkdownBlocks :blocks="blocks" />
      </template>
      <template v-else>
        <MarkdownBlocks :blocks="splitBlocks.before" />
        <KanjiRelationsCard
          :relations="relations"
          :radical="kanji.radical"
          :onyomi="kanji.onyomi"
          @select="openKanji"
        />
        <MarkdownBlocks :blocks="splitBlocks.after" />
      </template>
    </div>

    <div v-else class="kanji-empty">
      <p>找不到此漢字頁面。</p>
      <button class="button primary" type="button" @click="backToList">返回列表</button>
    </div>

    <StickyFooter v-if="kanji">
      <button
        class="button ghost controls-button"
        type="button"
        :disabled="!neighbors.prev"
        @click="goPrev"
      >
        <ChevronLeft class="controls-icon" :size="18" aria-hidden="true" />
        <span class="controls-label">上一個</span>
      </button>
      <button
        class="button ghost controls-button"
        type="button"
        :disabled="!neighbors.next"
        @click="goNext"
      >
        <span class="controls-label">下一個</span>
        <ChevronRight class="controls-icon" :size="18" aria-hidden="true" />
      </button>
    </StickyFooter>
  </section>
</template>

<style scoped>
.kanji-page {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 64px);
}

.kanji-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 8px 0 16px;
}

.kanji-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 18px 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-card);
  gap: 10px;
}

.kanji-glyph-wrap {
  min-width: 84px;
  min-height: 84px;
  max-width: 100%;
  padding: 14px 20px;
  border-radius: 20px;
  background: var(--accent-tint);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.kanji-glyph {
  font-size: 2.75rem;
  font-weight: 700;
  line-height: 1;
  word-break: keep-all;
}

.kanji-glyph--medium {
  font-size: 1.75rem;
  line-height: 1.2;
}

.kanji-glyph--long {
  font-size: 1.3rem;
  line-height: 1.35;
}

.kanji-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.kanji-readings {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  text-align: left;
}

.kanji-reading-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 0.88rem;
}

.kanji-reading-label {
  flex: 0 0 auto;
  padding: 1px 8px;
  border-radius: 6px;
  background: var(--surface);
  border: 1px solid var(--line);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--accent);
}

.kanji-reading-label--on {
  color: var(--reading-on);
  background: var(--reading-on-bg);
  border-color: var(--reading-on-border);
}

.kanji-reading-label--kun {
  color: var(--reading-kun);
  background: var(--reading-kun-bg);
  border-color: var(--reading-kun-border);
}

.kanji-reading-value {
  color: var(--ink);
  font-weight: 600;
  line-height: 1.45;
}

.tag--green {
  color: var(--tone-green);
  background: var(--tone-green-bg);
  border-color: var(--tone-green-border);
  font-weight: 600;
}

.tag--blue {
  color: var(--tone-blue);
  background: var(--tone-blue-bg);
  border-color: var(--tone-blue-border);
  font-weight: 600;
}

.tag--purple {
  color: var(--tone-purple);
  background: var(--tone-purple-bg);
  border-color: var(--tone-purple-border);
  font-weight: 600;
}

.tag--red {
  color: var(--tone-red);
  background: var(--tone-red-bg);
  border-color: var(--tone-red-border);
  font-weight: 600;
}

.tag--amber {
  color: var(--tone-amber);
  background: var(--tone-amber-bg);
  border-color: var(--tone-amber-border);
  font-weight: 600;
}

.kanji-summary {
  margin: 2px 0 0;
  font-size: 0.94rem;
  color: var(--ink-soft);
  line-height: 1.55;
}

.kanji-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--ink-soft);
}

.kanji-detail-status {
  margin: 24px 0;
  text-align: center;
  font-size: 0.9rem;
  color: var(--ink-soft);
}

.kanji-detail-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  text-align: center;
  color: var(--error-strong);
}

.kanji-detail-error p {
  margin: 0;
  font-size: 0.9rem;
}

.controls-button {
  flex: 1;
  min-width: 0;
  min-height: 50px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.controls-icon {
  flex-shrink: 0;
}

.controls-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 550px) {
  .kanji-page {
    min-height: calc(100dvh - 20px);
  }
}
</style>
