import { describe, expect, it } from 'vitest'
import { createRegistry } from '../engine/registry.js'
import { createStore } from '../ui/store.js'
import { bootstrap } from '../ui/bootstrap.js'
import { allSpecs } from './index.js'

function createTestStore(deps = {}) {
  const reg = createRegistry()
  reg.registerAll(allSpecs(deps))
  return createStore(reg, deps)
}

describe('application commands', () => {
  it('boots kanji list and opens home by default', async () => {
    const store = createTestStore()
    const res = await bootstrap(store)
    expect(res.ok).toBe(true)
    expect(store.session.boot.done).toBe(true)
    expect(store.session.kanjiList.length).toBe(2384)
    expect(store.session.screen).toBe('home')
  })

  it('boots directly into a kanji page when initialKanjiId is valid', async () => {
    const store = createTestStore()
    const res = await bootstrap(store, { initialKanjiId: 'mizu' })
    expect(res.ok).toBe(true)
    expect(store.session.screen).toBe('kanji')
    expect(store.session.currentKanjiId).toBe('mizu')
  })

  it('falls back to home when initialKanjiId is unknown', async () => {
    const store = createTestStore()
    const res = await bootstrap(store, { initialKanjiId: 'unknown' })
    expect(res.ok).toBe(true)
    expect(store.session.screen).toBe('home')
    expect(store.session.currentKanjiId).toBeNull()
  })

  it('records boot failure cleanly without throwing', async () => {
    const store = createTestStore({
      loadKanjiFn: async () => {
        throw new Error('disk failure')
      },
    })
    const res = await store.send('app.boot')
    expect(res.ok).toBe(false)
    expect(res.error.code).toBe('boot-failed')
    expect(store.session.boot.done).toBe(false)
    expect(store.session.boot.error?.message).toBe('disk failure')
  })

  it('navigates between screens and rejects unknown screens', async () => {
    const store = createTestStore()
    await store.send('app.boot')

    expect(store.send('nav.go', { screen: 'learn' }).ok).toBe(true)
    expect(store.session.screen).toBe('learn')

    expect(store.send('nav.go', { screen: 'practice' }).ok).toBe(true)
    expect(store.session.screen).toBe('practice')

    const bad = store.send('nav.go', { screen: 'nonexistent' })
    expect(bad.ok).toBe(false)
    expect(bad.error.code).toBe('invalid-params')
  })

  it('opens kanji page and steps prev/next within bounds', async () => {
    const store = createTestStore()
    await store.send('app.boot')

    const missing = await store.send('kanji.open', { id: 'nope' })
    expect(missing.ok).toBe(false)
    expect(missing.error.code).toBe('not-found')

    expect((await store.send('kanji.open', { id: 'nichi' })).ok).toBe(true)
    expect(store.session.screen).toBe('kanji')
    expect(store.session.kanjiBlocks.nichi.length).toBeGreaterThan(0)
    expect((await store.send('kanji.prev')).error.code).toBe('command-disabled')

    expect((await store.send('kanji.next')).ok).toBe(true)
    expect(store.session.currentKanjiId).toBe('getsu')
    expect(store.session.kanjiBlocks.getsu.length).toBeGreaterThan(0)

    expect((await store.send('kanji.prev')).ok).toBe(true)
    expect(store.session.currentKanjiId).toBe('nichi')

    expect((await store.send('kanji.open', { id: 'u4e00' })).ok).toBe(true)
    expect(store.session.kanjiBlocks.u4e00.length).toBeGreaterThan(0)

    expect((await store.send('kanji.open', { id: 'vs-miru' })).ok).toBe(true)
    expect(store.session.kanjiBlocks['vs-miru'].length).toBeGreaterThan(0)
    expect((await store.send('kanji.next')).error.code).toBe('command-disabled')
  })

  it('toggles theme and copies shareable kanji link', async () => {
    let savedTheme = null
    let copied = ''
    const store = createTestStore({
      themeStorage: {
        load: () => null,
        save: (val) => {
          savedTheme = val
        },
      },
      copyText: async (text) => {
        copied = text
      },
      getUrl: () => 'https://manesec-web.github.io/study-mane-no-kanji-workshop/',
    })
    await store.send('app.boot')

    const themeRes = store.send('theme.toggle')
    expect(themeRes.ok).toBe(true)
    expect(themeRes.result.value).toBe('dark')
    expect(savedTheme).toBe('dark')

    await store.send('kanji.open', { id: 'yama' })
    const linkRes = await store.send('link.copy', { kanjiId: 'yama' })
    expect(linkRes.ok).toBe(true)
    expect(copied).toBe('https://manesec-web.github.io/study-mane-no-kanji-workshop/?kanji=yama')
    expect(store.session.lastCopiedUrl).toBe(copied)
  })

  it('persists learn filter/pagination state and clears loading flag on cached kanji', async () => {
    const store = createTestStore()
    await store.send('app.boot')

    const r1 = store.send('learn.update', { category: 'N4', searchOpen: true, query: '会' })
    expect(r1.ok).toBe(true)
    expect(store.session.learn).toEqual({
      category: 'N4',
      searchOpen: true,
      query: '会',
      limit: 60,
      viewMode: 'list',
    })

    const r2 = store.send('learn.update', { limit: 120 })
    expect(r2.ok).toBe(true)
    expect(store.session.learn.limit).toBe(120)

    const rModeGrid = store.send('learn.update', { viewMode: 'grid' })
    expect(rModeGrid.ok).toBe(true)
    expect(store.session.learn.viewMode).toBe('grid')
    expect(store.session.learn.category).toBe('N4')
    expect(store.session.learn.limit).toBe(120)

    const rModeInvalid = store.send('learn.update', { viewMode: 'table' })
    expect(rModeInvalid.ok).toBe(false)
    expect(rModeInvalid.error.code).toBe('invalid-params')
    expect(store.session.learn.viewMode).toBe('grid')

    const rModeList = store.send('learn.update', { viewMode: 'list' })
    expect(rModeList.ok).toBe(true)
    expect(store.session.learn.viewMode).toBe('list')

    const r3 = store.send('learn.update', { category: 'N5' })
    expect(r3.ok).toBe(true)
    expect(store.session.learn.limit).toBe(60)

    const r4 = store.send('learn.update', { searchOpen: false })
    expect(r4.ok).toBe(true)
    expect(store.session.learn.query).toBe('')

    await store.send('kanji.open', { id: 'nichi' })
    store.session.kanjiDetailLoading = true
    await store.send('kanji.open', { id: 'nichi' })
    expect(store.session.kanjiDetailLoading).toBe(false)
    expect(store.session.kanjiDetailError).toBeNull()
  })

  it('runs N5-N1 practice quiz lifecycle, retryWrong, and validates bad inputs', async () => {
    const store = createTestStore()
    await store.send('app.boot')

    const metaRes = await store.send('practice.meta')
    expect(metaRes.ok).toBe(true)
    expect(store.session.practice.meta.N5).toBeGreaterThan(100)

    expect(store.send('practice.config', { level: 'N4', count: 10 }).ok).toBe(true)
    expect(store.session.practice.level).toBe('N4')
    expect(store.send('practice.config', { level: 'N9' }).ok).toBe(false)
    expect(store.send('practice.config', { count: 99 }).ok).toBe(false)

    const startRes = await store.send('practice.start', { level: 'N5', count: 10 })
    expect(startRes.ok).toBe(true)
    expect(store.session.practice.phase).toBe('quiz')
    expect(store.session.practice.questions).toHaveLength(10)

    // Cannot advance before answering
    expect(store.send('practice.next').error.code).toBe('command-disabled')

    // Answer all 10 questions (first 2 wrong, remaining 8 right)
    for (let i = 0; i < 10; i++) {
      const q = store.session.practice.questions[i]
      const choiceIndex = i < 2 ? (q.correctIndex + 1) % 4 : q.correctIndex
      const ans = store.send('practice.answer', { choiceIndex })
      expect(ans.ok).toBe(true)
      expect(ans.result.correct).toBe(i >= 2)
      expect(store.send('practice.answer', { choiceIndex }).error.code).toBe('command-disabled')
      const next = store.send('practice.next')
      expect(next.ok).toBe(true)
    }

    expect(store.session.practice.phase).toBe('result')

    const retry = await store.send('practice.retryWrong')
    expect(retry.ok).toBe(true)
    expect(store.session.practice.phase).toBe('quiz')
    expect(store.session.practice.questions).toHaveLength(2)

    const reset = store.send('practice.reset')
    expect(reset.ok).toBe(true)
    expect(store.session.practice.phase).toBe('setup')
    expect(store.session.practice.questions).toEqual([])
  })

  it('tracks in-page kanji navigation history and returns to previous kanji or origin screen', async () => {
    const store = createTestStore()
    await store.send('app.boot')

    // 1. learn -> nichi -> yama -> kawa, then back through yama -> nichi -> learn
    store.send('nav.go', { screen: 'learn' })
    await store.send('kanji.open', { id: 'nichi' })
    expect(store.session.kanjiHistory).toEqual([])

    await store.send('kanji.open', { id: 'yama' })
    expect(store.session.kanjiHistory).toEqual(['nichi'])

    // Re-opening the same kanji does not push a duplicate
    await store.send('kanji.open', { id: 'yama' })
    expect(store.session.kanjiHistory).toEqual(['nichi'])

    // Sequential next/prev stepping does not push onto kanjiHistory
    await store.send('kanji.next')
    await store.send('kanji.prev')
    expect(store.session.currentKanjiId).toBe('yama')
    expect(store.session.kanjiHistory).toEqual(['nichi'])

    await store.send('kanji.open', { id: 'kawa' })
    expect(store.session.kanjiHistory).toEqual(['nichi', 'yama'])

    const b1 = await store.send('kanji.back')
    expect(b1.ok).toBe(true)
    expect(b1.result).toEqual({ id: 'yama', screen: 'kanji', remaining: 1 })
    expect(store.session.currentKanjiId).toBe('yama')

    const b2 = await store.send('kanji.back')
    expect(b2.ok).toBe(true)
    expect(b2.result).toEqual({ id: 'nichi', screen: 'kanji', remaining: 0 })
    expect(store.session.currentKanjiId).toBe('nichi')

    const b3 = await store.send('kanji.back')
    expect(b3.ok).toBe(true)
    expect(b3.result).toEqual({ id: null, screen: 'learn', remaining: 0 })
    expect(store.session.screen).toBe('learn')

    // 2. Enter from practice -> nichi -> mizu, back returns to nichi then practice
    store.send('nav.go', { screen: 'practice' })
    await store.send('kanji.open', { id: 'nichi' })
    await store.send('kanji.open', { id: 'mizu' })
    expect(store.session.kanjiHistory).toEqual(['nichi'])
    expect(store.session.kanjiReturnScreen).toBe('practice')

    await store.send('kanji.back')
    expect(store.session.currentKanjiId).toBe('nichi')
    expect(store.session.screen).toBe('kanji')

    await store.send('kanji.back')
    expect(store.session.screen).toBe('practice')

    // 3. nav.go away from kanji clears kanjiHistory
    await store.send('kanji.open', { id: 'nichi' })
    await store.send('kanji.open', { id: 'yama' })
    expect(store.session.kanjiHistory).toEqual(['nichi'])
    store.send('nav.go', { screen: 'learn' })
    expect(store.session.kanjiHistory).toEqual([])
  })
})
