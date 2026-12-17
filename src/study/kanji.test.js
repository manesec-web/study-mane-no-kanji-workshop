import { describe, expect, it } from 'vitest'
import {
  LEARN_VIEW_MODES,
  buildBasicInfoItems,
  buildKanjiRelations,
  buildKanjiTags,
  extractCategories,
  filterKanjiGroups,
  findKanji,
  formatKanjiCellTitle,
  formatReadings,
  levelTone,
  neighborKanji,
  normalizeReading,
  paginateKanjiGroups,
  sortKanji,
} from './kanji.js'

const SAMPLE = [
  {
    id: 'yama',
    kanji: '山',
    onyomi: 'サン',
    kunyomi: 'やま',
    radical: '山',
    strokes: 3,
    category: '自然與時間',
    level: 'N5',
    order: 3,
    summary: '三座山峰並立的象形字',
  },
  {
    id: 'nichi',
    kanji: '日',
    onyomi: 'ニチ・ジツ',
    kunyomi: 'ひ・か',
    radical: '日',
    strokes: 4,
    category: '自然與時間',
    level: 'N5',
    order: 1,
    summary: '太陽與白晝的象形字',
  },
  {
    id: 'gaku',
    kanji: '学',
    onyomi: 'ガク',
    kunyomi: 'まな（ぶ）',
    radical: '子',
    strokes: 8,
    category: '人與生活',
    level: 'N5',
    order: 9,
    summary: '學生與學習的核心漢字',
  },
  {
    id: 'vs-miru',
    kanji: '見る vs 観る vs 診る',
    onyomi: 'ケン・カン・シン',
    kunyomi: 'みる',
    category: '易混淆漢字比較',
    level: '比較',
    kind: 'compare',
    order: 12,
    summary: '區分觀看、觀賞與診療',
  },
]

