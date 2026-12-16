<script setup>
import { computed, inject, onMounted, watch } from 'vue'
import { ArrowRight, BookOpen, Check, RotateCcw, X } from 'lucide-vue-next'
import TopBar from '../components/TopBar.vue'
import StickyFooter from '../components/StickyFooter.vue'
import { levelTone } from '../study/kanji.js'
import {
  PRACTICE_COUNTS,
  PRACTICE_LEVELS,
  summarizePracticeResult,
} from '../study/practice.js'

const store = inject('store')
const session = store.session
const practice = computed(() => session.practice)

const LEVEL_INFO = {
  N5: { label: 'N5', desc: '基礎入門詞彙', tone: levelTone('N5') },
  N4: { label: 'N4', desc: '初級日常詞彙', tone: levelTone('N4') },
  N3: { label: 'N3', desc: '中級核心詞彙', tone: levelTone('N3') },
  N2: { label: 'N2', desc: '中高級進階詞彙', tone: levelTone('N2') },
  N1: { label: 'N1', desc: '高級與書面詞彙', tone: levelTone('N1') },
  ALL: { label: '全部程度', desc: 'N5–N1 綜合測驗', tone: 'amber' },
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D']
const READING_TYPE_LABEL = {
  on: '音讀',
  kun: '訓讀',
  special: '特殊／熟字訓',
}

const currentQuestion = computed(
  () => practice.value.questions[practice.value.index] ?? null,
)
const chosenIndex = computed(() => {
  const val = practice.value.answers[practice.value.index]
  return Number.isInteger(val) ? val : null
})
const hasAnswered = computed(() => chosenIndex.value !== null)
const isLastQuestion = computed(
  () => practice.value.index + 1 >= practice.value.questions.length,
)
const progressPercent = computed(() => {
  const total = practice.value.questions.length
  if (total === 0) return 0
  const done = practice.value.index + (hasAnswered.value ? 1 : 0)
  return Math.round((done / total) * 100)
})
const quizTitle = computed(() => {
  const lvl = practice.value.level === 'ALL' ? 'N5–N1' : practice.value.level
  return `${lvl} 讀音練習`
})
const resultSummary = computed(() =>
  summarizePracticeResult(practice.value.questions, practice.value.answers),
)

onMounted(() => {
  if (!practice.value.meta) {
    store.send('practice.meta')
  }
  window.scrollTo({ top: 0, behavior: 'auto' })
})

watch(
  () => [practice.value.phase, practice.value.index],
  () => window.scrollTo({ top: 0, behavior: 'auto' }),
)

function backHome() {
  store.send('practice.reset')
  store.send('nav.go', { screen: 'home' })
}

function exitQuiz() {
  store.send('practice.reset')
}

function selectLevel(level) {
  store.send('practice.config', { level })
}

function selectCount(count) {
  store.send('practice.config', { count })
}

function startQuiz() {
  store.send('practice.start')
}

function chooseOption(choiceIndex) {
  if (hasAnswered.value) return
  store.send('practice.answer', { choiceIndex })
}

function nextQuestion() {
  if (!hasAnswered.value) return
  store.send('practice.next')
}

function retryWrong() {
  store.send('practice.retryWrong')
}

function openKanji(id) {
  if (!id) return
  store.send('kanji.open', { id })
}

function optionStateClass(idx) {
  if (!hasAnswered.value || !currentQuestion.value) return ''
  if (idx === currentQuestion.value.correctIndex) return 'quiz-option--correct'
  if (idx === chosenIndex.value) return 'quiz-option--wrong'
  return 'quiz-option--dim'
}

function levelWordCount(lvl) {
  const count = practice.value.meta?.[lvl]
  return Number.isFinite(count) ? `${count.toLocaleString()} 詞` : ''
}
</script>

<template>
  <section class="practice">
    <!-- Setup phase -->
    <template v-if="practice.phase === 'setup'">
      <TopBar title="讀音選擇題練習" @back="backHome" />

      <div class="setup-body">
        <div class="setup-section">
          <h2 class="setup-heading">選擇 JLPT 程度詞彙</h2>
          <div class="level-grid" role="radiogroup" aria-label="選擇 JLPT 程度">
            <button
              v-for="lvl in PRACTICE_LEVELS"
              :key="lvl"
              type="button"
              role="radio"
              :aria-checked="practice.level === lvl"
              class="level-card"
              :class="{ 'level-card--active': practice.level === lvl }"
              @click="selectLevel(lvl)"
            >
              <span class="level-card-top">
                <span class="level-pill" :class="`level-pill--${LEVEL_INFO[lvl].tone}`">
                  {{ LEVEL_INFO[lvl].label }}
                </span>
                <span v-if="levelWordCount(lvl)" class="level-count">
                  {{ levelWordCount(lvl) }}
                </span>
              </span>
              <span class="level-desc">{{ LEVEL_INFO[lvl].desc }}</span>
            </button>
          </div>
        </div>

        <div class="setup-section">
          <h2 class="setup-heading">題數設定</h2>
          <div class="count-row" role="radiogroup" aria-label="題數設定">
            <button
              v-for="cnt in PRACTICE_COUNTS"
              :key="cnt"
              type="button"
              role="radio"
              :aria-checked="practice.count === cnt"
              class="count-pill"
              :class="{ 'count-pill--active': practice.count === cnt }"
              @click="selectCount(cnt)"
            >
              {{ cnt }} 題
            </button>
          </div>
        </div>

        <p v-if="practice.error" class="practice-error">
          {{ practice.error.message }}
        </p>

        <button
          class="button primary start-btn"
          type="button"
          :disabled="practice.loading"
          @click="startQuiz"
        >
          {{ practice.loading ? '正在組題…' : '開始練習' }}
        </button>
      </div>
    </template>

    <!-- Quiz phase -->
    <template v-else-if="practice.phase === 'quiz' && currentQuestion">
      <TopBar :title="quizTitle" align="left" @back="exitQuiz">
        <template #right>
          <span class="quiz-counter">
            {{ practice.index + 1 }} / {{ practice.questions.length }}
          </span>
        </template>
      </TopBar>

      <div class="quiz-progress-track" aria-hidden="true">
        <div class="quiz-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
      </div>

      <div class="quiz-body">
        <div class="question-card">
          <span
            v-if="currentQuestion.level"
            class="level-pill"
            :class="`level-pill--${levelTone(currentQuestion.level)}`"
          >
            {{ currentQuestion.level }}
          </span>
          <p class="question-word">{{ currentQuestion.word }}</p>
          <p v-if="currentQuestion.meaning" class="question-meaning">
            {{ currentQuestion.meaning }}
          </p>
        </div>

        <div class="options-list" role="group" aria-label="讀音選項">
          <button
            v-for="(option, idx) in currentQuestion.options"
            :key="option"
            type="button"
            class="quiz-option"
            :class="optionStateClass(idx)"
            :disabled="hasAnswered"
            @click="chooseOption(idx)"
          >
            <span class="option-letter">{{ OPTION_LETTERS[idx] }}</span>
            <span class="option-text">{{ option }}</span>
            <Check
              v-if="hasAnswered && idx === currentQuestion.correctIndex"
              class="option-icon option-icon--correct"
              :size="18"
              aria-hidden="true"
            />
            <X
              v-else-if="hasAnswered && idx === chosenIndex"
              class="option-icon option-icon--wrong"
              :size="18"
              aria-hidden="true"
            />
          </button>
        </div>

        <div v-if="hasAnswered" class="answer-note">
          <div class="answer-note-head">
            <span
              class="reading-pill"
              :class="`reading-pill--${currentQuestion.readingType || 'on'}`"
            >
              {{ READING_TYPE_LABEL[currentQuestion.readingType] || '音讀' }}
            </span>
            <span class="answer-correct-reading">
              正確讀音：<strong>{{ currentQuestion.reading }}</strong>
            </span>
          </div>
          <button
            v-if="currentQuestion.kanjiId"
            type="button"
            class="kanji-jump-btn"
            @click="openKanji(currentQuestion.kanjiId)"
          >
            <BookOpen :size="15" aria-hidden="true" />
            <span>查看漢字「{{ currentQuestion.kanji }}」筆記</span>
          </button>
        </div>
      </div>

      <StickyFooter>
        <button
          class="button primary next-btn"
          type="button"
          :disabled="!hasAnswered"
          @click="nextQuestion"
        >
          <span>{{ isLastQuestion ? '查看成績' : '下一題' }}</span>
          <ArrowRight :size="17" aria-hidden="true" />
        </button>
      </StickyFooter>
    </template>

    <!-- Result phase -->
    <template v-else-if="practice.phase === 'result'">
      <TopBar title="練習結果" @back="exitQuiz" />

      <div class="result-body">
        <div class="score-card">
          <span class="level-pill" :class="`level-pill--${LEVEL_INFO[practice.level]?.tone || 'amber'}`">
            {{ practice.level === 'ALL' ? 'N5–N1 綜合' : practice.level }}
          </span>
          <p class="score-main">
            {{ resultSummary.correct }} <span class="score-total">/ {{ resultSummary.total }}</span>
          </p>
          <p class="score-sub">正確率 {{ resultSummary.accuracy }}%</p>
        </div>

        <div v-if="resultSummary.wrongItems.length > 0" class="wrong-section">
          <h2 class="setup-heading">錯題回顧（{{ resultSummary.wrongItems.length }}）</h2>
          <div class="wrong-list">
            <button
              v-for="(item, idx) in resultSummary.wrongItems"
              :key="`${item.word}-${idx}`"
              type="button"
              class="wrong-row"
              @click="openKanji(item.kanjiId)"
            >
              <div class="wrong-row-main">
                <span class="wrong-word">{{ item.word }}</span>
                <span class="wrong-meaning">{{ item.meaning }}</span>
              </div>
              <div class="wrong-readings">
                <span v-if="item.chosenReading" class="wrong-chosen">{{ item.chosenReading }}</span>
                <span class="wrong-correct">{{ item.reading }}</span>
              </div>
            </button>
          </div>
        </div>

        <p v-else class="perfect-msg">全部答對，太棒了！</p>

        <div class="result-actions">
          <button
            v-if="resultSummary.wrong > 0"
            class="button primary result-btn"
            type="button"
            :disabled="practice.loading"
            @click="retryWrong"
          >
            <RotateCcw :size="16" aria-hidden="true" />
            <span>錯題重練（{{ resultSummary.wrong }} 題）</span>
          </button>
          <button
            class="button primary result-btn"
            type="button"
            :disabled="practice.loading"
            @click="startQuiz"
          >
            再練一輪
          </button>
          <button
            class="button ghost result-btn"
            type="button"
            @click="exitQuiz"
          >
            更換程度
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.practice {
  display: flex;
  flex-direction: column;
  min-height: calc(100dvh - 64px);
  padding-bottom: max(16px, env(safe-area-inset-bottom));
}

.setup-body,
.result-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 8px 0 16px;
}

