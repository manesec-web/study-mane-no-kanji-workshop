// Pure JLPT N5-N1 reading practice quiz generator & confusable distractor engine.

export const PRACTICE_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1', 'ALL']
export const PRACTICE_COUNTS = [10, 20, 30]

const HIRA_ONLY_RE = /^[ぁ-ゖー]+$/
const INVALID_START_RE = /^[っんーぁぃぅぇぉゃゅょゎ]/
const INVALID_DOUBLE_RE = /っっ|んん|ーー/
const SOKUON_BEFORE_RE = /っ([kstpかけくこさしすせそたちつてとはひふへほぱぴぷぺぽきゃきゅきょしゃしゅしょちゃちゅちょぴゃぴゅぴょ]|$)/
const SMALL_Y_CHARS = new Set(['ゃ', 'ゅ', 'ょ'])
const YOON_HEADS = new Set(['き', 'し', 'ち', 'に', 'ひ', 'み', 'り', 'ぎ', 'じ', 'ぢ', 'び', 'ぴ'])

export function isValidJapaneseReading(str) {
  const s = String(str ?? '')
  if (!s || !HIRA_ONLY_RE.test(s)) return false
  if (INVALID_START_RE.test(s)) return false
  if (INVALID_DOUBLE_RE.test(s)) return false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === 'っ') {
      const next = s[i + 1]
      if (!next || !SOKUON_BEFORE_RE.test('っ' + next)) return false
    }
    if (SMALL_Y_CHARS.has(ch)) {
      const prev = s[i - 1]
      if (!prev || !YOON_HEADS.has(prev)) return false
    }
    if (ch === 'ぁ' || ch === 'ぃ' || ch === 'ぅ' || ch === 'ぇ' || ch === 'ぉ' || ch === 'ゎ') {
      return false
    }
  }
  return true
}

function kataToHira(text) {
  return String(text ?? '').replace(/[ァ-ヶ]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  )
}

function shuffleWith(arr, rng) {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function buildKanjiLookup(kanjiList) {
  const byId = new Map()
  const byChar = new Map()
  if (!Array.isArray(kanjiList)) return { byId, byChar }
  for (const entry of kanjiList) {
    if (!entry || entry.kind === 'compare') continue
    if (entry.id) byId.set(entry.id, entry)
    if (entry.kanji) byChar.set(entry.kanji, entry)
  }
  return { byId, byChar }
}

function extractKanjiReadings(entry) {
  if (!entry) return []
  const readings = new Set()
  for (const raw of String(entry.onyomi ?? '').split('・')) {
    const hira = kataToHira(raw).replace(/[（）()]/g, '').trim()
    if (hira && HIRA_ONLY_RE.test(hira)) readings.add(hira)
  }
  for (const raw of String(entry.kunyomi ?? '').split('・')) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const full = trimmed.replace(/[（）()]/g, '')
    const stem = trimmed.replace(/[（(][^）)]*[）)]/g, '')
    if (full && HIRA_ONLY_RE.test(full)) readings.add(full)
    if (stem && HIRA_ONLY_RE.test(stem)) readings.add(stem)
  }
  return [...readings]
}

const VOICING_GROUPS = [
  ['か', 'が'], ['き', 'ぎ'], ['く', 'ぐ'], ['け', 'げ'], ['こ', 'ご'],
  ['さ', 'ざ'], ['し', 'じ'], ['す', 'ず'], ['せ', 'ぜ'], ['そ', 'ぞ'],
  ['た', 'だ'], ['ち', 'ぢ'], ['つ', 'づ'], ['て', 'で'], ['と', 'ど'],
  ['は', 'ば', 'ぱ'], ['ひ', 'び', 'ぴ'], ['ふ', 'ぶ', 'ぷ'], ['へ', 'べ', 'ぺ'], ['ほ', 'ぼ', 'ぽ'],
]

const VOICING_MAP = new Map()
for (const group of VOICING_GROUPS) {
  for (const ch of group) {
    VOICING_MAP.set(ch, group.filter((other) => other !== ch))
  }
}