describe('kanji helpers', () => {
  it('sorts kanji by order then id', () => {
    expect(sortKanji(SAMPLE).map((k) => k.id)).toEqual(['nichi', 'yama', 'gaku', 'vs-miru'])
  })

  it('extracts unique categories in order, formats readings, and maps level tones', () => {
    const sorted = sortKanji(SAMPLE)
    expect(extractCategories(sorted)).toEqual([
      '自然與時間',
      '人與生活',
      '易混淆漢字比較',
    ])
    expect(formatReadings(sorted[0])).toBe('ニチ・ジツ / ひ・か')
    expect(formatReadings({ onyomi: 'サン' })).toBe('サン')
    expect(formatReadings({ kunyomi: 'やま' })).toBe('やま')
    expect(formatReadings(null)).toBe('')

    expect(levelTone('N5')).toBe('green')
    expect(levelTone('N4')).toBe('blue')
    expect(levelTone('N3')).toBe('purple')
    expect(levelTone('N2')).toBe('red')
    expect(levelTone('N1')).toBe('red')
    expect(levelTone('比較')).toBe('amber')
    expect(levelTone('')).toBe('default')
  })

  it('finds kanji and computes prev/next neighbors', () => {
    const sorted = sortKanji(SAMPLE)
    expect(findKanji(sorted, 'yama')?.kanji).toBe('山')
    expect(findKanji(sorted, 'missing')).toBeNull()

    expect(neighborKanji(sorted, 'nichi')).toEqual({
      index: 0,
      total: 4,
      prev: null,
      next: sorted[1],
    })
    expect(neighborKanji(sorted, 'yama')).toEqual({
      index: 1,
      total: 4,
      prev: sorted[0],
      next: sorted[2],
    })
    expect(neighborKanji(sorted, 'vs-miru')).toEqual({
      index: 3,
      total: 4,
      prev: sorted[2],
      next: null,
    })
  })

  it('groups by category and filters by category, readings, radical, or summary', () => {
    const sorted = sortKanji(SAMPLE)
    const all = filterKanjiGroups(sorted, '')
    expect(all).toHaveLength(3)

    const onlyLife = filterKanjiGroups(sorted, '', '人與生活')
    expect(onlyLife).toHaveLength(1)
    expect(onlyLife[0].items.map((i) => i.id)).toEqual(['gaku'])

    const byOnyomi = filterKanjiGroups(sorted, 'ガク')
    expect(byOnyomi).toHaveLength(1)
    expect(byOnyomi[0].items[0].id).toBe('gaku')

    const byRadical = filterKanjiGroups(sorted, '子')
    expect(byRadical).toHaveLength(1)
    expect(byRadical[0].items[0].id).toBe('gaku')

    const byCompare = filterKanjiGroups(sorted, '比較')
    expect(byCompare).toHaveLength(1)
    expect(byCompare[0].items[0].id).toBe('vs-miru')
    expect(byCompare[0].items[0].levelTone).toBe('amber')

    const bySummary = filterKanjiGroups(sorted, '象形字')
    expect(bySummary).toHaveLength(1)
    expect(bySummary[0].items.map((i) => i.id)).toEqual(['nichi', 'yama'])
    expect(bySummary[0].items[0].summaryParts).toEqual([
      { text: '太陽與白晝的', highlight: false },
      { text: '象形字', highlight: true },
    ])
  })

  it('orders N5-N1 + 易混淆漢字比較 canonically and paginates groups', () => {
    const unordered = [
      { id: 'c', kanji: '比較', category: '易混淆漢字比較' },
      { id: 'n1', kanji: '鬱', category: 'N1' },
      { id: 'n3', kanji: '駅', category: 'N3' },
      { id: 'n5', kanji: '日', category: 'N5' },
      { id: 'n2', kanji: '億', category: 'N2' },
      { id: 'n4', kanji: '会', category: 'N4' },
      { id: 'other', kanji: '特', category: '補充' },
    ]
    expect(extractCategories(unordered)).toEqual([
      'N5',
      'N4',
      'N3',
      'N2',
      'N1',
      '補充',
      '易混淆漢字比較',
    ])

    const groups = [
      { category: 'N5', items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
      { category: 'N4', items: [{ id: 'd' }, { id: 'e' }] },
    ]
    const page1 = paginateKanjiGroups(groups, 4)
    expect(page1.shownCount).toBe(4)
    expect(page1.totalCount).toBe(5)
    expect(page1.hasMore).toBe(true)
    expect(page1.groups).toEqual([
      { category: 'N5', total: 3, items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
      { category: 'N4', total: 2, items: [{ id: 'd' }] },
    ])

    const page2 = paginateKanjiGroups(groups, 10)
    expect(page2.hasMore).toBe(false)
    expect(page2.shownCount).toBe(5)
  })

  it('normalizes readings so hiragana queries match katakana and okurigana parentheses', () => {
    expect(normalizeReading('ひと（つ）')).toBe('ひとつ')
    expect(normalizeReading('イチ・イツ')).toBe('いち・いつ')

    const items = [
      { id: 'u4e00', kanji: '一', onyomi: 'イチ・イツ', kunyomi: 'ひと・ひと（つ）', category: 'N5', level: 'N5', summary: '一' },
      { id: 'gaku', kanji: '学', onyomi: 'ガク', kunyomi: 'まな（ぶ）', category: 'N5', level: 'N5', summary: '學' },
    ]
    expect(filterKanjiGroups(items, 'ひとつ')[0].items.map((i) => i.id)).toEqual(['u4e00'])
    expect(filterKanjiGroups(items, 'いち')[0].items.map((i) => i.id)).toEqual(['u4e00'])
    expect(filterKanjiGroups(items, 'まなぶ')[0].items.map((i) => i.id)).toEqual(['gaku'])
  })

  it('builds deduplicated tags without duplicating matching level and category', () => {
    const n5 = {
      id: 'u56fd',
      kanji: '国',
      level: 'N5',
      category: 'N5',
      radical: '囗',
      strokes: 8,
    }
    expect(buildKanjiTags(n5)).toEqual([
      { text: 'N5', tone: 'green' },
      { text: '部首：囗', tone: 'default' },
      { text: '8 畫', tone: 'default' },
    ])

    const compare = {
      id: 'vs-miru',
      kanji: '見る vs 観る vs 診る',
      level: '比較',
      category: '易混淆漢字比較',
      radical: '',
      strokes: null,
    }
    expect(buildKanjiTags(compare)).toEqual([
      { text: '比較', tone: 'amber' },
      { text: '易混淆漢字比較', tone: 'default' },
    ])
    expect(buildKanjiTags(null)).toEqual([])
  })

  it('builds basic info items and handles missing freq/nanori and compare entries', () => {
    const full = {
      id: 'nichi',
      kanji: '日',
      strokes: 4,
      radical: '日',
      radicalPos: '獨體',
      structure: '獨體',
      level: 'N5',
      grade: '小學1年級',
      joyo: '常用漢字（教育漢字）',
      freq: 1,
      tags: '自然・時間',
      nanori: 'あ・ひ',
    }
    const items = buildBasicInfoItems(full)
    expect(items).toContainEqual({ label: '總畫數', value: '4 畫' })
    expect(items).toContainEqual({ label: '部首與位置', value: '日（獨體）' })
    expect(items).toContainEqual({ label: '報紙頻率', value: '第 1 名' })
    expect(items).toContainEqual({ label: '名乗り讀音', value: 'あ・ひ' })

    const noFreq = {
      id: 'u8fbc',
      kanji: '込',
      strokes: 5,
      radical: '辵',
      radicalPos: '左下繞（繞）',
      structure: '左下包圍結構',
      level: 'N3',
      grade: '中學',
      joyo: '常用漢字',
      tags: '動作・日常',
    }
    const noFreqItems = buildBasicInfoItems(noFreq)
    expect(noFreqItems).toContainEqual({ label: '報紙頻率', value: '前 2,501 名外' })
    expect(noFreqItems.some((i) => i.label === '名乗り讀音')).toBe(false)

    expect(buildBasicInfoItems({ kind: 'compare' })).toEqual([])
    expect(buildBasicInfoItems(null)).toEqual([])
  })

  it('builds clickable kanji relations for similar, same radical, and same onyomi (including kokuji)', () => {
    const list = [
      { id: 'nichi', kanji: '日', onyomi: 'ニチ・ジツ', kunyomi: 'ひ', radical: '日', level: 'N5', order: 1, similar: '目・田・ZZ' },
      { id: 'u76ee', kanji: '目', onyomi: 'モク', kunyomi: 'め', radical: '目', level: 'N5', order: 108, similar: '日' },
      { id: 'u7530', kanji: '田', onyomi: 'デン', kunyomi: 'た', radical: '田', level: 'N5', order: 10, similar: '日' },
      { id: 'u660e', kanji: '明', onyomi: 'メイ・ミョウ', kunyomi: 'あか（るい）', radical: '日', level: 'N4', order: 100 },
      { id: 'u5b9f', kanji: '実', onyomi: 'ジツ', kunyomi: 'み', radical: '宀', level: 'N3', order: 300 },
      { id: 'u8fbc', kanji: '込', onyomi: '', kunyomi: 'こ（む）', radical: '辵', level: 'N3', order: 400, similar: '迎' },
      { id: 'vs', kanji: '比較', kind: 'compare', radical: '日', onyomi: 'ジツ', level: '比較', order: 999 },
    ]

    const relNichi = buildKanjiRelations(list, list[0])
    expect(relNichi.similar.map((s) => ({ kanji: s.kanji, id: s.id }))).toEqual([
      { kanji: '目', id: 'u76ee' },
      { kanji: '田', id: 'u7530' },
      { kanji: 'ZZ', id: null },
    ])
    expect(relNichi.sameRadical.items.map((r) => r.id)).toEqual(['u660e'])
    expect(relNichi.sameRadical.total).toBe(1)
    expect(relNichi.sameOnyomi.items.map((r) => r.id)).toEqual(['u5b9f'])
    expect(relNichi.sameOnyomi.total).toBe(1)

    const relKokuji = buildKanjiRelations(list, list[5])
    expect(relKokuji.sameOnyomi).toEqual({ items: [], total: 0 })

    expect(buildKanjiRelations(list, list[6])).toEqual({
      similar: [],
      sameRadical: { items: [], total: 0 },
      sameOnyomi: { items: [], total: 0 },
    })
  })

  it('filters kanji by tags, grade, joyo, and structure metadata', () => {
    const list = [
      { id: 'a', kanji: '日', category: 'N5', level: 'N5', summary: '太陽', tags: '自然・時間', grade: '小學1年級', joyo: '常用漢字（教育漢字）', structure: '獨體' },
      { id: 'b', kanji: '海', category: 'N4', level: 'N4', summary: '大海', tags: '自然・地理', grade: '小學2年級', joyo: '常用漢字（教育漢字）', structure: '左右結構' },
    ]
    expect(filterKanjiGroups(list, '時間')[0].items.map((i) => i.id)).toEqual(['a'])
    expect(filterKanjiGroups(list, '左右結構')[0].items.map((i) => i.id)).toEqual(['b'])
    expect(filterKanjiGroups(list, '小學2年級')[0].items.map((i) => i.id)).toEqual(['b'])
  })

  it('defines learn view modes and formats grid cell titles', () => {
    expect(LEARN_VIEW_MODES).toEqual(['list', 'grid'])
    expect(
      formatKanjiCellTitle({
        kanji: '日',
        onyomi: 'ニチ・ジツ',
        kunyomi: 'ひ・か',
        summary: '太陽與白晝的象形字',
      }),
    ).toBe('日（ニチ・ジツ / ひ・か） — 太陽與白晝的象形字')
    expect(formatKanjiCellTitle({ kanji: '山', readingPreview: 'サン / やま' })).toBe(
      '山（サン / やま）',
    )
    expect(formatKanjiCellTitle({ kanji: '木' })).toBe('木')
    expect(formatKanjiCellTitle(null)).toBe('')
  })
})
