// Pure Markdown + frontmatter parser for kanji study documents.
// Zero external dependencies; designed to run offline in Node (Vitest) and browser.

export function parseFrontmatter(raw) {
  const source = String(raw ?? '').replace(/\r\n/g, '\n')
  if (!source.startsWith('---\n')) {
    return { meta: {}, body: source.trim() }
  }
  const end = source.indexOf('\n---\n', 4)
  if (end === -1) {
    return { meta: {}, body: source.trim() }
  }
  const header = source.slice(4, end)
  const body = source.slice(end + 5).trim()
  const meta = {}

  for (const line of header.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const sep = trimmed.indexOf(':')
    if (sep === -1) continue
    const key = trimmed.slice(0, sep).trim()
    let val = trimmed.slice(sep + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if ((key === 'order' || key === 'strokes' || key === 'freq') && /^\d+$/.test(val)) {
      meta[key] = Number(val)
    } else {
      meta[key] = val
    }
  }

  return { meta, body }
}

const INLINE_DELIMITERS = [
  { open: '**', close: '**', type: 'strong' },
  { open: '==', close: '==', type: 'mark' },
  { open: '`', close: '`', type: 'code' },
  { open: '*', close: '*', type: 'em' },
]

function pushText(tokens, text) {
  if (!text) return
  const prev = tokens[tokens.length - 1]
  if (prev && prev.type === 'text') {
    prev.text += text
  } else {
    tokens.push({ type: 'text', text })
  }
}

const READING_PREFIXES = [
  { prefix: 'on:', type: 'on' },
  { prefix: 'kun:', type: 'kun' },
  { prefix: 'special:', type: 'special' },
]

const READING_TYPE_TONES = {
  音讀: 'on',
  訓讀: 'kun',
  連濁: 'kun',
  '訓讀（量詞）': 'kun',
  熟字訓: 'special',
  特殊讀音: 'special',
  名乘: 'special',
}

export function readingTypeTone(label) {
  return READING_TYPE_TONES[String(label ?? '').trim()] ?? null
}

export function hasRubyTokens(tokens) {
  if (!Array.isArray(tokens)) return false
  return tokens.some(
    (t) => t.type === 'ruby' || (Array.isArray(t.children) && hasRubyTokens(t.children)),
  )
}

export function extractListReadingTypes(block) {
  if (!block || block.type !== 'list' || !Array.isArray(block.items)) return []
  const present = new Set()
  for (const itemLines of block.items) {
    const firstLine = itemLines?.[0]
    if (!Array.isArray(firstLine)) continue
    for (const token of firstLine) {
      if (token.type === 'mark' && token.readingType) {
        present.add(token.readingType)
      }
    }
  }
  return ['on', 'kun', 'special'].filter((t) => present.has(t))
}

export function parseInline(text) {
  const input = String(text ?? '')
  if (!input) return []
  const tokens = []
  let i = 0

  while (i < input.length) {
    if (input[i] === '{') {
      const closeIdx = input.indexOf('}', i + 1)
      if (closeIdx > i + 1) {
        const inner = input.slice(i + 1, closeIdx)
        const barIdx = inner.indexOf('|')
        if (
          barIdx > 0 &&
          barIdx < inner.length - 1 &&
          !inner.includes('{') &&
          inner.indexOf('|', barIdx + 1) === -1
        ) {
          tokens.push({
            type: 'ruby',
            text: inner.slice(0, barIdx),
            reading: inner.slice(barIdx + 1),
          })
          i = closeIdx + 1
          continue
        }
      }
    }

    let matched = false
    for (const delim of INLINE_DELIMITERS) {
      if (!input.startsWith(delim.open, i)) continue
      const contentStart = i + delim.open.length
      const closeIdx = input.indexOf(delim.close, contentStart)
      if (closeIdx > contentStart) {
        const rawInner = input.slice(contentStart, closeIdx)
        if (delim.type === 'mark') {
          let readingType = null
          let inner = rawInner
          for (const rp of READING_PREFIXES) {
            if (inner.startsWith(rp.prefix)) {
              readingType = rp.type
              inner = inner.slice(rp.prefix.length)
              break
            }
          }
          const children = parseInline(inner)
          const plainText = children.map((c) => c.text ?? '').join('')
          const hasRich = children.some((c) => c.type !== 'text')
          const token = { type: 'mark', text: plainText }
          if (readingType) token.readingType = readingType
          if (hasRich) token.children = children
          tokens.push(token)
        } else {
          tokens.push({
            type: delim.type,
            text: rawInner,
          })
        }
        i = closeIdx + delim.close.length
        matched = true
        break
      }
    }
    if (!matched) {
      pushText(tokens, input[i])
      i += 1
    }
  }

  return tokens
}

function splitTableCells(line) {
  const trimmed = line.trim()
  const inner = trimmed.replace(/^\|/, '').replace(/\|$/, '')
  const cells = []
  let current = ''
  let braceDepth = 0
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]
    if (ch === '{') {
      braceDepth += 1
      current += ch
    } else if (ch === '}') {
      if (braceDepth > 0) braceDepth -= 1
      current += ch
    } else if (ch === '|' && braceDepth === 0) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

function isTableSeparator(line) {
  const trimmed = line.trim()
  if (!trimmed.includes('|')) return false
  const cells = splitTableCells(trimmed)
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell))
}