const O_ROW = new Set(['お', 'こ', 'そ', 'と', 'の', 'ほ', 'も', 'よ', 'ろ', 'ご', 'ぞ', 'ど', 'ぼ', 'ぽ', 'ょ'])
const E_ROW = new Set(['え', 'け', 'せ', 'て', 'ね', 'へ', 'め', 'れ', 'げ', 'ぜ', 'で', 'べ', 'ぺ'])
const U_ROW = new Set(['う', 'く', 'す', 'つ', 'ぬ', 'ふ', 'む', 'ゆ', 'る', 'ぐ', 'ず', 'づ', 'ぶ', 'ぷ', 'ゅ'])
const SOKUON_TARGETS = new Set(['か', 'き', 'く', 'け', 'こ', 'さ', 'し', 'す', 'せ', 'そ', 'た', 'ち', 'つ', 'て', 'と', 'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ'])

const YOON_SWAPS = [
  ['きゃ', 'か'], ['きゅ', 'く'], ['きょ', 'こ'],
  ['しゃ', 'さ'], ['しゅ', 'す'], ['しょ', 'そ'],
  ['ちゃ', 'た'], ['ちゅ', 'つ'], ['ちょ', 'と'],
  ['じゃ', 'ざ'], ['じゅ', 'ず'], ['じょ', 'ぞ'],
  ['ひゃ', 'は'], ['ひゅ', 'ふ'], ['ひょ', 'ほ'],
  ['びゃ', 'ば'], ['びゅ', 'ぶ'], ['びょ', 'ぼ'],
  ['ぴゃ', 'ぱ'], ['ぴゅ', 'ぷ'], ['ぴょ', 'ぽ'],
  ['りゃ', 'ら'], ['りゅ', 'る'], ['りょ', 'ろ'],
  ['にゃ', 'な'], ['にゅ', 'ぬ'], ['にょ', 'の'],
  ['みゃ', 'ま'], ['みゅ', 'む'], ['みょ', 'も'],
]

function levenshtein(a, b) {
  const m = a.length
  const n = b.length
  const dp = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j]
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1])
      prev = tmp
    }
  }
  return dp[n]
}

function generateKanjiSwapCandidates(item, lookup) {
  const out = []
  const r = item.r
  const checkedKanji = []
  if (item.k && lookup.byId.has(item.k)) {
    checkedKanji.push(lookup.byId.get(item.k))
  }
  for (const ch of String(item.w ?? '')) {
    const entry = lookup.byChar.get(ch)
    if (entry && !checkedKanji.includes(entry)) {
      checkedKanji.push(entry)
    }
  }

  for (const entry of checkedKanji) {
    const readings = extractKanjiReadings(entry)
    for (const src of readings) {
      if (src.length < 1 || !r.includes(src)) continue
      for (const alt of readings) {
        if (alt === src) continue
        const idx = r.indexOf(src)
        const cand = r.slice(0, idx) + alt + r.slice(idx + src.length)
        if (cand !== r) out.push(cand)
      }
    }
  }
  return out
}

