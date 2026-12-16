import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const ENRICH_DIR = path.join(ROOT, '.cache', 'kanji-enrich')
const INPUT_PATH = path.join(ENRICH_DIR, 'input.json')
const BATCHES_DIR = path.join(ENRICH_DIR, 'batches')

function stripNestedDelimiters(text) {
  let out = String(text ?? '')
  let prev
  do {
    prev = out
    out = out
      .replace(/\*\*==/g, '==')
      .replace(/==\*\*/g, '==')
      .replace(/\*==/g, '==')
      .replace(/==\*/g, '==')
  } while (out !== prev)
  return out
}

function cleanSingleLine(text) {
  return stripNestedDelimiters(text)
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '／')
    .trim()
}

function balanceInlineTokens(line) {
  let out = String(line ?? '')
  const eqMatches = out.match(/==/g) || []
  if (eqMatches.length % 2 !== 0) {
    out = out.replace(/==/g, '')
  }
  const boldMatches = out.match(/\*\*/g) || []
  if (boldMatches.length % 2 !== 0) {
    out = out.replace(/\*\*/g, '')
  }
  const openB = (out.match(/\{/g) || []).length
  const closeB = (out.match(/\}/g) || []).length
  if (openB !== closeB) {
    out = out.replace(/[{}]/g, '')
  }
  return out
}

function cleanParagraph(text) {
  const normalized = stripNestedDelimiters(String(text ?? '').replace(/\r\n/g, '\n'))
  return normalized
    .split('\n')
    .map((line) => balanceInlineTokens(line.replace(/\|/g, '／').replace(/\s+/g, ' ').trim()))
    .filter(Boolean)
    .join('\n\n')
}

function cleanBullet(text) {
  const s = cleanSingleLine(text).replace(/^[-*•]\s*/, '').trim()
  return balanceInlineTokens(s)
}

function loadEnrichmentMap() {
  const map = new Map()
  const files = fs
    .readdirSync(BATCHES_DIR)
    .filter((f) => /^batch-\d+\.json$/.test(f))
    .sort()

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(BATCHES_DIR, file), 'utf8'))
    for (const item of data.items ?? []) {
      if (item && item.kanji) {
        map.set(item.kanji, item)
      }
    }
  }
  return map
}

function formatFrequencyAndTags(entry, tags) {
  const freqText = Number.isFinite(entry.freq) && entry.freq > 0
    ? `新聞出現頻率排行第 **${entry.freq}** 名（前 2,501 常用漢字統計）。`
    : '未列入日本報紙前 2,501 高頻漢字排行，多見於特定書面語彙或人名地名。'
  const gradeText = `教育分級為「${entry.grade}」，所屬規範為「${entry.joyo}」。`
  const tagText = `常見語境標籤：${tags.join('・')}。`
  return `${freqText}${gradeText}${tagText}`
}

function formatVariantComparison(entry) {
  const jp = entry.jpChar || entry.kanji
  const tw = entry.twChar || entry.kanji
  const cn = entry.cnChar || entry.kanji
  const headerLine = `日語「**${jp}**」／繁體中文「**${tw}**」／簡體中文「**${cn}**」。`
  const noteLine = entry.strokeNote
    ? cleanParagraph(entry.strokeNote)
    : `判定結果：${entry.strokeLabel || '字形對照'}。`
  return `${headerLine}${noteLine}`
}

function sanitizeSimilar(rawSimilar, entry) {
  const out = []
  const seen = new Set([entry.kanji])
  for (const s of rawSimilar ?? []) {
    const chars = [...String(s ?? '').trim()]
    if (chars.length !== 1) continue
    const ch = chars[0]
    if (!seen.has(ch)) {
      seen.add(ch)
      out.push(ch)
    }
  }
  if (out.length < 2) {
    for (const cand of entry.visualCandidates ?? []) {
      const chars = [...String(cand ?? '').trim()]
      if (chars.length !== 1) continue
      const ch = chars[0]
      if (!seen.has(ch)) {
        seen.add(ch)
        out.push(ch)
      }
      if (out.length >= 3) break
    }
  }
  return out.slice(0, 4)
}

function sanitizeTags(rawTags) {
  const out = []
  const seen = new Set()
  for (const t of rawTags ?? []) {
    const clean = cleanBullet(t)
    if (clean && !seen.has(clean)) {
      seen.add(clean)
      out.push(clean)
    }
  }
  if (out.length === 0) out.push('日常', '常用')
  return out.slice(0, 4)
}