function isTableRow(line) {
  const trimmed = line.trim()
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length >= 3
}

function isHeading(line) {
  return /^(#{2,4})\s+(.+)$/.exec(line)
}

function isUnorderedItem(line) {
  return /^[-*]\s+(.+)$/.exec(line)
}

function isOrderedItem(line) {
  return /^\d+\.\s+(.+)$/.exec(line)
}

function isBlockquote(line) {
  return /^>\s?(.*)$/.exec(line)
}

function isHr(line) {
  return /^(?:-{3,}|\*{3,})$/.test(line.trim())
}

function isSpecialLine(line) {
  return (
    line.trim() === '' ||
    Boolean(isHeading(line)) ||
    isHr(line) ||
    Boolean(isBlockquote(line)) ||
    Boolean(isUnorderedItem(line)) ||
    Boolean(isOrderedItem(line)) ||
    isTableRow(line)
  )
}

export function parseMarkdown(body) {
  const lines = String(body ?? '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '') {
      i += 1
      continue
    }

    const heading = isHeading(line)
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length,
        tokens: parseInline(heading[2].trim()),
      })
      i += 1
      continue
    }

    if (isHr(line)) {
      blocks.push({ type: 'hr' })
      i += 1
      continue
    }

    if (isBlockquote(line)) {
      const quoteLines = []
      while (i < lines.length) {
        const qm = isBlockquote(lines[i])
        if (!qm) break
        quoteLines.push(parseInline(qm[1].trim()))
        i += 1
      }
      blocks.push({ type: 'blockquote', lines: quoteLines })
      continue
    }

    if (
      isTableRow(line) &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableCells(line).map((cell) => parseInline(cell))
      i += 2
      const rows = []
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableCells(lines[i]).map((cell) => parseInline(cell)))
        i += 1
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    const ulMatch = isUnorderedItem(line)
    const olMatch = isOrderedItem(line)
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch)
      const matcher = ordered ? isOrderedItem : isUnorderedItem
      const items = []

      while (i < lines.length) {
        const itemMatch = matcher(lines[i])
        if (!itemMatch) break
        const itemLines = [parseInline(itemMatch[1].trim())]
        i += 1
        while (
          i < lines.length &&
          lines[i].trim() !== '' &&
          /^\s{2,}\S/.test(lines[i]) &&
          !isUnorderedItem(lines[i].trim()) &&
          !isOrderedItem(lines[i].trim())
        ) {
          itemLines.push(parseInline(lines[i].trim()))
          i += 1
        }
        items.push(itemLines)
      }

      blocks.push({ type: 'list', ordered, items })
      continue
    }

    const paraLines = []
    while (i < lines.length && !isSpecialLine(lines[i])) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        tokens: parseInline(paraLines.join(' ')),
      })
    } else {
      i += 1
    }
  }

  return blocks
}