function generatePhonologicalMutations(reading) {
  const longVowel = []
  const voicing = []
  const sokuon = []
  const yoonAndCoda = []

  // Long vowel contractions & expansions
  for (let i = 0; i < reading.length; i++) {
    const ch = reading[i]
    const next = reading[i + 1]
    if ((O_ROW.has(ch) && next === 'う') || (U_ROW.has(ch) && next === 'う') || (E_ROW.has(ch) && next === 'い')) {
      longVowel.push(reading.slice(0, i + 1) + reading.slice(i + 2))
    } else if (O_ROW.has(ch) && next !== 'う') {
      longVowel.push(reading.slice(0, i + 1) + 'う' + reading.slice(i + 1))
    } else if (E_ROW.has(ch) && next !== 'い') {
      longVowel.push(reading.slice(0, i + 1) + 'い' + reading.slice(i + 1))
    } else if (U_ROW.has(ch) && next !== 'う' && next !== 'ゅ') {
      longVowel.push(reading.slice(0, i + 1) + 'う' + reading.slice(i + 1))
    }
    if (ch === 'ー') {
      longVowel.push(reading.slice(0, i) + reading.slice(i + 1))
    }
  }

  // Voicing swaps (dakuten / handakuten)
  for (let i = 0; i < reading.length; i++) {
    const alts = VOICING_MAP.get(reading[i])
    if (!alts) continue
    for (const alt of alts) {
      voicing.push(reading.slice(0, i) + alt + reading.slice(i + 1))
    }
  }

  // Sokuon insert / remove
  for (let i = 0; i < reading.length; i++) {
    if (reading[i] === 'っ') {
      sokuon.push(reading.slice(0, i) + reading.slice(i + 1))
    } else if (
      i >= 1 &&
      SOKUON_TARGETS.has(reading[i]) &&
      reading[i - 1] !== 'っ' &&
      reading[i - 1] !== 'ん' &&
      reading[i - 1] !== 'ー'
    ) {
      sokuon.push(reading.slice(0, i) + 'っ' + reading.slice(i))
    }
  }

  // Yoon & coda neighbors
  for (const [yoon, plain] of YOON_SWAPS) {
    if (reading.includes(yoon)) {
      yoonAndCoda.push(reading.replace(yoon, plain))
    }
    if (reading.includes(plain)) {
      yoonAndCoda.push(reading.replace(plain, yoon))
    }
  }
  if (reading.length >= 2) {
    const last = reading[reading.length - 1]
    const stem = reading.slice(0, -1)
    if (last === 'ん') {
      yoonAndCoda.push(stem + 'い', stem + 'う')
    } else if (last === 'く') {
      yoonAndCoda.push(stem + 'き', stem + 'つ')
    } else if (last === 'つ') {
      yoonAndCoda.push(stem + 'ち', stem + 'く')
    } else if (last === 'い') {
      yoonAndCoda.push(stem + 'ん')
    } else if (last === 'う') {
      yoonAndCoda.push(stem + 'ん')
    }
  }

  return { longVowel, voicing, sokuon, yoonAndCoda }
}

function findRealSimilarReadings(item, pool, excluded) {
  const target = item.r
  const scored = []
  for (const other of pool) {
    if (!other || !other.r || excluded.has(other.r)) continue
    if (Math.abs(other.r.length - target.length) > 1) continue
    let prefix = 0
    while (prefix < target.length && prefix < other.r.length && target[prefix] === other.r[prefix]) {
      prefix += 1
    }
    let suffix = 0
    while (
      suffix < target.length &&
      suffix < other.r.length &&
      target[target.length - 1 - suffix] === other.r[other.r.length - 1 - suffix]
    ) {
      suffix += 1
    }
    const dist = levenshtein(target, other.r)
    if (dist <= 2 || prefix >= 2 || suffix >= 2) {
      const kanjiBonus = other.c === item.c ? 2 : 0
      const score = prefix * 2 + suffix * 2 + kanjiBonus - dist * 2
      scored.push({ r: other.r, score })
    }
  }
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, 12).map((s) => s.r)
}

export function generateConfusableDistractors(item, pool, kanjiLookup, rng = Math.random) {
  const excluded = new Set([item.r, ...(Array.isArray(item.vr) ? item.vr : [])])
  const lookup = kanjiLookup && kanjiLookup.byId ? kanjiLookup : buildKanjiLookup([])

  const filterValid = (list) =>
    shuffleWith(
      [...new Set(list)].filter((r) => !excluded.has(r) && isValidJapaneseReading(r)),
      rng,
    )

  const kanjiSwap = filterValid(generateKanjiSwapCandidates(item, lookup))
  const mut = generatePhonologicalMutations(item.r)
  const longVowel = filterValid(mut.longVowel)
  const voicing = filterValid(mut.voicing)
  const sokuon = filterValid(mut.sokuon)
  const yoonAndCoda = filterValid(mut.yoonAndCoda)
  const realSimilar = filterValid(findRealSimilarReadings(item, pool, excluded))

  const picked = []
  const seen = new Set(excluded)

  const takeOne = (bucket) => {
    for (const cand of bucket) {
      if (!seen.has(cand)) {
        seen.add(cand)
        picked.push(cand)
        return true
      }
    }
    return false
  }

  // Prefer up to 1 kanji-swap distractor first, then round-robin across diverse categories
  if (kanjiSwap.length > 0) takeOne(kanjiSwap)

  const buckets = shuffleWith([longVowel, voicing, sokuon, yoonAndCoda], rng)
  buckets.push(realSimilar)

  let progress = true
  while (picked.length < 3 && progress) {
    progress = false
    for (const bucket of buckets) {
      if (picked.length >= 3) break
      if (takeOne(bucket)) progress = true
    }
  }

  // Final fallback from pool if a very short reading produced fewer than 3 mutations
  if (picked.length < 3) {
    const fallback = shuffleWith(
      pool.filter((p) => p && p.r && !seen.has(p.r) && isValidJapaneseReading(p.r)),
      rng,
    )
    for (const f of fallback) {
      if (picked.length >= 3) break
      seen.add(f.r)
      picked.push(f.r)
    }
  }

  return picked.slice(0, 3)
}

