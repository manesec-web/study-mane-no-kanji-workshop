import { describe, expect, it } from 'vitest'
import {
  extractListReadingTypes,
  groupBlocksIntoSections,
  hasRubyTokens,
  headingIconKey,
  listVariantForBlock,
  parseFrontmatter,
  parseInline,
  parseKanjiMarkdown,
  parseMarkdown,
  readingTypeTone,
  splitBlocksBeforeHeading,
} from './markdown.js'
import { loadKanji, loadKanjiBody } from './kanji-source.js'

describe('markdown parser', () => {
  it('parses frontmatter metadata including strokes and readings', () => {
    const raw = `---
id: nichi
kanji: 日
onyomi: ニチ・ジツ
kunyomi: ひ・か
radical: 日
strokes: 4
category: 自然與時間
level: N5
order: 1
summary: 太陽與白晝的象形字
---

## 字源與核心印象

這是測試。`
    const { meta, body } = parseFrontmatter(raw)
    expect(meta).toEqual({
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
    })
    expect(body).toContain('## 字源與核心印象')

    const parsed = parseKanjiMarkdown(raw)
    expect(parsed.level).toBe('N5')
    expect(parsed.kind).toBe('kanji')
    expect(parsed.strokes).toBe(4)
    expect(parsed.onyomi).toBe('ニチ・ジツ')
    expect(parsed.kunyomi).toBe('ひ・か')
    expect(parsed.radical).toBe('日')
  })

  it('parses inline highlights, bold, code, and emphasis safely', () => {
    const tokens = parseInline('==日本==の==水== **強調** `code` *斜體*')
    expect(tokens).toEqual([
      { type: 'mark', text: '日本' },
      { type: 'text', text: 'の' },
      { type: 'mark', text: '水' },
      { type: 'text', text: ' ' },
      { type: 'strong', text: '強調' },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'code' },
      { type: 'text', text: ' ' },
      { type: 'em', text: '斜體' },
    ])
  })

  it('keeps unclosed inline markers as literal text', () => {
    expect(parseInline('a * b == c')).toEqual([{ type: 'text', text: 'a * b == c' }])
  })

  it('parses headings, lists with continuation lines, tables, and blockquotes', () => {
    const md = `## 字源與核心印象

一般段落內容。

### 1. 用法一

- 晴れた日には==富士山==が見えます。
  晴天時看得到富士山。

| 讀音類型 | 讀音 |
|---|---|
| 音讀 | サン |

> 小提醒：這是提示。`
    const blocks = parseMarkdown(md)
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'heading',
      'list',
      'table',
      'blockquote',
    ])
    expect(blocks[3].items[0]).toHaveLength(2)
    expect(blocks[4].headers).toHaveLength(2)
    expect(blocks[4].rows).toHaveLength(1)
    expect(blocks[5].lines).toHaveLength(1)
  })

  it('loads all 2,384 kanji entries in order and validates every lazy chunk body', async () => {
    const list = await loadKanji()
    expect(list).toHaveLength(2384)
    expect(list.map((k) => k.order)).toEqual(
      Array.from({ length: 2384 }, (_, idx) => idx + 1),
    )

    const ids = list.map((k) => k.id)
    expect(new Set(ids).size).toBe(2384)

    for (const coreId of [
      'nichi',
      'getsu',
      'yama',
      'kawa',
      'mizu',
      'hito',
      'kuchi',
      'te',
      'gaku',
      'miru',
      'iku',
      'vs-miru',
      'u4e00',
      'u9b31',
    ]) {
      expect(ids).toContain(coreId)
    }

    const categoryCounts = new Map()
    for (const entry of list) {
      expect(entry.id.length).toBeGreaterThan(0)
      expect(entry.kanji.length).toBeGreaterThan(0)
      expect(entry.category.length).toBeGreaterThan(0)
      expect(entry.level.length).toBeGreaterThan(0)
      expect(entry.summary.length).toBeGreaterThan(0)
      expect(entry.chunk.length).toBeGreaterThan(0)
      categoryCounts.set(entry.category, (categoryCounts.get(entry.category) ?? 0) + 1)

      const rawBody = await loadKanjiBody(entry)
      expect(rawBody.length).toBeGreaterThan(0)
      expect(rawBody).not.toMatch(/\*\*==|==\*\*/)
      const blocks = parseMarkdown(rawBody)
      expect(blocks.length).toBeGreaterThanOrEqual(4)

      if (entry.kind !== 'compare') {
        expect(entry.radicalPos.length).toBeGreaterThan(0)
        expect(entry.structure.length).toBeGreaterThan(0)
        expect(entry.grade.length).toBeGreaterThan(0)
        expect(entry.joyo.length).toBeGreaterThan(0)
        expect(entry.tags.length).toBeGreaterThan(0)
        expect(entry.similar.length).toBeGreaterThan(0)

        const h2s = blocks
          .filter((b) => b.type === 'heading' && b.level === 2)
          .map((b) => b.tokens.map((t) => t.text ?? '').join('').trim())
        expect(h2s).toEqual([
          '讀音相關',
          '意義與字源',
          '詞彙與用法',
          '記憶與對比',
          '進階與實用補充',
        ])

        const h3Count = blocks.filter((b) => b.type === 'heading' && b.level === 3).length
        expect(h3Count).toBe(19)
        expect(blocks.some((b) => b.type === 'blockquote')).toBe(true)
      }
    }

    expect(categoryCounts.get('易混淆漢字比較')).toBe(1)
    expect(Object.fromEntries(categoryCounts)).toEqual({
      N5: 86,
      N4: 167,
      N3: 387,
      N2: 398,
      N1: 1345,
      易混淆漢字比較: 1,
    })
  })

  it('falls back to fallbackId and default kind when omitted in frontmatter', () => {
    const parsed = parseKanjiMarkdown('## 標題\n\n內容', 'demo')
    expect(parsed.id).toBe('demo')
    expect(parsed.kanji).toBe('demo')
    expect(parsed.kind).toBe('kanji')
    expect(parsed.strokes).toBeNull()
    expect(parsed.level).toBe('')
  })

  it('parses ruby annotations and typed reading marks while keeping table pipes inside braces', () => {
    const tokens = parseInline(
      '==on:{外国|がいこく}==と==kun:{食|た}べ==と==special:{今日|きょう}==の{天気|てんき}',
    )
    expect(tokens).toEqual([
      {
        type: 'mark',
        text: '外国',
        readingType: 'on',
        children: [{ type: 'ruby', text: '外国', reading: 'がいこく' }],
      },
      { type: 'text', text: 'と' },
      {
        type: 'mark',
        text: '食べ',
        readingType: 'kun',
        children: [
          { type: 'ruby', text: '食', reading: 'た' },
          { type: 'text', text: 'べ' },
        ],
      },
      { type: 'text', text: 'と' },
      {
        type: 'mark',
        text: '今日',
        readingType: 'special',
        children: [{ type: 'ruby', text: '今日', reading: 'きょう' }],
      },
      { type: 'text', text: 'の' },
      { type: 'ruby', text: '天気', reading: 'てんき' },
    ])

    expect(hasRubyTokens(tokens)).toBe(true)
    expect(hasRubyTokens([{ type: 'text', text: 'ひらがな' }])).toBe(false)
    expect(readingTypeTone('音讀')).toBe('on')
    expect(readingTypeTone('訓讀')).toBe('kun')
    expect(readingTypeTone('連濁')).toBe('kun')
    expect(readingTypeTone('熟字訓')).toBe('special')
    expect(readingTypeTone('名乘')).toBe('special')
    expect(readingTypeTone('其他')).toBeNull()

    const listBlock = {
      type: 'list',
      items: [
        [parseInline('==kun:{川|かわ}==が流れる')],
        [parseInline('==on:{河川|かせん}==の工事')],
      ],
    }
    expect(extractListReadingTypes(listBlock)).toEqual(['on', 'kun'])

    const tableMd = `| 詞彙 | 讀音 |
|---|---|
| {日本|にほん} | にほん |`
    const parsedTable = parseMarkdown(tableMd)
    expect(parsedTable[0].rows[0]).toHaveLength(2)
    expect(parsedTable[0].rows[0][0]).toEqual([
      { type: 'ruby', text: '日本', reading: 'にほん' },
    ])
  })

  it('parses extended frontmatter metadata and splits blocks before a level-2 heading', () => {
    const raw = `---
id: nichi
kanji: 日
onyomi: ニチ・ジツ
kunyomi: ひ・か
nanori: あ・ひ
radical: 日
radicalPos: 獨體
structure: 獨體
strokes: 4
grade: 小學1年級
joyo: 常用漢字（教育漢字）
freq: 1
category: N5
level: N5
order: 1
tags: 自然・時間
similar: 目・田
summary: 太陽
---

## 讀音相關

內容一

## 記憶與對比

內容二

## 進階與實用補充

內容三`
    const parsed = parseKanjiMarkdown(raw)
    expect(parsed.freq).toBe(1)
    expect(parsed.nanori).toBe('あ・ひ')
    expect(parsed.radicalPos).toBe('獨體')
    expect(parsed.structure).toBe('獨體')
    expect(parsed.grade).toBe('小學1年級')
    expect(parsed.joyo).toBe('常用漢字（教育漢字）')
    expect(parsed.tags).toBe('自然・時間')
    expect(parsed.similar).toBe('目・田')

    const split = splitBlocksBeforeHeading(parsed.blocks, '進階與實用補充')
    expect(split.before).toHaveLength(4)
    expect(split.after).toHaveLength(2)

    const notFound = splitBlocksBeforeHeading(parsed.blocks, '不存在的標題')
    expect(notFound.before).toHaveLength(6)
    expect(notFound.after).toEqual([])
  })

  it('maps standard and compare H2 headings to semantic icon keys', () => {
    expect(headingIconKey('讀音相關')).toBe('reading')
    expect(headingIconKey('意義與字源')).toBe('origin')
    expect(headingIconKey('詞彙與用法')).toBe('vocab')
    expect(headingIconKey('記憶與對比')).toBe('memory')
    expect(headingIconKey('進階與實用補充')).toBe('extra')
    expect(headingIconKey('一句話抓重點')).toBe('summary')
    expect(headingIconKey('快速對照表')).toBe('table')
    expect(headingIconKey('典型情境拆解')).toBe('scenes')
    expect(headingIconKey('未知章節')).toBe('default')
  })

  it('groups markdown blocks into H2 sections and H3 subsections', () => {
    expect(groupBlocksIntoSections([])).toEqual([])
    expect(groupBlocksIntoSections(null)).toEqual([])

    const md = `前置說明段落。

## 一句話抓重點

純 H2 內容沒有 H3。

## 讀音相關

前言段落。

### 特殊讀法

特殊讀法說明。

### 發音變化

發音變化說明。

> 小提醒。`

    const sections = groupBlocksIntoSections(parseMarkdown(md))
    expect(sections).toHaveLength(3)

    expect(sections[0].heading).toBeNull()
    expect(sections[0].title).toBe('')
    expect(sections[0].iconKey).toBe('default')
    expect(sections[0].subsections).toHaveLength(1)
    expect(sections[0].subsections[0].heading).toBeNull()
    expect(sections[0].subsections[0].blocks).toHaveLength(1)

    expect(sections[1].title).toBe('一句話抓重點')
    expect(sections[1].iconKey).toBe('summary')
    expect(sections[1].subsections).toHaveLength(1)
    expect(sections[1].subsections[0].heading).toBeNull()
    expect(sections[1].subsections[0].blocks).toHaveLength(1)

    expect(sections[2].title).toBe('讀音相關')
    expect(sections[2].iconKey).toBe('reading')
    expect(sections[2].subsections).toHaveLength(3)
    expect(sections[2].subsections[0].heading).toBeNull()
    expect(sections[2].subsections[0].title).toBe('')
    expect(sections[2].subsections[0].blocks).toHaveLength(1)
    expect(sections[2].subsections[1].heading.level).toBe(3)
    expect(sections[2].subsections[1].title).toBe('特殊讀法')
    expect(sections[2].subsections[1].blocks).toHaveLength(1)
    expect(sections[2].subsections[2].heading.level).toBe(3)
    expect(sections[2].subsections[2].title).toBe('發音變化')
    expect(sections[2].subsections[2].blocks).toHaveLength(2)
  })

  it('selects list variant for 核心意義, 常見例句, and other subsections', () => {
    const plainList = { type: 'list', ordered: false, items: [[parseInline('一般項目')]] }
    const orderedList = { type: 'list', ordered: true, items: [[parseInline('步驟項目')]] }
    const readingList = {
      type: 'list',
      ordered: false,
      items: [[parseInline('==kun:{見|み}==てみましょう')]],
    }

    expect(listVariantForBlock('核心意義', plainList)).toBe('ordered')
    expect(listVariantForBlock('常見例句', plainList)).toBe('plain')
    expect(listVariantForBlock('1. 日常萬用「見る」', readingList)).toBe('plain')
    expect(listVariantForBlock('相似字對比', plainList)).toBe('unordered')
    expect(listVariantForBlock('相似字對比', orderedList)).toBe('ordered')
  })
})
