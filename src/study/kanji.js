// Pure kanji collection helpers: sorting, lookup, neighbors, readings, and search grouping.

export function sortKanji(list) {
  return [...list].sort((a, b) => {
    const orderDiff = (a.order ?? 99999) - (b.order ?? 99999)
    if (orderDiff !== 0) return orderDiff
    return String(a.id).localeCompare(String(b.id))
  })
}

export function findKanji(list, id) {
  if (!id || !Array.isArray(list)) return null
  return list.find((entry) => entry.id === id) ?? null
}

export function neighborKanji(list, id) {
  if (!Array.isArray(list) || list.length === 0) {
    return { index: -1, total: 0, prev: null, next: null }
  }
  const index = list.findIndex((entry) => entry.id === id)
  if (index === -1) {
    return { index: -1, total: list.length, prev: null, next: null }
  }
  return {
    index,
    total: list.length,
    prev: index > 0 ? list[index - 1] : null,
    next: index < list.length - 1 ? list[index + 1] : null,
  }
}

export function matchParts(text, query) {
  if (!text) return [{ text: '', highlight: false }]
  if (!query) return [{ text, highlight: false }]
  const lowerText = text.toLowerCase()
  const lowerQuery = query.toLowerCase()
  const idx = lowerText.indexOf(lowerQuery)
  if (idx === -1) return [{ text, highlight: false }]
  const parts = []
  if (idx > 0) parts.push({ text: text.slice(0, idx), highlight: false })
  parts.push({ text: text.slice(idx, idx + query.length), highlight: true })
  if (idx + query.length < text.length) {
    parts.push({ text: text.slice(idx + query.length), highlight: false })
  }
  return parts
}

const LEVEL_TONES = {
  N5: 'green',
  N4: 'blue',
  N3: 'purple',
  N2: 'red',
  N1: 'red',
  比較: 'amber',
}

const LEVEL_ORDER = { N5: 0, N4: 1, N3: 2, N2: 3, N1: 4 }

export function levelTone(level) {
  return LEVEL_TONES[String(level ?? '').trim()] ?? 'default'
}

export function buildBasicInfoItems(entry) {
  if (!entry || entry.kind === 'compare') return []
  const items = [
    { label: '總畫數', value: entry.strokes ? `${entry.strokes} 畫` : '—' },
    {
      label: '部首與位置',
      value: entry.radical
        ? entry.radicalPos
          ? `${entry.radical}（${entry.radicalPos}）`
          : entry.radical
        : '—',
    },
    { label: '字形結構', value: entry.structure || '—' },
    { label: 'JLPT 等級', value: entry.level || '—' },
    { label: '日本學年', value: entry.grade || '—' },
    { label: '常用漢字表', value: entry.joyo || '—' },
    {
      label: '報紙頻率',
      value:
        Number.isFinite(entry.freq) && entry.freq > 0
          ? `第 ${entry.freq} 名`
          : '前 2,501 名外',
    },
    { label: '語境標籤', value: entry.tags || '—' },
  ]
  if (entry.nanori) {
    items.push({ label: '名乗り讀音', value: entry.nanori })
  }
  return items
}

function toRelationChip(item) {
  return {
    id: item.id,
    kanji: item.kanji,
    level: item.level || '',
    levelTone: levelTone(item.level),
    reading: formatReadings(item),
  }
}

function compareByLevelAndOrder(a, b) {
  const la = LEVEL_ORDER[a.level] ?? 9
  const lb = LEVEL_ORDER[b.level] ?? 9
  if (la !== lb) return la - lb
  return (a.order ?? 99999) - (b.order ?? 99999)
}

export function buildKanjiRelations(list, entry, { limit = 12 } = {}) {
  const empty = {
    similar: [],
    sameRadical: { items: [], total: 0 },
    sameOnyomi: { items: [], total: 0 },
  }
  if (!Array.isArray(list) || !entry || entry.kind === 'compare') {
    return empty
  }

  const singleEntries = list.filter((item) => item && item.kind !== 'compare')
  const byKanji = new Map()
  for (const item of singleEntries) {
    if (item.kanji && !byKanji.has(item.kanji)) {
      byKanji.set(item.kanji, item)
    }
  }

  const similar = []
  const seenSim = new Set([entry.kanji])
  for (const rawChar of String(entry.similar ?? '').split('・')) {
    const ch = rawChar.trim()
    if (!ch || seenSim.has(ch)) continue
    seenSim.add(ch)
    const hit = byKanji.get(ch)
    similar.push(
      hit
        ? toRelationChip(hit)
        : { id: null, kanji: ch, level: '', levelTone: 'default', reading: '' },
    )
  }

  const radicalMatches = entry.radical
    ? singleEntries
        .filter((item) => item.id !== entry.id && item.radical === entry.radical)
        .sort(compareByLevelAndOrder)
    : []

  const myOnyomi = new Set(
    String(entry.onyomi ?? '')
      .split('・')
      .map((s) => s.trim())
      .filter(Boolean),
  )
  const onyomiMatches =
    myOnyomi.size > 0
      ? singleEntries
          .filter((item) => {
            if (item.id === entry.id || !item.onyomi) return false
            return item.onyomi
              .split('・')
              .some((r) => myOnyomi.has(r.trim()))
          })
          .sort(compareByLevelAndOrder)
      : []

  const cap = Math.max(1, Number.isFinite(limit) ? Math.floor(limit) : 12)
  return {
    similar,
    sameRadical: {
      items: radicalMatches.slice(0, cap).map(toRelationChip),
      total: radicalMatches.length,
    },
    sameOnyomi: {
      items: onyomiMatches.slice(0, cap).map(toRelationChip),
      total: onyomiMatches.length,
    },
  }
}