.setup-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.setup-heading {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--ink-soft);
}

.level-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.level-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--surface);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease;
}

.level-card:hover {
  background: var(--tint);
}

.level-card--active {
  background: var(--accent-tint);
  border-color: var(--accent);
}

.level-card--active:hover {
  background: var(--accent-tint);
}

.level-card-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.level-count {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--muted);
}

.level-desc {
  font-size: 0.82rem;
  color: var(--ink-soft);
  line-height: 1.35;
}

.level-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.72rem;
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

.count-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.count-pill {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  cursor: pointer;
}

.count-pill:hover {
  background: var(--tint);
}

.count-pill--active {
  background: var(--accent-tint);
  border-color: var(--accent);
  color: var(--accent);
}

.start-btn {
  margin-top: 6px;
  min-height: 54px;
  border-radius: 14px;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.practice-error {
  margin: 0;
  font-size: 0.88rem;
  color: var(--error-strong);
}

.quiz-counter {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ink-soft);
  padding-right: 4px;
}

.quiz-progress-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: var(--track);
  overflow: hidden;
  margin-bottom: 14px;
}

.quiz-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--progress-from), var(--progress-to));
  transition: width 220ms ease;
}

.quiz-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 16px;
}

.question-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 22px 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-card);
}

.question-word {
  margin: 4px 0 0;
  font-size: 2.25rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--ink);
  word-break: keep-all;
}