function makeQuestion(item, idx, pool, lookup, rng) {
  const distractors = generateConfusableDistractors(item, pool, lookup, rng)
  const options = shuffleWith([item.r, ...distractors], rng)
  return {
    id: `${item.k}-${idx}-${item.w}`,
    word: item.w,
    reading: item.r,
    meaning: item.m,
    kanjiId: item.k,
    kanji: item.c,
    readingType: item.t || 'on',
    level: item.level || '',
    options,
    correctIndex: options.indexOf(item.r),
  }
}

export function buildPracticeQuiz({ pool, count = 10, kanjiList = [], rng = Math.random }) {
  if (!Array.isArray(pool) || pool.length === 0) return []
  const lookup = buildKanjiLookup(kanjiList)
  const shuffled = shuffleWith(pool, rng)
  const selected = []
  const seenWords = new Set()

  for (const item of shuffled) {
    if (selected.length >= count) break
    if (!item || !item.w || !item.r || seenWords.has(item.w)) continue
    seenWords.add(item.w)
    selected.push(item)
  }

  return selected.map((item, idx) => makeQuestion(item, idx, pool, lookup, rng))
}

export function buildRetryWrongQuiz(previousQuestions, previousAnswers, pool, kanjiList = [], rng = Math.random) {
  if (!Array.isArray(previousQuestions) || !Array.isArray(previousAnswers)) return []
  const lookup = buildKanjiLookup(kanjiList)
  const poolByWord = new Map()
  for (const p of pool ?? []) {
    if (p && p.w && !poolByWord.has(`${p.w}|${p.r}`)) {
      poolByWord.set(`${p.w}|${p.r}`, p)
    }
  }

  const wrongQuestions = []
  previousQuestions.forEach((q, idx) => {
    if (previousAnswers[idx] !== q.correctIndex) {
      const source = poolByWord.get(`${q.word}|${q.reading}`) ?? {
        w: q.word,
        r: q.reading,
        m: q.meaning,
        k: q.kanjiId,
        c: q.kanji,
        t: q.readingType,
        level: q.level,
      }
      wrongQuestions.push(makeQuestion(source, wrongQuestions.length, pool, lookup, rng))
    }
  })

  return wrongQuestions
}

export function summarizePracticeResult(questions, answers) {
  const list = Array.isArray(questions) ? questions : []
  const ans = Array.isArray(answers) ? answers : []
  let correct = 0
  const wrongItems = []

  list.forEach((q, idx) => {
    const chosenIndex = ans[idx]
    if (chosenIndex === q.correctIndex) {
      correct += 1
    } else {
      wrongItems.push({
        word: q.word,
        reading: q.reading,
        chosenReading:
          Number.isInteger(chosenIndex) && q.options[chosenIndex] ? q.options[chosenIndex] : '',
        meaning: q.meaning,
        kanjiId: q.kanjiId,
        kanji: q.kanji,
        readingType: q.readingType,
        level: q.level,
      })
    }
  })

  const total = list.length
  const wrong = total - correct
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
  return { total, correct, wrong, accuracy, wrongItems }
}
