// Pure helpers for multi-region kanji stroke comparison and SVG playback state.

const VARIANT_META = [
  { key: 'jp', regionLabel: '日語' },
  { key: 'tw', regionLabel: '繁體中文' },
  { key: 'cn', regionLabel: '簡體中文' },
]

export function clampStep(step, maxStrokes) {
  const max = Math.max(0, Number.isFinite(maxStrokes) ? Math.floor(maxStrokes) : 0)
  if (!Number.isFinite(step)) return 0
  return Math.max(0, Math.min(max, Math.floor(step)))
}

export function medianToPath(median) {
  if (!Array.isArray(median) || median.length === 0) return ''
  return median
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`)
    .join(' ')
}

export function strokeStartCoords(median, yUp = true) {
  if (!Array.isArray(median) || median.length === 0) return null
  const [rawX, rawY] = median[0]
  const y = yUp ? 900 - rawY : rawY
  return {
    x: Math.max(72, Math.min(952, Math.round(rawX))),
    y: Math.max(72, Math.min(952, Math.round(y))),
  }
}

export function normalizeStrokeComparison(record, fallbackKanji = '') {
  if (!record || typeof record !== 'object') return null

  const variants = VARIANT_META.map(({ key, regionLabel }) => {
    const raw = record[key] ?? {}
    const strokes = Array.isArray(raw.s) ? raw.s : []
    const medians = Array.isArray(raw.m) ? raw.m : []
    const hasVector = strokes.length > 0 && strokes.length === medians.length
    return {
      key,
      regionLabel,
      char: String(raw.c || fallbackKanji || ''),
      strokes,
      medians,
      strokeCount: strokes.length,
      hasVector,
    }
  })

  const maxStrokes = variants.reduce((acc, v) => Math.max(acc, v.strokeCount), 0)
  const v = record.v ?? {}
  const verdict = {
    status: v.status || 'same',
    tone: v.tone || 'green',
    label: v.label || '三者一致',
    note: v.note || '',
    diffStrokes: Array.isArray(v.diffStrokes) ? v.diffStrokes : [],
  }

  return {
    variants,
    verdict,
    maxStrokes,
    yUp: true,
  }
}
