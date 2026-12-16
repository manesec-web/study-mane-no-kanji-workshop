<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Pause, PenTool, Play, RotateCcw } from 'lucide-vue-next'
import SectionCard from './SectionCard.vue'
import {
  clampStep,
  medianToPath,
  normalizeStrokeComparison,
  strokeStartCoords,
} from '../study/stroke.js'

const props = defineProps({
  stroke: { type: Object, default: null },
  kanjiId: { type: String, default: '' },
  kanji: { type: String, default: '' },
})

const data = computed(() => normalizeStrokeComparison(props.stroke, props.kanji))
const step = ref(0)
const playing = ref(false)
const showNumbers = ref(false)
let timer = null

function stopPlayback() {
  playing.value = false
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

function scheduleNext() {
  if (!playing.value || !data.value) return
  const max = data.value.maxStrokes
  if (max === 0) {
    stopPlayback()
    return
  }
  timer = setTimeout(() => {
    if (!playing.value || !data.value) return
    if (step.value < max) {
      step.value += 1
      scheduleNext()
    } else {
      stopPlayback()
    }
  }, 650)
}

function startPlayback() {
  if (!data.value || data.value.maxStrokes === 0) return
  stopPlayback()
  step.value = step.value === 0 || step.value >= data.value.maxStrokes ? 1 : step.value + 1
  playing.value = true
  scheduleNext()
}

function togglePlay() {
  if (playing.value) {
    stopPlayback()
  } else {
    startPlayback()
  }
}

function replay() {
  if (!data.value || data.value.maxStrokes === 0) return
  stopPlayback()
  step.value = 1
  playing.value = true
  scheduleNext()
}

function prevStep() {
  if (!data.value || data.value.maxStrokes === 0) return
  stopPlayback()
  if (step.value <= 1) {
    step.value = 0
  } else {
    step.value = clampStep(step.value - 1, data.value.maxStrokes)
  }
}

function nextStep() {
  if (!data.value || data.value.maxStrokes === 0) return
  stopPlayback()
  if (step.value >= data.value.maxStrokes) {
    step.value = 0
  } else {
    step.value = clampStep(step.value + 1, data.value.maxStrokes)
  }
}

function toggleNumbers() {
  showNumbers.value = !showNumbers.value
}

function isStrokeVisible(idx, count) {
  if (step.value === 0) return true
  return idx < Math.min(step.value, count)
}

function isStrokeActive(idx, count) {
  return step.value > 0 && idx === step.value - 1 && idx < count
}

function clipId(variantKey, idx) {
  return `sc-${props.kanjiId || 'k'}-${variantKey}-${idx}`
}

const stepLabel = computed(() => {
  if (!data.value || data.value.maxStrokes === 0) return '無筆順向量'
  if (step.value === 0) return '完整顯示'
  return `第 ${step.value} / ${data.value.maxStrokes} 畫`
})

watch(
  () => props.kanjiId,
  () => {
    stopPlayback()
    step.value = 0
  },
)

onBeforeUnmount(() => {
  stopPlayback()
})
</script>

<template>
  <SectionCard v-if="data" title="筆順與字形對比" :icon="PenTool" aria-label="筆順與字形對比">
    <template #aside>
      <span class="verdict-pill" :class="`verdict-pill--${data.verdict.tone}`">
        {{ data.verdict.label }}
      </span>
    </template>

    <p v-if="data.verdict.note" class="stroke-note">{{ data.verdict.note }}</p>

    <div class="stroke-grid">
      <div
        v-for="variant in data.variants"
        :key="variant.key"
        class="stroke-tile"
      >
        <div class="stroke-tile-head">
          <span class="stroke-region">{{ variant.regionLabel }}</span>
          <span class="stroke-char">{{ variant.char }}</span>
        </div>

        <button
          type="button"
          class="stroke-canvas-btn"
          :disabled="!variant.hasVector"
          :aria-label="`${variant.regionLabel}「${variant.char}」筆順預覽`"
          @click="replay"
        >
          <svg
            v-if="variant.hasVector"
            class="stroke-svg"
            viewBox="0 0 1024 1024"
            aria-hidden="true"
          >
            <rect
              x="8"
              y="8"
              width="1008"
              height="1008"
              rx="64"
              fill="none"
              class="stroke-frame"
            />
            <line x1="512" y1="16" x2="512" y2="1008" class="stroke-guide" />
            <line x1="16" y1="512" x2="1008" y2="512" class="stroke-guide" />
            <line x1="24" y1="24" x2="1000" y2="1000" class="stroke-guide-diag" />
            <line x1="1000" y1="24" x2="24" y2="1000" class="stroke-guide-diag" />

            <defs>
              <clipPath
                v-for="(pathD, idx) in variant.strokes"
                :id="clipId(variant.key, idx)"
                :key="idx"
              >
                <path :d="pathD" />
              </clipPath>
            </defs>

            <g :transform="data.yUp ? 'scale(1, -1) translate(0, -900)' : undefined">
              <path
                v-for="(pathD, idx) in variant.strokes"
                :key="`ghost-${idx}`"
                :d="pathD"
                class="stroke-ghost"
              />

              <template v-for="(pathD, idx) in variant.strokes" :key="`draw-${idx}`">
                <path
                  v-if="isStrokeActive(idx, variant.strokeCount) && medianToPath(variant.medians[idx])"
                  :d="medianToPath(variant.medians[idx])"
                  :clip-path="`url(#${clipId(variant.key, idx)})`"
                  pathLength="1000"
                  class="stroke-active-brush"
                />
                <path
                  v-else-if="isStrokeVisible(idx, variant.strokeCount)"
                  :d="pathD"
                  :class="isStrokeActive(idx, variant.strokeCount) ? 'stroke-active' : 'stroke-done'"
                />
              </template>
            </g>

            <g v-if="showNumbers">
              <template v-for="(median, idx) in variant.medians" :key="`num-${idx}`">
                <g
                  v-if="isStrokeVisible(idx, variant.strokeCount) && strokeStartCoords(median, data.yUp)"
                  :transform="`translate(${strokeStartCoords(median, data.yUp).x}, ${strokeStartCoords(median, data.yUp).y})`"
                >
                  <circle r="34" class="stroke-num-bg" />
                  <text
                    text-anchor="middle"
                    dominant-baseline="central"
                    class="stroke-num-text"
                  >
                    {{ idx + 1 }}
                  </text>
                </g>
              </template>
            </g>
          </svg>

          <div v-else class="stroke-fallback">
            <span class="stroke-fallback-glyph">{{ variant.char }}</span>
            <span class="stroke-fallback-cap">無筆順向量</span>
          </div>
        </button>

        <span class="stroke-count">
          {{ variant.hasVector ? `${variant.strokeCount} 畫` : '—' }}
        </span>
      </div>
    </div>

    <div v-if="data.maxStrokes > 0" class="stroke-controls">
      <button
        class="stroke-btn stroke-btn--primary"
        type="button"
        @click="togglePlay"
      >
        <Pause v-if="playing" :size="15" aria-hidden="true" />
        <Play v-else :size="15" aria-hidden="true" />
        <span>{{ playing ? '暫停' : '播放' }}</span>
      </button>

      <button
        class="stroke-btn"
        type="button"
        aria-label="上一筆"
        @click="prevStep"
      >
        <ChevronLeft :size="16" aria-hidden="true" />
      </button>

      <span class="stroke-step">{{ stepLabel }}</span>

      <button
        class="stroke-btn"
        type="button"
        aria-label="下一筆"
        @click="nextStep"
      >
        <ChevronRight :size="16" aria-hidden="true" />
      </button>

      <button
        class="stroke-btn"
        :class="{ 'stroke-btn--active': showNumbers }"
        type="button"
        :aria-pressed="showNumbers"
        @click="toggleNumbers"
      >
        編號
      </button>

      <button
        class="stroke-btn"
        type="button"
        aria-label="重播"
        @click="replay"
      >
        <RotateCcw :size="14" aria-hidden="true" />
      </button>
    </div>
  </SectionCard>
</template>

<style scoped>
.verdict-pill {
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.74rem;
  font-weight: 700;
  line-height: 1.45;
}

.verdict-pill--green {
  color: var(--tone-green);
  background: linear-gradient(var(--tone-green-bg), var(--tone-green-bg)), var(--surface);
  border-color: var(--tone-green-border);
}

.verdict-pill--amber {
  color: var(--tone-amber);
  background: linear-gradient(var(--tone-amber-bg), var(--tone-amber-bg)), var(--surface);
  border-color: var(--tone-amber-border);
}

.verdict-pill--red {
  color: var(--tone-red);
  background: linear-gradient(var(--tone-red-bg), var(--tone-red-bg)), var(--surface);
  border-color: var(--tone-red-border);
}

.stroke-note {
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--surface-strong);
  font-size: 0.84rem;
  line-height: 1.55;
  color: var(--ink-soft);
}