export function buildKanjiTags(entry) {
  if (!entry) return []
  const tags = []
  const seen = new Set()

  const add = (text, tone = 'default') => {
    const clean = String(text ?? '').trim()
    if (!clean || seen.has(clean)) return
    seen.add(clean)
    tags.push({ text: clean, tone })
  }

  if (entry.level) {
    add(entry.level, levelTone(entry.level))
  }
  if (entry.category) {
    add(entry.category, 'default')
  }
  if (entry.radical) {
    add(`部首：${entry.radical}`, 'default')
  }
  if (entry.strokes) {
    add(`${entry.strokes} 畫`, 'default')
  }

  return tags
}

export function normalizeReading(text) {
  return String(text ?? '')
    .trim()
    .toLowerCase()
    .replace(/[（）()]/g, '')
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
}

export const LEARN_VIEW_MODES = ['list', 'grid']

export function formatKanjiCellTitle(entry) {
  if (!entry) return ''
  const kanji = String(entry.kanji ?? '').trim()
  if (!kanji) return ''
  const reading = String(entry.readingPreview || formatReadings(entry) || '').trim()
  const summary = String(entry.summary ?? '').trim()
  return `${kanji}${reading ? `（${reading}）` : ''}${summary ? ` — ${summary}` : ''}`
}

export function formatReadings(entry) {
  if (!entry) return ''
  const on = String(entry.onyomi ?? '').trim()
  const kun = String(entry.kunyomi ?? '').trim()
  if (on && kun) return `${on} / ${kun}`
  return on || kun
}

const LEVEL_CATEGORIES = ['N5', 'N4', 'N3', 'N2', 'N1']
const COMPARE_CATEGORY = '易混淆漢字比較'

export function extractCategories(list) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const categories = []
  for (const item of list) {
    const category = item.category || '基礎漢字'
    if (!seen.has(category)) {
      seen.add(category)
      categories.push(category)
    }
  }
  const levels = LEVEL_CATEGORIES.filter((cat) => seen.has(cat))
  const custom = categories.filter(
    (cat) => !LEVEL_CATEGORIES.includes(cat) && cat !== COMPARE_CATEGORY,
  )
  const compare = seen.has(COMPARE_CATEGORY) ? [COMPARE_CATEGORY] : []
  return [...levels, ...custom, ...compare]
}

export function filterKanjiGroups(list, rawQuery = '', selectedCategory = '') {
  const query = String(rawQuery ?? '').trim()
  const lower = query.toLowerCase()
  const normalizedQuery = normalizeReading(query)
  const categoryFilter = String(selectedCategory ?? '').trim()
  const groups = new Map()

  for (const item of list) {
    const category = item.category || '基礎漢字'
    if (categoryFilter && category !== categoryFilter) {
      continue
    }

    const kanjiMatch = lower !== '' && item.kanji.toLowerCase().includes(lower)
    const onyomiMatch =
      normalizedQuery !== '' && normalizeReading(item.onyomi).includes(normalizedQuery)
    const kunyomiMatch =
      normalizedQuery !== '' && normalizeReading(item.kunyomi).includes(normalizedQuery)
    const radicalMatch = lower !== '' && (item.radical ?? '').toLowerCase().includes(lower)
    const idMatch = lower !== '' && (item.id ?? '').toLowerCase().includes(lower)
    const categoryMatch = lower !== '' && category.toLowerCase().includes(lower)
    const levelMatch = lower !== '' && (item.level ?? '').toLowerCase().includes(lower)
    const summaryMatch = lower !== '' && (item.summary ?? '').toLowerCase().includes(lower)
    const tagsMatch = lower !== '' && (item.tags ?? '').toLowerCase().includes(lower)
    const gradeMatch = lower !== '' && (item.grade ?? '').toLowerCase().includes(lower)
    const joyoMatch = lower !== '' && (item.joyo ?? '').toLowerCase().includes(lower)
    const structureMatch = lower !== '' && (item.structure ?? '').toLowerCase().includes(lower)

    if (
      lower !== '' &&
      !kanjiMatch &&
      !onyomiMatch &&
      !kunyomiMatch &&
      !radicalMatch &&
      !idMatch &&
      !categoryMatch &&
      !levelMatch &&
      !summaryMatch &&
      !tagsMatch &&
      !gradeMatch &&
      !joyoMatch &&
      !structureMatch
    ) {
      continue
    }

    if (!groups.has(category)) {
      groups.set(category, {
        category,
        items: [],
      })
    }

    groups.get(category).items.push({
      ...item,
      levelTone: levelTone(item.level),
      readingPreview: formatReadings(item),
      titleParts: kanjiMatch
        ? matchParts(item.kanji, query)
        : [{ text: item.kanji, highlight: false }],
      summaryParts: summaryMatch
        ? matchParts(item.summary, query)
        : [{ text: item.summary, highlight: false }],
    })
  }

  return [...groups.values()]
}

export function paginateKanjiGroups(groups, limit = 60) {
  if (!Array.isArray(groups) || groups.length === 0) {
    return { groups: [], shownCount: 0, totalCount: 0, hasMore: false }
  }
  const maxItems = Math.max(0, Number.isFinite(limit) ? limit : 60)
  const pagedGroups = []
  let shownCount = 0
  let totalCount = 0

  for (const group of groups) {
    const items = Array.isArray(group.items) ? group.items : []
    totalCount += items.length
    const remaining = maxItems - shownCount
    if (remaining <= 0) continue
    const visible = items.slice(0, remaining)
    if (visible.length === 0) continue
    shownCount += visible.length
    pagedGroups.push({
      ...group,
      total: items.length,
      items: visible,
    })
  }

  return {
    groups: pagedGroups,
    shownCount,
    totalCount,
    hasMore: shownCount < totalCount,
  }
}
