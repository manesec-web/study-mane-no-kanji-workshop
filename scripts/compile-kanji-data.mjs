import fs from 'node:fs'
import path from 'node:path'
import { parseKanjiMarkdown, readingTypeTone } from '../src/study/markdown.js'
import { sortKanji } from '../src/study/kanji.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const CONTENT_DIR = path.join(ROOT, 'content', 'kanji')
const DATA_DIR = path.join(ROOT, 'src', 'data')
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks')
const VOCAB_DIR = path.join(DATA_DIR, 'vocab')
const CHUNK_LOADERS_PATH = path.join(ROOT, 'src', 'study', 'kanji-chunks.js')
const HIRA_ONLY_RE = /^[ぁ-ゖー]+$/
const RUBY_TAG_RE = /\{([^|{}]+)\|([^|{}]+)\}/g

const ALLOWED_CATEGORIES = new Set(['N5', 'N4', 'N3', 'N2', 'N1', '易混淆漢字比較'])
const ALLOWED_READING_TYPES = new Set([
  '音讀',
  '訓讀',
  '熟字訓',
  '連濁',
  '名乘',
  '特殊讀音',
  '訓讀（量詞）',
])
const REQUIRED_H2 = [
  '讀音相關',
  '意義與字源',
  '詞彙與用法',
  '記憶與對比',
  '進階與實用補充',
]
const REQUIRED_H3 = [
  '特殊讀法',
  '發音變化',
  '易混淆同音字',
  '核心意義',
  '字源與字形演變',
  '核心印象',
  '引申義與現代用法',
  '常用詞彙',
  '詞性與搭配習慣',
  '常見例句',
  '成語、四字熟語與諺語',
  '語體差異（正式／口語／書面）',
  '記憶口訣',
  '相似字對比',
  '易寫錯提醒',
  '使用頻率與語境標籤',
  '文化與歷史背景',
  '繁簡字形對照',
  '手寫體 vs 印刷體差異',
]
const MAX_CHUNK_SIZE = 200

function walkMarkdownFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walkMarkdownFiles(full))
    } else if (entry.name.endsWith('.md')) {
      files.push(full)
    }
  }
  return files.sort()
}

function fallbackIdFromPath(filePath) {
  const base = path.basename(filePath)
  return base.replace(/\.md$/i, '').replace(/^\d+-/, '')
}

function chunkKeyForCategory(category) {
  if (category === '易混淆漢字比較') return 'compare'
  return category.toLowerCase()
}

function tokensToText(tokens) {
  return (tokens ?? []).map((t) => t.text ?? '').join('')
}

function findVocabTable(blocks) {
  return (blocks ?? []).find(
    (b) => b.type === 'table' && tokensToText(b.headers?.[0]).trim() === '讀音類型',
  )
}

function findExampleList(blocks) {
  const list = blocks ?? []
  const idx = list.findIndex(
    (b) => b.type === 'heading' && tokensToText(b.tokens).trim() === '常見例句',
  )
  if (idx !== -1) {
    for (let i = idx + 1; i < list.length; i++) {
      if (list[i].type === 'list') return list[i]
      if (list[i].type === 'heading') break
    }
  }
  return list.find((b) => b.type === 'list')
}

