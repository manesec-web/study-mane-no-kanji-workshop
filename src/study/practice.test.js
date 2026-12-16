import { describe, expect, it } from 'vitest'
import {
  buildPracticeQuiz,
  buildRetryWrongQuiz,
  generateConfusableDistractors,
  isValidJapaneseReading,
  summarizePracticeResult,
} from './practice.js'

const SAMPLE_KANJI = [
  { id: 'nichi', kanji: '日', onyomi: 'ニチ・ジツ', kunyomi: 'ひ・か' },
  { id: 'u672c', kanji: '本', onyomi: 'ホン', kunyomi: 'もと' },
  { id: 'u56fd', kanji: '国', onyomi: 'コク', kunyomi: 'くに' },
  { id: 'u5b66', kanji: '学', onyomi: 'ガク', kunyomi: 'まな（ぶ）' },
  { id: 'u6821', kanji: '校', onyomi: 'コウ', kunyomi: '' },
  { id: 'u6708', kanji: '月', onyomi: 'ゲツ・ガツ', kunyomi: 'つき' },
]

const SAMPLE_POOL = [
  { w: '日本', r: 'にほん', m: '日本', k: 'nichi', c: '日', t: 'on', vr: ['にほん', 'にっぽん'], level: 'N5' },
  { w: '本日', r: 'ほんじつ', m: '今日', k: 'nichi', c: '日', t: 'on', level: 'N5' },
  { w: '外国', r: 'がいこく', m: '外國', k: 'u56fd', c: '国', t: 'on', level: 'N5' },
  { w: '学校', r: 'がっこう', m: '學校', k: 'u5b66', c: '学', t: 'on', level: 'N5' },
  { w: '旅行', r: 'りょこう', m: '旅行', k: 'u65c5', c: '旅', t: 'on', level: 'N5' },
  { w: '今月', r: 'こんげつ', m: '這個月', k: 'u6708', c: '月', t: 'on', level: 'N5' },
  { w: '一月', r: 'いちがつ', m: '一月', k: 'u6708', c: '月', t: 'on', level: 'N5' },
  { w: '学生', r: 'がくせい', m: '學生', k: 'u5b66', c: '学', t: 'on', level: 'N5' },
  { w: '国語', r: 'こくご', m: '國語', k: 'u56fd', c: '国', t: 'on', level: 'N5' },
  { w: '毎日', r: 'まいにち', m: '每天', k: 'nichi', c: '日', t: 'on', level: 'N5' },
]

function deterministicRng() {
  let seed = 42
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

describe('practice quiz helpers', () => {
  it('validates Japanese hiragana readings phonotactically', () => {
    expect(isValidJapaneseReading('がっこう')).toBe(true)
    expect(isValidJapaneseReading('りょこう')).toBe(true)
    expect(isValidJapaneseReading('らーめん')).toBe(true)
    expect(isValidJapaneseReading('')).toBe(false)
    expect(isValidJapaneseReading('っかく')).toBe(false)
    expect(isValidJapaneseReading('んほん')).toBe(false)
    expect(isValidJapaneseReading('かあぁ')).toBe(false)
    expect(isValidJapaneseReading('かゃ')).toBe(false)
    expect(isValidJapaneseReading('がっあ')).toBe(false)
    expect(isValidJapaneseReading('がっ')).toBe(false)
    expect(isValidJapaneseReading('ガッコウ')).toBe(false)
  })

  it('generates 3 unique valid confusable distractors and excludes valid alternative readings', () => {
    const rng = deterministicRng()
    for (const item of SAMPLE_POOL) {
      const distractors = generateConfusableDistractors(item, SAMPLE_POOL, undefined, rng)
      expect(distractors).toHaveLength(3)
      expect(new Set(distractors).size).toBe(3)
      for (const d of distractors) {
        expect(isValidJapaneseReading(d)).toBe(true)
        expect(d).not.toBe(item.r)
        if (item.vr) {
          expect(item.vr).not.toContain(d)
        }
      }
    }
  })

  it('builds quiz questions with 4 shuffled options and summarizes / retries wrong answers', () => {
    const rng = deterministicRng()
    const questions = buildPracticeQuiz({
      pool: SAMPLE_POOL,
      count: 5,
      kanjiList: SAMPLE_KANJI,
      rng,
    })
    expect(questions).toHaveLength(5)
    for (const q of questions) {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options).size).toBe(4)
      expect(q.options[q.correctIndex]).toBe(q.reading)
    }

    const answers = questions.map((q, idx) =>
      idx < 2 ? q.correctIndex : (q.correctIndex + 1) % 4,
    )
    const summary = summarizePracticeResult(questions, answers)
    expect(summary.total).toBe(5)
    expect(summary.correct).toBe(2)
    expect(summary.wrong).toBe(3)
    expect(summary.accuracy).toBe(40)
    expect(summary.wrongItems).toHaveLength(3)

    const retry = buildRetryWrongQuiz(questions, answers, SAMPLE_POOL, SAMPLE_KANJI, rng)
    expect(retry).toHaveLength(3)
    expect(retry.map((q) => q.word)).toEqual(summary.wrongItems.map((w) => w.word))
    for (const q of retry) {
      expect(q.options).toHaveLength(4)
      expect(q.options[q.correctIndex]).toBe(q.reading)
    }
  })
})
