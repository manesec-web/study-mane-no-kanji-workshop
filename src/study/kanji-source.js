// Compiled kanji index + lazy-loaded level body chunks & stroke comparison chunks.
import { sortKanji } from './kanji.js'
import { KANJI_CHUNK_LOADERS } from './kanji-chunks.js'
import { STROKE_CHUNK_LOADERS } from './stroke-chunks.js'
import strokeChunkMap from '../data/stroke-chunk-map.json'

let cachedIndex = null
const chunkCache = new Map()
const strokeChunkCache = new Map()

function hydrateIndex(rawList) {
  return sortKanji(
    rawList.map((item, idx) => ({
      ...item,
      category: item.category || item.level || '基礎漢字',
      kind: item.kind || 'kanji',
      order: item.order ?? idx + 1,
    })),
  )
}

export async function loadKanji() {
  if (!cachedIndex) {
    const mod = await import('../data/kanji-index.json')
    const rawList = mod?.default ?? mod ?? []
    cachedIndex = hydrateIndex(rawList)
  }
  return cachedIndex
}

export async function loadKanjiBody(entry) {
  if (!entry || !entry.id) return ''
  if (typeof entry.rawBody === 'string') return entry.rawBody

  const chunkName = entry.chunk
  const loader = KANJI_CHUNK_LOADERS[chunkName]
  if (!loader) {
    throw new Error(`Unknown kanji chunk: ${String(chunkName)}`)
  }

  if (!chunkCache.has(chunkName)) {
    const mod = await loader()
    chunkCache.set(chunkName, mod?.default ?? mod ?? {})
  }

  const chunkMap = chunkCache.get(chunkName)
  return chunkMap[entry.id] ?? ''
}

export async function loadKanjiStroke(entry) {
  if (!entry || !entry.id || entry.kind === 'compare') return null
  const chunkName = strokeChunkMap[entry.id]
  if (!chunkName) return null

  const loader = STROKE_CHUNK_LOADERS[chunkName]
  if (!loader) return null

  if (!strokeChunkCache.has(chunkName)) {
    const mod = await loader()
    strokeChunkCache.set(chunkName, mod?.default ?? mod ?? { glyphs: {}, items: {} })
  }

  const chunk = strokeChunkCache.get(chunkName)
  const item = chunk?.items?.[entry.id]
  if (!item) return null

  const resolveVariant = (variant) => {
    if (!variant) return { c: entry.kanji }
    const glyph = variant.g ? chunk.glyphs?.[variant.g] : null
    return glyph ? { c: variant.c, s: glyph.s, m: glyph.m } : { c: variant.c }
  }

  return {
    jp: resolveVariant(item.jp),
    tw: resolveVariant(item.tw),
    cn: resolveVariant(item.cn),
    v: item.v,
  }
}