function validateEntry(entry, errors) {
  if (!entry.id) errors.push(`Empty id for ${entry.kanji}`)
  if (!entry.kanji) errors.push(`Empty kanji for ${entry.id}`)
  if (!ALLOWED_CATEGORIES.has(entry.category)) {
    errors.push(`Invalid category "${entry.category}" on ${entry.id}`)
  }
  if (!entry.level) errors.push(`Empty level on ${entry.id}`)
  if (!entry.summary) errors.push(`Empty summary on ${entry.id}`)
  if (/\*\*|==|`/.test(entry.summary)) {
    errors.push(`Markdown delimiter leaked into summary on ${entry.id}`)
  }
  if (!Array.isArray(entry.blocks) || entry.blocks.length < 4) {
    errors.push(`Too few markdown blocks (${entry.blocks?.length ?? 0}) on ${entry.id}`)
  }
  if (/\*\*==|==\*\*/.test(entry.rawBody)) {
    errors.push(`Nested **== or ==** found in ${entry.id}`)
  }

  const lines = entry.rawBody.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const eqCount = (lines[i].match(/==/g) || []).length
    const boldCount = (lines[i].match(/\*\*/g) || []).length
    const openBraces = (lines[i].match(/\{/g) || []).length
    const closeBraces = (lines[i].match(/\}/g) || []).length
    if (eqCount % 2 !== 0) {
      errors.push(`Unbalanced == on ${entry.id}:${i + 1}`)
    }
    if (boldCount % 2 !== 0) {
      errors.push(`Unbalanced ** on ${entry.id}:${i + 1}`)
    }
    if (openBraces !== closeBraces) {
      errors.push(`Unbalanced {} on ${entry.id}:${i + 1}`)
    }
    let m
    RUBY_TAG_RE.lastIndex = 0
    while ((m = RUBY_TAG_RE.exec(lines[i])) !== null) {
      if (/[ァ-ヶ]/.test(m[2])) {
        errors.push(`Katakana in ruby reading "${m[2]}" on ${entry.id}:${i + 1}`)
      }
    }
  }

  if (entry.kind === 'compare') return

  if (/[^ァ-ヶー・]/.test(entry.onyomi)) {
    errors.push(`Invalid onyomi characters "${entry.onyomi}" on ${entry.id}`)
  }
  if (/[^ぁ-ゖー・（）]/.test(entry.kunyomi)) {
    errors.push(`Invalid kunyomi characters "${entry.kunyomi}" on ${entry.id}`)
  }

  for (const field of ['radicalPos', 'structure', 'grade', 'joyo', 'tags', 'similar']) {
    if (!entry[field]) {
      errors.push(`Missing frontmatter "${field}" on ${entry.id}`)
    }
  }

  const h2Titles = entry.blocks
    .filter((b) => b.type === 'heading' && b.level === 2)
    .map((b) => tokensToText(b.tokens).trim())
  if (JSON.stringify(h2Titles) !== JSON.stringify(REQUIRED_H2)) {
    errors.push(`Unexpected H2 sequence [${h2Titles.join(', ')}] on ${entry.id}`)
  }

  const h3Set = new Set(
    entry.blocks
      .filter((b) => b.type === 'heading' && b.level === 3)
      .map((b) => tokensToText(b.tokens).trim()),
  )
  for (const reqH3 of REQUIRED_H3) {
    if (!h3Set.has(reqH3)) {
      errors.push(`Missing H3 "${reqH3}" on ${entry.id}`)
    }
  }

  if (!entry.blocks.some((b) => b.type === 'blockquote')) {
    errors.push(`Missing blockquote tip on ${entry.id}`)
  }

  const vocabTable = findVocabTable(entry.blocks)
  if (!vocabTable) {
    errors.push(`Missing 常用詞彙 table on ${entry.id}`)
  }
  const tables = vocabTable ? [vocabTable] : []
  for (const table of tables) {
    for (const row of table.rows) {
      if (row.length !== 4) {
        errors.push(`Expected 4 table columns on ${entry.id}, got ${row.length}`)
        continue
      }
      const type = tokensToText(row[0]).trim()
      const reading = tokensToText(row[1]).trim()
      const words = tokensToText(row[2]).trim()

      if (!ALLOWED_READING_TYPES.has(type)) {
        errors.push(`Unexpected reading type "${type}" on ${entry.id}`)
      }
      const hasKata = /[ァ-ヶ]/.test(reading)
      const hasHira = /[ぁ-ゖ]/.test(reading)
      if (type === '音讀' && hasHira && !hasKata) {
        errors.push(`音讀 row has hiragana-only reading "${reading}" on ${entry.id}`)
      }
      if (type === '訓讀' && hasKata && !hasHira) {
        errors.push(`訓讀 row has katakana-only reading "${reading}" on ${entry.id}`)
      }

      for (const piece of words.split('、')) {
        const clean = piece.trim()
        if (!clean) continue
        const head = clean.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim()
        if (head && !head.includes(entry.kanji)) {
          errors.push(`Word "${clean}" missing target kanji ${entry.kanji} on ${entry.id}`)
        }
      }
    }
  }

  const exList = findExampleList(entry.blocks)
  if (!exList || exList.items.length < 2) {
    errors.push(`Expected at least 2 example items on ${entry.id}`)
  } else {
    for (const itemLines of exList.items) {
      const jaTokens = itemLines[0] ?? []
      const ja = tokensToText(jaTokens)
      if (!ja.includes(entry.kanji)) {
        errors.push(`Example missing target kanji ${entry.kanji} on ${entry.id}: ${ja}`)
      }
      if (!jaTokens.some((t) => t.type === 'mark')) {
        errors.push(`Example missing ==highlight== on ${entry.id}: ${ja}`)
      }
      if (!jaTokens.some((t) => t.type === 'mark' && t.readingType)) {
        errors.push(`Example missing readingType (on/kun/special) on ${entry.id}: ${ja}`)
      }
      const hasRuby = jaTokens.some(
        (t) => t.type === 'ruby' || (Array.isArray(t.children) && t.children.some((c) => c.type === 'ruby')),
      )
      if (!hasRuby) {
        errors.push(`Example missing ruby furigana on ${entry.id}: ${ja}`)
      }
    }
  }
}

function buildVocabPools(sorted) {
  const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']
  const rawItems = []
  const validReadingsByWord = new Map()

  for (const entry of sorted) {
    if (entry.kind === 'compare' || !LEVELS.includes(entry.level)) continue
    const table = findVocabTable(entry.blocks)
    if (!table) continue

    for (const row of table.rows) {
      if (row.length < 4) continue
      const typeLabel = tokensToText(row[0]).trim()
      const readingType = readingTypeTone(typeLabel) || 'on'
      const wordsText = tokensToText(row[2]).trim()
      const meaningsText = tokensToText(row[3]).trim()

      const wordPieces = wordsText.split('、').map((s) => s.trim()).filter(Boolean)
      const meaningPieces = meaningsText.split('、').map((s) => s.trim()).filter(Boolean)
      const aligned = meaningPieces.length === wordPieces.length

      wordPieces.forEach((piece, idx) => {
        const m = /^(.+?)[（(]([^）)]+)[）)]$/.exec(piece)
        if (!m) return
        const word = m[1].trim()
        const reading = m[2].trim().split(/[・／\/]/)[0].trim()
        if (!word || !HIRA_ONLY_RE.test(reading)) return
        const meaning = aligned ? meaningPieces[idx] : meaningsText

        if (!validReadingsByWord.has(word)) {
          validReadingsByWord.set(word, new Set())
        }
        validReadingsByWord.get(word).add(reading)

        rawItems.push({
          level: entry.level,
          w: word,
          r: reading,
          m: meaning,
          k: entry.id,
          c: entry.kanji,
          t: readingType,
        })
      })
    }
  }

  const byLevel = Object.fromEntries(LEVELS.map((l) => [l, []]))
  const seenPerLevel = Object.fromEntries(LEVELS.map((l) => [l, new Set()]))

  for (const item of rawItems) {
    const key = `${item.w}|${item.r}`
    if (seenPerLevel[item.level].has(key)) continue
    seenPerLevel[item.level].add(key)
    const record = {
      w: item.w,
      r: item.r,
      m: item.m,
      k: item.k,
      c: item.c,
      t: item.t,
    }
    const allReadings = validReadingsByWord.get(item.w)
    if (allReadings && allReadings.size > 1) {
      record.vr = [...allReadings]
    }
    byLevel[item.level].push(record)
  }

  fs.rmSync(VOCAB_DIR, { recursive: true, force: true })
  fs.mkdirSync(VOCAB_DIR, { recursive: true })

  const meta = {}
  for (const level of LEVELS) {
    const list = byLevel[level]
    meta[level] = list.length
    fs.writeFileSync(
      path.join(VOCAB_DIR, `${level.toLowerCase()}.json`),
      JSON.stringify(list),
      'utf8',
    )
  }
  fs.writeFileSync(path.join(VOCAB_DIR, 'meta.json'), JSON.stringify(meta), 'utf8')
  return meta
}

function main() {
  const files = walkMarkdownFiles(CONTENT_DIR)
  const parsedList = files.map((filePath) => {
    const raw = fs.readFileSync(filePath, 'utf8')
    return parseKanjiMarkdown(raw, fallbackIdFromPath(filePath))
  })

  const sorted = sortKanji(parsedList)
  const seenIds = new Set()
  const errors = []

  for (const entry of sorted) {
    if (seenIds.has(entry.id)) errors.push(`Duplicate id: ${entry.id}`)
    seenIds.add(entry.id)
    validateEntry(entry, errors)
  }

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} error(s):`)
    console.error(errors.slice(0, 30).join('\n'))
    process.exit(1)
  }

  const byBucket = new Map()
  for (const entry of sorted) {
    const baseKey = chunkKeyForCategory(entry.category)
    if (!byBucket.has(baseKey)) byBucket.set(baseKey, [])
    byBucket.get(baseKey).push(entry)
  }

  fs.rmSync(CHUNKS_DIR, { recursive: true, force: true })
  fs.mkdirSync(CHUNKS_DIR, { recursive: true })

  const chunkPayloads = new Map()
  const entryChunkMap = new Map()
  const levelCounts = {}

  for (const [baseKey, entries] of byBucket.entries()) {
    levelCounts[entries[0].category] = entries.length
    const numChunks = Math.max(1, Math.ceil(entries.length / MAX_CHUNK_SIZE))
    const perChunk = Math.ceil(entries.length / numChunks)

    for (let i = 0; i < numChunks; i++) {
      const slice = entries.slice(i * perChunk, (i + 1) * perChunk)
      const chunkName = numChunks === 1 ? baseKey : `${baseKey}-${i + 1}`
      const bodyMap = {}
      for (const entry of slice) {
        bodyMap[entry.id] = entry.rawBody
        entryChunkMap.set(entry.id, chunkName)
      }
      chunkPayloads.set(chunkName, bodyMap)
    }
  }

  const indexList = sorted.map((entry, idx) => {
    const record = {
      id: entry.id,
      kanji: entry.kanji,
      onyomi: entry.onyomi,
      kunyomi: entry.kunyomi,
      radical: entry.radical,
      strokes: entry.strokes,
      level: entry.level,
      summary: entry.summary,
      chunk: entryChunkMap.get(entry.id),
    }
    if (entry.nanori) record.nanori = entry.nanori
    if (entry.radicalPos) record.radicalPos = entry.radicalPos
    if (entry.structure) record.structure = entry.structure
    if (entry.grade) record.grade = entry.grade
    if (entry.joyo) record.joyo = entry.joyo
    if (Number.isFinite(entry.freq) && entry.freq > 0) record.freq = entry.freq
    if (entry.tags) record.tags = entry.tags
    if (entry.similar) record.similar = entry.similar
    if (entry.category !== entry.level) record.category = entry.category
    if (entry.kind !== 'kanji') record.kind = entry.kind
    if (entry.order !== idx + 1) record.order = entry.order
    return record
  })

  fs.writeFileSync(
    path.join(DATA_DIR, 'kanji-index.json'),
    JSON.stringify(indexList),
    'utf8',
  )

  const chunkStats = []
  for (const [chunkName, payload] of chunkPayloads.entries()) {
    const chunkPath = path.join(CHUNKS_DIR, `${chunkName}.json`)
    const json = JSON.stringify(payload)
    fs.writeFileSync(chunkPath, json, 'utf8')
    chunkStats.push({
      chunk: chunkName,
      count: Object.keys(payload).length,
      kb: Math.round((Buffer.byteLength(json, 'utf8') / 1024) * 10) / 10,
    })
  }

  const loaderLines = [
    '// Auto-generated by scripts/compile-kanji-data.mjs. Do not edit manually.',
    'export const KANJI_CHUNK_LOADERS = {',
    ...[...chunkPayloads.keys()].map(
      (chunkName) => `  '${chunkName}': () => import('../data/chunks/${chunkName}.json'),`,
    ),
    '}',
    '',
  ]
  fs.writeFileSync(CHUNK_LOADERS_PATH, loaderLines.join('\n'), 'utf8')

  const vocabMeta = buildVocabPools(sorted)

  const indexKb =
    Math.round((fs.statSync(path.join(DATA_DIR, 'kanji-index.json')).size / 1024) * 10) / 10
  console.log(`Compiled ${indexList.length} kanji entries (index: ${indexKb} KB)`)
  console.log('Category counts:', levelCounts)
  console.log('Vocab quiz pool counts:', vocabMeta)
  console.log('Chunks:', chunkStats)
}

main()