.stroke-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.stroke-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.stroke-tile-head {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stroke-region {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--ink-soft);
}

.stroke-char {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ink);
}

.stroke-canvas-btn {
  width: 100%;
  aspect-ratio: 1 / 1;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--column);
  cursor: pointer;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stroke-canvas-btn:disabled {
  cursor: default;
}

.stroke-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.stroke-frame {
  stroke: var(--line);
  stroke-width: 10;
}

.stroke-guide {
  stroke: var(--stroke-grid);
  stroke-width: 6;
  stroke-dasharray: 24 20;
}

.stroke-guide-diag {
  stroke: var(--stroke-grid);
  stroke-width: 4;
  stroke-dasharray: 16 24;
  opacity: 0.65;
}

.stroke-ghost {
  fill: var(--stroke-ghost);
}

.stroke-done {
  fill: var(--stroke-done);
}

.stroke-active {
  fill: var(--stroke-active);
}

.stroke-active-brush {
  fill: none;
  stroke: var(--stroke-active);
  stroke-width: 190;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1000;
  stroke-dashoffset: 1000;
  animation: stroke-draw 460ms ease forwards;
}

@keyframes stroke-draw {
  to {
    stroke-dashoffset: 0;
  }
}

.stroke-num-bg {
  fill: var(--stroke-num-bg);
}

.stroke-num-text {
  fill: var(--stroke-num-ink);
  font-size: 38px;
  font-weight: 700;
}

.stroke-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px;
}

.stroke-fallback-glyph {
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--muted);
}

.stroke-fallback-cap {
  font-size: 0.65rem;
  color: var(--muted);
}

.stroke-count {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--muted);
}

.stroke-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 2px;
}

.stroke-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  color: var(--ink);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.stroke-btn:hover {
  background: var(--tint);
}

.stroke-btn--primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
}

.stroke-btn--primary:hover {
  background: var(--accent);
}

.stroke-btn--active {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-tint);
}

.stroke-step {
  min-width: 78px;
  text-align: center;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-soft);
}

@media (prefers-reduced-motion: reduce) {
  .stroke-active-brush {
    animation: none;
    stroke-dashoffset: 0;
  }
}
</style>
