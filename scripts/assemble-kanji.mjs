import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const WORK_DIR =
  process.env.KANJI_WORK_DIR || path.join(ROOT, '.cache', 'kanji-gen')
const TODO_PATH = path.join(WORK_DIR, 'openjlpt-kanji-todo.json')
const BATCH_DIR = path.join(WORK_DIR, 'batches')
const CONTENT_DIR = path.join(ROOT, 'content', 'kanji')

function cleanSingleLine(text) {
  return String(text ?? '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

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

function cleanTableCell(text) {
  return cleanSingleLine(stripNestedDelimiters(text)).replace(/\|/g, '／')
}

function cleanOrigin(text) {
  return stripNestedDelimiters(String(text ?? '').replace(/\r\n/g, '\n'))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n\n')
}

function cleanTip(text) {
  let out = cleanSingleLine(stripNestedDelimiters(text))
  out = out.replace(/^>\s*/, '').replace(/^小提醒[：:]\s*/, '').trim()
  return out
}

function cleanSummary(text) {
  let out = cleanSingleLine(stripNestedDelimiters(text))
  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim()
  }
  return out
}

function cleanExampleJa(text, kanji) {
  let out = cleanSingleLine(stripNestedDelimiters(text))
  if (!out.includes('==') && kanji && out.includes(kanji)) {
    out = out.replace(kanji, `==${kanji}==`)
  }
  return out
}

function loadGeneratedMap() {
  const map = new Map()
  const files = fs
    .readdirSync(BATCH_DIR)
    .filter((f) => /^batch-\d+\.json$/.test(f))
    .sort()
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(BATCH_DIR, file), 'utf8'))
    for (const item of data.items ?? []) {
      if (item && item.kanji) {
        map.set(item.kanji, item)
      }
    }
  }
  return map
}

function formatMarkdown(entry, note) {
  const summary = cleanSummary(note.summary)
  const origin = cleanOrigin(note.origin)
  const tip = cleanTip(note.tip)

  const tableRows = note.rows.map((r) => {
    const type = cleanTableCell(r.type) === '訓讀' ? '訓讀' : '音讀'
    const reading = cleanTableCell(r.reading)
    const words = cleanTableCell(r.words)
    const meaning = cleanTableCell(r.meaning)
    return `| ${type} | ${reading} | ${words} | ${meaning} |`
  })

  const exampleLines = note.examples.map((ex) => {
    const ja = cleanExampleJa(ex.ja, entry.kanji)
    const zh = cleanSingleLine(stripNestedDelimiters(ex.zh))
    return `- ${ja}\n  ${zh}`
  })

  const lines = [
    '---',
    `id: ${entry.id}`,
    `kanji: ${entry.kanji}`,
    `onyomi: ${cleanSingleLine(entry.onyomi)}`,
    `kunyomi: ${cleanSingleLine(entry.kunyomi)}`,
    `radical: ${cleanSingleLine(entry.radical)}`,
    `strokes: ${entry.strokes}`,
    `category: ${entry.level}`,
    `level: ${entry.level}`,
    `order: ${entry.order}`,
    `summary: ${summary}`,
    '---',
    '',
    '## 字源與核心印象',
    '',
    origin,
    '',
    '## 讀音與常用詞',
    '',
    '| 讀音類型 | 讀音 | 常用詞彙 | 意思 |',
    '|---|---|---|---|',
    ...tableRows,
    '',
    '## 常見例句',
    '',
    ...exampleLines,
    '',
    `> 小提醒：${tip}`,
    '',
  ]

  return lines.join('\n')
}

function main() {
  const { todo } = JSON.parse(fs.readFileSync(TODO_PATH, 'utf8'))
  const generated = loadGeneratedMap()

  const missing = todo.filter((e) => !generated.has(e.kanji))
  if (missing.length > 0) {
    console.error(
      `Missing ${missing.length} kanji:`,
      missing.slice(0, 30).map((e) => e.kanji),
    )
    process.exit(1)
  }

  for (const level of ['n5', 'n4', 'n3', 'n2', 'n1']) {
    const dir = path.join(CONTENT_DIR, level)
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir, { recursive: true })
  }

  let written = 0
  for (const entry of todo) {
    const note = generated.get(entry.kanji)
    const levelDir = entry.level.toLowerCase()
    const orderPrefix = String(entry.order).padStart(4, '0')
    const outPath = path.join(CONTENT_DIR, levelDir, `${orderPrefix}-${entry.id}.md`)
    fs.writeFileSync(outPath, formatMarkdown(entry, note), 'utf8')
    written += 1
  }

  console.log(`Assembled ${written} markdown files under ${CONTENT_DIR}`)
}

main()
