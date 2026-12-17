<script setup>
import { computed, inject, watch } from 'vue'
import { ChevronRight, Grid3x3, List, Search, X } from 'lucide-vue-next'
import { extractCategories, filterKanjiGroups, paginateKanjiGroups } from '../study/kanji.js'
import TopBar from '../components/TopBar.vue'
import KanjiGridTable from '../components/KanjiGridTable.vue'

const store = inject('store')
const session = store.session

const PAGE_SIZE = 60

const categories = computed(() => extractCategories(session.kanjiList))

const groups = computed(() =>
  filterKanjiGroups(
    session.kanjiList,
    session.learn.searchOpen ? session.learn.query : '',
    session.learn.category,
  ),
)

const paged = computed(() => paginateKanjiGroups(groups.value, session.learn.limit))
const isGridView = computed(() => session.learn.viewMode === 'grid')

function back() {
  store.send('nav.go', { screen: 'home' })
}

function openKanji(id) {
  store.send('kanji.open', { id })
}

function toggleSearch() {
  store.send('learn.update', { searchOpen: !session.learn.searchOpen })
}

function toggleViewMode() {
  store.send('learn.update', { viewMode: isGridView.value ? 'list' : 'grid' })
}

function updateQuery(event) {
  store.send('learn.update', { query: event.target.value })
}

function clearSearch() {
  store.send('learn.update', { query: '' })
}

function selectCategory(category) {
  store.send('learn.update', { category })
}

function loadMore() {
  store.send('learn.update', { limit: session.learn.limit + PAGE_SIZE })
}

watch(
  () => [session.learn.query, session.learn.category, session.learn.viewMode],
  () => window.scrollTo({ top: 0, behavior: 'auto' }),
)
</script>

<template>
  <section class="learn">
    <TopBar title="漢字學習" align="left" @back="back">
      <template #right>
        <div class="learn-top-actions">
          <button
            class="icon-button learn-top-btn"
            :class="{ 'learn-top-btn--active': session.learn.searchOpen }"
            type="button"
            aria-label="搜尋"
            title="搜尋"
            :aria-pressed="session.learn.searchOpen"
            @click="toggleSearch"
          >
            <Search :size="20" aria-hidden="true" />
          </button>
          <button
            class="icon-button learn-top-btn"
            type="button"
            :aria-label="isGridView ? '切換為清單視圖' : '切換為漢字總表視圖'"
            :title="isGridView ? '切換為清單視圖' : '切換為漢字總表視圖'"
            @click="toggleViewMode"
          >
            <List v-if="isGridView" :size="20" aria-hidden="true" />
            <Grid3x3 v-else :size="20" aria-hidden="true" />
          </button>
        </div>
      </template>
    </TopBar>

    <div v-if="session.learn.searchOpen" class="learn-search">
      <div class="learn-search-box">
        <input
          :value="session.learn.query"
          class="learn-search-input"
          type="text"
          placeholder="搜尋漢字、音訓讀、部首、程度或字義"
          aria-label="搜尋漢字"
          @input="updateQuery"
        />
        <button class="learn-search-clear" type="button" aria-label="清空" @click="clearSearch">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="categories.length > 1" class="learn-tabs" role="tablist" aria-label="漢字分類篩選">
      <button
        class="learn-tab"
        :class="{ 'learn-tab--active': session.learn.category === '' }"
        type="button"
        role="tab"
        :aria-selected="session.learn.category === ''"
        @click="selectCategory('')"
      >
        全部
      </button>
      <button
        v-for="cat in categories"
        :key="cat"
        class="learn-tab"
        :class="{ 'learn-tab--active': session.learn.category === cat }"
        type="button"
        role="tab"
        :aria-selected="session.learn.category === cat"
        @click="selectCategory(cat)"
      >
        {{ cat }}
      </button>
    </div>

    <p v-if="groups.length === 0" class="learn-empty">沒有符合的漢字</p>

    <KanjiGridTable
      v-else-if="isGridView"
      :groups="groups"
      :current-kanji-id="session.currentKanjiId"
      @select="openKanji"
    />

    <template v-else>
      <div v-for="group in paged.groups" :key="group.category" class="learn-group">
        <h2 class="learn-category">{{ group.category }} · {{ group.total }}</h2>
        <button
          v-for="item in group.items"
          :key="item.id"
          class="learn-row"
          :class="{
            'learn-row--current': item.id === session.currentKanjiId,
            'learn-row--compare': item.kind === 'compare',
          }"
          type="button"
          @click="openKanji(item.id)"
        >
          <template v-if="item.kind === 'compare'">
            <span class="learn-compare-body">
              <span class="learn-compare-head">
                <span class="learn-compare-title">
                  <span
                    v-for="(part, pIdx) in item.titleParts"
                    :key="pIdx"
                    :class="{ 'learn-hit': part.highlight }"
                  >{{ part.text }}</span>
                </span>
                <span
                  v-if="item.level"
                  class="level-pill"
                  :class="`level-pill--${item.levelTone}`"
                >{{ item.level }}</span>
              </span>
              <span class="learn-summary learn-summary--compare">
                <span
                  v-for="(part, sIdx) in item.summaryParts"
                  :key="sIdx"
                  :class="{ 'learn-hit': part.highlight }"
                >{{ part.text }}</span>
              </span>
            </span>
            <ChevronRight class="learn-chevron" :size="18" aria-hidden="true" />
          </template>

          <template v-else>
            <span class="learn-badge">
              <span
                v-for="(part, pIdx) in item.titleParts"
                :key="pIdx"
                :class="{ 'learn-hit': part.highlight }"
              >{{ part.text }}</span>
            </span>
            <span class="learn-meta">
              <span class="learn-meta-top">
                <span v-if="item.readingPreview" class="learn-readings">{{ item.readingPreview }}</span>
                <span
                  v-if="item.level"
                  class="level-pill"
                  :class="`level-pill--${item.levelTone}`"
                >{{ item.level }}</span>
              </span>
              <span class="learn-summary">
                <span
                  v-for="(part, sIdx) in item.summaryParts"
                  :key="sIdx"
                  :class="{ 'learn-hit': part.highlight }"
                >{{ part.text }}</span>
              </span>
            </span>
            <ChevronRight class="learn-chevron" :size="18" aria-hidden="true" />
          </template>
        </button>
      </div>

      <button
        v-if="paged.hasMore"
        class="button ghost learn-more"
        type="button"
        @click="loadMore"
      >
        顯示更多（已顯示 {{ paged.shownCount }} / {{ paged.totalCount }}）
      </button>
    </template>
  </section>