.question-meaning {
  margin: 0;
  font-size: 0.92rem;
  color: var(--ink-soft);
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quiz-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 54px;
  padding: 10px 14px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease, opacity 140ms ease;
}

.quiz-option:hover:not(:disabled) {
  background: var(--tint);
  border-color: var(--accent);
}

.quiz-option:disabled {
  cursor: default;
}

.quiz-option--correct {
  background: var(--tone-green-bg);
  border-color: var(--tone-green);
  color: var(--tone-green);
}

.quiz-option--wrong {
  background: var(--tone-red-bg);
  border-color: var(--tone-red);
  color: var(--tone-red);
}

.quiz-option--dim {
  opacity: 0.55;
}

.option-letter {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--surface-strong);
  color: var(--ink-soft);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 700;
}

.option-text {
  flex: 1;
  font-size: 1.08rem;
  font-weight: 600;
}

.option-icon {
  flex: 0 0 auto;
}

.answer-note {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: var(--surface);
}

.answer-note-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.reading-pill {
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid var(--line);
  font-size: 0.74rem;
  font-weight: 700;
}

.reading-pill--on {
  color: var(--reading-on);
  background: var(--reading-on-bg);
  border-color: var(--reading-on-border);
}

.reading-pill--kun {
  color: var(--reading-kun);
  background: var(--reading-kun-bg);
  border-color: var(--reading-kun-border);
}

