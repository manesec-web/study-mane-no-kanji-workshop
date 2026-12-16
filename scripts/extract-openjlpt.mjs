import fs from 'node:fs'
import path from 'node:path'
import { parseFrontmatter } from '../src/study/markdown.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const OPENJLPT_DIR =
  process.env.OPENJLPT_DIR || path.join(ROOT, '.cache', 'openjlpt', 'data', 'json')
const WORK_DIR =
  process.env.KANJI_WORK_DIR || path.join(ROOT, '.cache', 'kanji-gen')
const EXISTING_DIR = path.join(ROOT, 'content', 'kanji')
const OUT_FILE = path.join(WORK_DIR, 'openjlpt-kanji-todo.json')

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']

function loadExistingStarterKanji() {
  const preserved = new Map()
  for (const name of fs.readdirSync(EXISTING_DIR).sort()) {
    if (!name.endsWith('.md')) continue
    const raw = fs.readFileSync(path.join(EXISTING_DIR, name), 'utf8')
    const { meta } = parseFrontmatter(raw)
    if (meta.kind === 'compare') continue
    if (meta.kanji) {
      preserved.set(meta.kanji, {
        file: name,
        id: meta.id,
        kanji: meta.kanji,
        level: meta.level,
        order: meta.order,
      })
    }
  }
  return preserved
}

function normalizeOnyomi(list) {
  if (!Array.isArray(list)) return ''
  const seen = new Set()
  const out = []
  for (const raw of list) {
    const cleaned = String(raw ?? '')
      .trim()
      .replace(/^-+|-+$/g, '')
    if (!cleaned || seen.has(cleaned)) continue
    seen.add(cleaned)
    out.push(cleaned)
  }
  return out.join('・')
}

function normalizeKunyomi(list) {
  if (!Array.isArray(list)) return ''
  const seen = new Set()
  const out = []
  for (const raw of list) {
    const stripped = String(raw ?? '')
      .trim()
      .replace(/^-+|-+$/g, '')
    if (!stripped) continue
    const dotIdx = stripped.indexOf('.')
    const formatted =
      dotIdx !== -1
        ? `${stripped.slice(0, dotIdx)}（${stripped.slice(dotIdx + 1)}）`
        : stripped
    if (!formatted || seen.has(formatted)) continue
    seen.add(formatted)
    out.push(formatted)
  }
  return out.join('・')
}

function loadVocabIndex() {
  const byWord = new Map()
  const byKanji = new Map()

  for (const level of LEVELS) {
    const filePath = path.join(OPENJLPT_DIR, 'vocab', `${level.toLowerCase()}.json`)
    const entries = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    for (const v of entries) {
      const item = {
        word: v.word,
        reading: v.reading,
        meanings: Array.isArray(v.meanings) ? v.meanings.slice(0, 3) : [],
        level: v.level || level,
        examples: Array.isArray(v.examples) ? v.examples : [],
      }
      if (!byWord.has(v.word)) {
        byWord.set(v.word, item)
      }
      for (const ch of v.word) {
        const cp = ch.codePointAt(0)
        if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || cp === 0x3005) {
          if (!byKanji.has(ch)) byKanji.set(ch, [])
          byKanji.get(ch).push(item)
        }
      }
    }
  }
  return { byWord, byKanji }
}