function formatMarkdown(entry, rich) {
  const tags = sanitizeTags(rich.tags)
  const similar = sanitizeSimilar(rich.similar, entry)
  const coreMeanings = (rich.coreMeanings ?? [])
    .map(cleanBullet)
    .filter(Boolean)
    .slice(0, 4)
  if (coreMeanings.length === 0) {
    coreMeanings.push(cleanBullet(entry.summary))
  }

  const similarDiff = (rich.similarDiff ?? [])
    .map(cleanBullet)
    .filter(Boolean)
    .slice(0, 4)
  if (similarDiff.length === 0) {
    similarDiff.push(`可對比形近字「${similar.join('、')}」，留意部首與筆畫構造差異。`)
  }

  const tableRows = (entry.existingTableRows ?? []).map(
    (r) => `| ${r.type} | ${r.reading} | ${r.words} | ${r.meaning} |`,
  )

  const exTags = Array.isArray(rich.exampleTags) ? rich.exampleTags : []
  const exampleLines = (entry.existingExamples ?? []).map((ex, idx) => {
    const tag = cleanBullet(exTags[idx] || '日常・實用')
    const zh = cleanSingleLine(ex.zh)
    const taggedZh = zh.startsWith('【') ? zh : `【${tag}】${zh}`
    return `- ${ex.ja}\n  ${taggedZh}`
  })

  const frontmatter = [
    '---',
    `id: ${entry.id}`,
    `kanji: ${entry.kanji}`,
    `onyomi: ${cleanSingleLine(entry.onyomi)}`,
    `kunyomi: ${cleanSingleLine(entry.kunyomi)}`,
  ]
  if (entry.nanori) {
    frontmatter.push(`nanori: ${cleanSingleLine(entry.nanori)}`)
  }
  frontmatter.push(
    `radical: ${cleanSingleLine(entry.radical)}`,
    `radicalPos: ${cleanSingleLine(entry.radicalPos)}`,
    `structure: ${cleanSingleLine(entry.structure)}`,
    `strokes: ${entry.strokes}`,
    `grade: ${cleanSingleLine(entry.grade)}`,
    `joyo: ${cleanSingleLine(entry.joyo)}`,
  )
  if (Number.isFinite(entry.freq) && entry.freq > 0) {
    frontmatter.push(`freq: ${entry.freq}`)
  }
  frontmatter.push(
    `category: ${cleanSingleLine(entry.category)}`,
    `level: ${cleanSingleLine(entry.level)}`,
    `order: ${entry.order}`,
    `tags: ${tags.join('・')}`,
    `similar: ${similar.join('・')}`,
    `summary: ${cleanSingleLine(entry.summary)}`,
    '---',
  )

  const sections = [
    ...frontmatter,
    '',
    '## 讀音相關',
    '',
    '### 特殊讀法',
    '',
    cleanParagraph(rich.specialReadings),
    '',
    '### 發音變化',
    '',
    cleanParagraph(rich.soundChanges),
    '',
    '### 易混淆同音字',
    '',
    cleanParagraph(rich.homophones),
    '',
    '## 意義與字源',
    '',
    '### 核心意義',
    '',
    ...coreMeanings.map((m) => `- ${m}`),
    '',
    '### 字源與字形演變',
    '',
    cleanParagraph(rich.etymology),
    '',
    '### 核心印象',
    '',
    cleanParagraph(entry.existingOrigin),
    '',
    '### 引申義與現代用法',
    '',
    cleanParagraph(rich.extendedUsage),
    '',
    '## 詞彙與用法',
    '',
    '### 常用詞彙',
    '',
    '| 讀音類型 | 讀音 | 常用詞彙 | 意思 |',
    '|---|---|---|---|',
    ...tableRows,
    '',
    '### 詞性與搭配習慣',
    '',
    cleanParagraph(rich.posAndCollocations),
    '',
    '### 常見例句',
    '',
    ...exampleLines,
    '',
    '### 成語、四字熟語與諺語',
    '',
    cleanParagraph(rich.idioms),
    '',
    '### 語體差異（正式／口語／書面）',
    '',
    cleanParagraph(rich.registerDiff),
    '',
    '## 記憶與對比',
    '',
    '### 記憶口訣',
    '',
    cleanParagraph(rich.mnemonic),
    '',
    '### 相似字對比',
    '',
    ...similarDiff.map((d) => `- ${d}`),
    '',
    '### 易寫錯提醒',
    '',
    cleanParagraph(rich.writingPitfalls),
    '',
    '## 進階與實用補充',
    '',
    '### 使用頻率與語境標籤',
    '',
    formatFrequencyAndTags(entry, tags),
    '',
    '### 文化與歷史背景',
    '',
    cleanParagraph(rich.culture),
    '',
    '### 繁簡字形對照',
    '',
    formatVariantComparison(entry),
    '',
    '### 手寫體 vs 印刷體差異',
    '',
    cleanParagraph(rich.handwritingDiff),
    '',
    `> 常見錯用與誤讀提醒：${balanceInlineTokens(cleanSingleLine(rich.commonMistakes))}`,
    '',
  ]

  return sections.join('\n')
}

function main() {
  const entries = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'))
  const richMap = loadEnrichmentMap()

  const missing = entries.filter((e) => !richMap.has(e.kanji))
  if (missing.length > 0) {
    console.error(
      `Missing ${missing.length} enriched kanji:`,
      missing.slice(0, 30).map((e) => e.kanji),
    )
    process.exit(1)
  }

  let written = 0
  for (const entry of entries) {
    const rich = richMap.get(entry.kanji)
    const outPath = path.join(ROOT, entry.filePath)
    fs.writeFileSync(outPath, formatMarkdown(entry, rich), 'utf8')
    written += 1
  }

  console.log(`Updated ${written} kanji markdown files.`)
}

main()
