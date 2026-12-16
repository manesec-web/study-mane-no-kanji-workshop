import { describe, expect, it } from 'vitest'
import { buildKanjiUrl, readKanjiIdFromSearch } from './url.js'

describe('kanji URL helpers', () => {
  it('reads ?kanji= or ?k= from search string', () => {
    expect(readKanjiIdFromSearch('?kanji=nichi')).toBe('nichi')
    expect(readKanjiIdFromSearch('?k=yama')).toBe('yama')
    expect(readKanjiIdFromSearch('kanji=mizu&foo=1')).toBe('mizu')
    expect(readKanjiIdFromSearch('?kanji=   ')).toBeNull()
    expect(readKanjiIdFromSearch('')).toBeNull()
    expect(readKanjiIdFromSearch(null)).toBeNull()
  })

  it('builds and clears kanji URL cleanly', () => {
    expect(buildKanjiUrl('https://example.com/study/?foo=1', 'nichi')).toBe(
      'https://example.com/study/?foo=1&kanji=nichi',
    )
    expect(buildKanjiUrl('https://example.com/study/?k=nichi&foo=1', 'getsu')).toBe(
      'https://example.com/study/?foo=1&kanji=getsu',
    )
    expect(buildKanjiUrl('https://example.com/study/?kanji=nichi', null)).toBe(
      'https://example.com/study/',
    )
    expect(buildKanjiUrl('/study-mane-no-kanji-workshop/?kanji=nichi', 'yama')).toBe(
      '/study-mane-no-kanji-workshop/?kanji=yama',
    )
    expect(buildKanjiUrl('', 'nichi')).toBe('')
  })
})