function main() {
  const preserved = loadExistingStarterKanji()
  const { byWord, byKanji } = loadVocabIndex()

  const seenKanji = new Set()
  const levelCounts = Object.fromEntries(LEVELS.map((l) => [l, 0]))
  const todo = []

  for (let levelIdx = 0; levelIdx < LEVELS.length; levelIdx++) {
    const level = LEVELS[levelIdx]
    const filePath = path.join(OPENJLPT_DIR, 'kanji', `${level.toLowerCase()}.json`)
    const list = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    for (const entry of list) {
      const ch = entry.character
      if (!ch || seenKanji.has(ch)) continue
      seenKanji.add(ch)
      levelCounts[level] += 1

      if (preserved.has(ch)) continue

      const linkedWords = []
      const seenWords = new Set()
      for (const w of entry.words ?? []) {
        if (seenWords.has(w)) continue
        seenWords.add(w)
        const v = byWord.get(w)
        linkedWords.push(
          v
            ? { word: v.word, reading: v.reading, meanings: v.meanings, level: v.level }
            : { word: w, reading: '', meanings: [], level },
        )
        if (linkedWords.length >= 6) break
      }

      if (linkedWords.length < 6 && byKanji.has(ch)) {
        for (const v of byKanji.get(ch)) {
          if (seenWords.has(v.word)) continue
          seenWords.add(v.word)
          linkedWords.push({
            word: v.word,
            reading: v.reading,
            meanings: v.meanings,
            level: v.level,
          })
          if (linkedWords.length >= 6) break
        }
      }

      const examplePool = []
      const seenJa = new Set()
      for (const w of entry.words ?? []) {
        const v = byWord.get(w)
        if (!v) continue
        for (const ex of v.examples) {
          if (!ex.ja || !ex.en || !ex.ja.includes(ch) || seenJa.has(ex.ja)) continue
          seenJa.add(ex.ja)
          examplePool.push({ ja: ex.ja, en: ex.en })
          if (examplePool.length >= 3) break
        }
        if (examplePool.length >= 3) break
      }

      if (examplePool.length < 3 && byKanji.has(ch)) {
        for (const v of byKanji.get(ch)) {
          for (const ex of v.examples) {
            if (!ex.ja || !ex.en || !ex.ja.includes(ch) || seenJa.has(ex.ja)) continue
            seenJa.add(ex.ja)
            examplePool.push({ ja: ex.ja, en: ex.en })
            if (examplePool.length >= 3) break
          }
          if (examplePool.length >= 3) break
        }
      }

      const cp = ch.codePointAt(0)
      todo.push({
        id: `u${cp.toString(16)}`,
        kanji: ch,
        level,
        levelIdx,
        freq: Number.isFinite(entry.freq) ? entry.freq : null,
        strokes: Number.isFinite(entry.strokes) ? entry.strokes : null,
        grade: Number.isFinite(entry.grade) ? entry.grade : null,
        radical: entry.radical || '',
        onyomi: normalizeOnyomi(entry.onyomi),
        kunyomi: normalizeKunyomi(entry.kunyomi),
        meanings: Array.isArray(entry.meanings) ? entry.meanings : [],
        words: linkedWords,
        examples: examplePool,
        codePoint: cp,
      })
    }
  }

  todo.sort((a, b) => {
    if (a.levelIdx !== b.levelIdx) return a.levelIdx - b.levelIdx
    const af = a.freq ?? 999999
    const bf = b.freq ?? 999999
    if (af !== bf) return af - bf
    const as = a.strokes ?? 999
    const bs = b.strokes ?? 999
    if (as !== bs) return as - bs
    return a.codePoint - b.codePoint
  })

  const startOrder = preserved.size + 1
  todo.forEach((item, idx) => {
    item.order = startOrder + idx
    delete item.levelIdx
    delete item.codePoint
  })

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true })
  fs.writeFileSync(
    OUT_FILE,
    JSON.stringify(
      {
        preserved: [...preserved.values()],
        levelCounts,
        totalOpenJlpt: seenKanji.size,
        todoCount: todo.length,
        todo,
      },
      null,
      2,
    ),
    'utf8',
  )

  console.log('Preserved starter kanji:', preserved.size)
  console.log('OpenJLPT level counts:', levelCounts)
  console.log('Total unique OpenJLPT kanji:', seenKanji.size)
  console.log('Todo kanji to generate:', todo.length)
  console.log('Wrote:', OUT_FILE)
}

main()