</template>

<style scoped>
.learn {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 64px);
  padding-bottom: max(18px, env(safe-area-inset-bottom));
}

.learn-top-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.learn-top-btn {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
}

.learn-top-btn--active {
  background: var(--accent-tint);
  color: var(--accent);
}

.learn-search {
  position: sticky;
  top: 48px;
  z-index: 2;
  background: var(--column);
  padding: 4px 0 12px;
}

.learn-search-box {
  position: relative;
}

.learn-search-input {
  width: 100%;
  height: 44px;
  padding: 0 44px 0 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  font: inherit;
  font-size: 1rem;
  color: var(--ink);
}

.learn-search-input::placeholder {
  color: var(--ink-soft);
}

.learn-search-input:focus {
  outline: none;
  border-color: var(--accent);
}

.learn-search-clear {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  background: transparent;
  color: var(--ink-soft);
  border-radius: 8px;
  cursor: pointer;
}

.learn-search-clear:hover {
  background: var(--tint);
  color: var(--ink);
}

.learn-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
  padding: 10px 0;
}

.learn-tab {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--ink-soft);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
}

.learn-tab:hover {
  background: var(--tint);
  color: var(--ink);
}

.learn-tab--active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}

.learn-tab--active:hover {
  background: var(--accent);
  color: var(--accent-ink);
}

.learn-empty {
  margin: 28px 0;
  text-align: center;
  font-size: 0.95rem;
  color: var(--ink-soft);
}

.learn-group {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.learn-category {
  margin: 10px 0 2px;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--ink-soft);
}

.learn-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 60px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  font: inherit;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  transition: transform 140ms ease, background 140ms ease, border-color 140ms ease;
}

.learn-row:hover {
  background: var(--tint);
  border-color: var(--accent);
}

.learn-row--current {
  background: var(--accent-tint);
  border-color: var(--accent);
}

.learn-badge {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--accent-tint);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.45rem;
  font-weight: 700;
}

.learn-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.learn-meta-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.learn-readings {
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.learn-compare-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.learn-compare-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.learn-compare-title {
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--accent);
  line-height: 1.35;
}

.learn-summary {
  font-size: 0.88rem;
  color: var(--ink-soft);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.learn-summary--compare {
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.level-pill {
  flex: 0 0 auto;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.4;
}

.level-pill--green {
  color: var(--tone-green);
  background: var(--tone-green-bg);
  border-color: var(--tone-green-border);
}

.level-pill--blue {
  color: var(--tone-blue);
  background: var(--tone-blue-bg);
  border-color: var(--tone-blue-border);
}

.level-pill--purple {
  color: var(--tone-purple);
  background: var(--tone-purple-bg);
  border-color: var(--tone-purple-border);
}

.level-pill--red {
  color: var(--tone-red);
  background: var(--tone-red-bg);
  border-color: var(--tone-red-border);
}

.level-pill--amber {
  color: var(--tone-amber);
  background: var(--tone-amber-bg);
  border-color: var(--tone-amber-border);
}

.level-pill--default {
  color: var(--ink-soft);
  background: var(--surface-strong);
}

.learn-chevron {
  flex: 0 0 auto;
  color: var(--muted);
}

.learn-hit {
  color: var(--error);
  font-weight: 700;
}

.learn-more {
  margin-top: 14px;
  min-height: 46px;
  width: 100%;
  border-radius: 14px;
  font-size: 0.9rem;
  font-weight: 600;
}

@media (max-width: 550px) {
  .learn {
    min-height: calc(100dvh - 20px);
  }
}
</style>
