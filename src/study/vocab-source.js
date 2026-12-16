// Lazy-loaded JLPT N5-N1 vocabulary quiz pools.
import vocabMeta from '../data/vocab/meta.json'

const VOCAB_LOADERS = {
  N5: () => import('../data/vocab/n5.json'),
  N4: () => import('../data/vocab/n4.json'),
  N3: () => import('../data/vocab/n3.json'),
  N2: () => import('../data/vocab/n2.json'),
  N1: () => import('../data/vocab/n1.json'),
}

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']
const vocabCache = new Map()

export async function loadVocabMeta() {
  return {
    ...vocabMeta,
    ALL: LEVELS.reduce((sum, lvl) => sum + (vocabMeta[lvl] ?? 0), 0),
  }
}

export async function loadVocabByLevel(level) {
  const key = String(level ?? '').trim().toUpperCase()
  if (key === 'ALL') {
    const lists = await Promise.all(LEVELS.map((lvl) => loadVocabByLevel(lvl)))
    return lists.flat()
  }
  const loader = VOCAB_LOADERS[key]
  if (!loader) {
    throw new Error(`Unknown vocab level: ${String(level)}`)
  }
  if (!vocabCache.has(key)) {
    const mod = await loader()
    const raw = mod?.default ?? mod ?? []
    vocabCache.set(
      key,
      raw.map((item) => ({ ...item, level: key })),
    )
  }
  return vocabCache.get(key)
}
