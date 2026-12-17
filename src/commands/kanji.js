import { CommandError } from '../engine/errors.js'
import { LEARN_VIEW_MODES, findKanji, neighborKanji } from '../study/kanji.js'
import { loadKanjiBody, loadKanjiStroke } from '../study/kanji-source.js'
import { parseMarkdown } from '../study/markdown.js'

const DEFAULT_LEARN_LIMIT = 60
const MAX_KANJI_HISTORY = 100

async function ensureKanjiStroke(session, entry, loadKanjiStrokeFn) {
  if (entry.id in session.kanjiStrokes) {
    return session.kanjiStrokes[entry.id]
  }
  if (entry.kind === 'compare') {
    session.kanjiStrokes[entry.id] = null
    return null
  }
  try {
    const stroke = await loadKanjiStrokeFn(entry)
    session.kanjiStrokes[entry.id] = stroke ?? null
    return session.kanjiStrokes[entry.id]
  } catch {
    return null
  }
}

async function ensureKanjiBlocks(session, entry, loadKanjiBodyFn, loadKanjiStrokeFn) {
  const strokePromise = ensureKanjiStroke(session, entry, loadKanjiStrokeFn)

  if (Array.isArray(session.kanjiBlocks[entry.id])) {
    session.kanjiDetailLoading = false
    session.kanjiDetailError = null
    await strokePromise
    return session.kanjiBlocks[entry.id]
  }
  if (Array.isArray(entry.blocks)) {
    session.kanjiBlocks[entry.id] = entry.blocks
    session.kanjiDetailLoading = false
    session.kanjiDetailError = null
    await strokePromise
    return entry.blocks
  }

  session.kanjiDetailLoading = true
  session.kanjiDetailError = null
  try {
    const [rawBody] = await Promise.all([loadKanjiBodyFn(entry), strokePromise])
    const blocks = parseMarkdown(rawBody)
    session.kanjiBlocks[entry.id] = blocks
    return blocks
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (session.currentKanjiId === entry.id) {
      session.kanjiDetailError = { message }
    }
    throw new CommandError('load-failed', message)
  } finally {
    if (session.currentKanjiId === entry.id) {
      session.kanjiDetailLoading = false
    }
  }
}

export function specs({
  loadKanjiBodyFn = loadKanjiBody,
  loadKanjiStrokeFn = loadKanjiStroke,
} = {}) {
  return [
    {
      id: 'learn.update',
      run(session, params = {}) {
        const learn = session.learn
        let filterChanged = false

        if ('category' in params) {
          const nextCategory = String(params.category ?? '')
          if (nextCategory !== learn.category) {
            learn.category = nextCategory
            filterChanged = true
          }
        }

        if ('searchOpen' in params) {
          const nextOpen = Boolean(params.searchOpen)
          learn.searchOpen = nextOpen
          if (!nextOpen && learn.query !== '') {
            learn.query = ''
            filterChanged = true
          }
        }

        if ('query' in params) {
          const nextQuery = String(params.query ?? '')
          if (nextQuery !== learn.query) {
            learn.query = nextQuery
            filterChanged = true
          }
        }

        if ('viewMode' in params) {
          const nextMode = params.viewMode
          if (typeof nextMode !== 'string' || !LEARN_VIEW_MODES.includes(nextMode)) {
            throw new CommandError('invalid-params', `Invalid learn viewMode: ${String(nextMode)}`)
          }
          learn.viewMode = nextMode
        }

        if (filterChanged) {
          learn.limit = DEFAULT_LEARN_LIMIT
        } else if ('limit' in params && Number.isFinite(params.limit)) {
          learn.limit = Math.max(DEFAULT_LEARN_LIMIT, Math.floor(params.limit))
        }

        return { ...learn }
      },
    },
    {
      id: 'kanji.open',
      params: ['id'],
      async run(session, { id }) {
        const entry = findKanji(session.kanjiList, id)
        if (!entry) {
          throw new CommandError('not-found', `Unknown kanji: ${id}`)
        }
        if (session.screen === 'kanji') {
          if (session.currentKanjiId && session.currentKanjiId !== entry.id) {
            session.kanjiHistory.push(session.currentKanjiId)
            if (session.kanjiHistory.length > MAX_KANJI_HISTORY) {
              session.kanjiHistory.shift()
            }
          }
        } else {
          session.kanjiHistory = []
          session.kanjiReturnScreen = session.screen === 'practice' ? 'practice' : 'learn'
        }
        session.currentKanjiId = entry.id
        session.screen = 'kanji'
        await ensureKanjiBlocks(session, entry, loadKanjiBodyFn, loadKanjiStrokeFn)
        return { id: entry.id, screen: session.screen }
      },
    },
    {
      id: 'kanji.back',
      async run(session) {
        while (session.kanjiHistory.length > 0) {
          const prevId = session.kanjiHistory.pop()
          const entry = findKanji(session.kanjiList, prevId)
          if (entry) {
            session.currentKanjiId = entry.id
            session.screen = 'kanji'
            await ensureKanjiBlocks(session, entry, loadKanjiBodyFn, loadKanjiStrokeFn)
            return {
              id: entry.id,
              screen: 'kanji',
              remaining: session.kanjiHistory.length,
            }
          }
        }
        const target = session.kanjiReturnScreen || 'learn'
        session.screen = target
        session.kanjiReturnScreen = 'learn'
        return { id: null, screen: target, remaining: 0 }
      },
    },
    {
      id: 'kanji.prev',
      enabled: (session) => Boolean(neighborKanji(session.kanjiList, session.currentKanjiId).prev),
      async run(session) {
        const { prev } = neighborKanji(session.kanjiList, session.currentKanjiId)
        if (!prev) {
          throw new CommandError('command-disabled', 'Already at first kanji')
        }
        session.currentKanjiId = prev.id
        await ensureKanjiBlocks(session, prev, loadKanjiBodyFn, loadKanjiStrokeFn)
        return { id: prev.id }
      },
    },
    {
      id: 'kanji.next',
      enabled: (session) => Boolean(neighborKanji(session.kanjiList, session.currentKanjiId).next),
      async run(session) {
        const { next } = neighborKanji(session.kanjiList, session.currentKanjiId)
        if (!next) {
          throw new CommandError('command-disabled', 'Already at last kanji')
        }
        session.currentKanjiId = next.id
        await ensureKanjiBlocks(session, next, loadKanjiBodyFn, loadKanjiStrokeFn)
        return { id: next.id }
      },
    },
  ]
}