const HEADING_ICON_KEYS = {
  讀音相關: 'reading',
  意義與字源: 'origin',
  詞彙與用法: 'vocab',
  記憶與對比: 'memory',
  進階與實用補充: 'extra',
  一句話抓重點: 'summary',
  快速對照表: 'table',
  典型情境拆解: 'scenes',
}

function headingPlainText(block) {
  return (block?.tokens ?? []).map((t) => t.text ?? '').join('').trim()
}

export function headingIconKey(title) {
  return HEADING_ICON_KEYS[String(title ?? '').trim()] ?? 'default'
}

export function groupBlocksIntoSections(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) return []

  const sections = []
  let currentSection = null
  let currentSub = null

  const ensureSection = () => {
    if (!currentSection) {
      currentSection = {
        heading: null,
        title: '',
        iconKey: 'default',
        subsections: [],
      }
      sections.push(currentSection)
      currentSub = null
    }
    return currentSection
  }

  const ensureSub = () => {
    const sec = ensureSection()
    if (!currentSub) {
      currentSub = { heading: null, title: '', blocks: [] }
      sec.subsections.push(currentSub)
    }
    return currentSub
  }

  for (const block of blocks) {
    if (block?.type === 'heading' && block.level === 2) {
      const title = headingPlainText(block)
      currentSection = {
        heading: block,
        title,
        iconKey: headingIconKey(title),
        subsections: [],
      }
      sections.push(currentSection)
      currentSub = null
    } else if (block?.type === 'heading' && block.level === 3) {
      const sec = ensureSection()
      currentSub = { heading: block, title: headingPlainText(block), blocks: [] }
      sec.subsections.push(currentSub)
    } else {
      ensureSub().blocks.push(block)
    }
  }

  return sections
}

export function listVariantForBlock(subTitle, block) {
  const title = String(subTitle ?? '').trim()
  if (title === '核心意義') return 'ordered'
  if (title === '常見例句' || extractListReadingTypes(block).length > 0) return 'plain'
  return block?.ordered ? 'ordered' : 'unordered'
}

export function splitBlocksBeforeHeading(blocks, headingText) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { before: [], after: [] }
  }
  const target = String(headingText ?? '').trim()
  const idx = blocks.findIndex(
    (b) =>
      b.type === 'heading' &&
      b.level === 2 &&
      headingPlainText(b) === target,
  )
  if (idx === -1) {
    return { before: blocks, after: [] }
  }
  return {
    before: blocks.slice(0, idx),
    after: blocks.slice(idx),
  }
}

export function parseKanjiMarkdown(raw, fallbackId = '') {
  const { meta, body } = parseFrontmatter(raw)
  const id = String(meta.id || fallbackId).trim()
  const kanji = String(meta.kanji || id).trim()
  const onyomi = String(meta.onyomi || '').trim()
  const kunyomi = String(meta.kunyomi || '').trim()
  const nanori = String(meta.nanori || '').trim()
  const radical = String(meta.radical || '').trim()
  const radicalPos = String(meta.radicalPos || '').trim()
  const structure = String(meta.structure || '').trim()
  const strokes = Number.isFinite(meta.strokes) ? meta.strokes : null
  const grade = String(meta.grade || '').trim()
  const joyo = String(meta.joyo || '').trim()
  const freq = Number.isFinite(meta.freq) ? meta.freq : null
  const category = String(meta.category || '基礎漢字').trim()
  const level = String(meta.level || '').trim()
  const kind = String(meta.kind || 'kanji').trim()
  const order = Number.isFinite(meta.order) ? meta.order : 99999
  const tags = String(meta.tags || '').trim()
  const similar = String(meta.similar || '').trim()
  const summary = String(meta.summary || '').trim()

  return {
    id,
    kanji,
    onyomi,
    kunyomi,
    nanori,
    radical,
    radicalPos,
    structure,
    strokes,
    grade,
    joyo,
    freq,
    category,
    level,
    kind,
    order,
    tags,
    similar,
    summary,
    blocks: parseMarkdown(body),
    rawBody: body,
  }
}