.reading-pill--special {
  color: var(--reading-special);
  background: var(--reading-special-bg);
  border-color: var(--reading-special-border);
}

.answer-correct-reading {
  font-size: 0.92rem;
  color: var(--ink);
}

.kanji-jump-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  color: var(--accent);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.kanji-jump-btn:hover {
  background: var(--accent-tint);
}

.next-btn {
  flex: 1;
  min-height: 50px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 0.96rem;
  font-weight: 700;
}

.score-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 22px 16px;
  border-radius: 18px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: var(--shadow-card);
}

.score-main {
  margin: 2px 0 0;
  font-size: 2.3rem;
  font-weight: 700;
  color: var(--accent);
  line-height: 1.1;
}

.score-total {
  font-size: 1.25rem;
  color: var(--ink-soft);
}

.score-sub {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 600;
  color: var(--ink);
}

.wrong-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wrong-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wrong-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--surface);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.wrong-row:hover {
  background: var(--tint);
  border-color: var(--accent);
}

.wrong-row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.wrong-word {
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink);
}

.wrong-meaning {
  font-size: 0.8rem;
  color: var(--ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wrong-readings {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.wrong-chosen {
  font-size: 0.78rem;
  color: var(--tone-red);
  text-decoration: line-through;
}

.wrong-correct {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--tone-green);
}

.perfect-msg {
  margin: 6px 0;
  text-align: center;
  font-size: 0.98rem;
  font-weight: 600;
  color: var(--tone-green);
}

.result-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.result-btn {
  min-height: 48px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 0.94rem;
  font-weight: 600;
}

@media (max-width: 550px) {
  .practice {
    min-height: calc(100dvh - 20px);
  }
}
</style>
