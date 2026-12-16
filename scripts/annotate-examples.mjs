import fs from 'node:fs'
import path from 'node:path'
import kuromoji from 'kuromoji'
import { parseFrontmatter, parseMarkdown } from '../src/study/markdown.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const CONTENT_DIR = path.join(ROOT, 'content', 'kanji')
const DICT_DIR = path.join(ROOT, 'node_modules', 'kuromoji', 'dict')

const KANJI_RE = /[\u4e00-\u9fff\u3400-\u4dbf々ヶヵ]/
const KANJI_GLOBAL_RE = /[\u4e00-\u9fff\u3400-\u4dbf々ヶヵ]/g
const KATA_RE = /[ァ-ヶ]/g
const HIRA_ONLY_RE = /^[ぁ-ゖー]+$/

const JUKUJIKUN_WORDS = new Set([
  '今日', '明日', '昨日', '今年', '去年', '一昨日', '一昨年', '昨夜', '今朝', '今夜',
  '大人', '一人', '二人', '友達', '部屋', '時計', '果物', '上手', '下手', '田舎',
  '紅葉', '梅雨', '眼鏡', '真面目', '土産', 'お土産', '八百屋', '相撲', '蕎麦',
  '草履', '尻尾', '雪崩', '博士', '経緯', '懺悔', '固唾', '仲人', '向日葵',
  '海老', '為替', '五月雨', '時雨', '浴衣', '足袋', '団扇', 'お父さん', 'お母さん',
  'お兄さん', 'お姉さん', '伯父', '伯母', '叔父', '叔母', '従兄弟', '二十歳',
  '二十日', '一日', '二日', '三日', '四日', '五日', '六日', '七日', '八日', '九日', '十日',
  '十四日', '二十四日', '何処', '如何', '如何に', '如何にも', '流石', '素敵',
  '兄さん', '姉さん', '父さん', '母さん', 'お猪口', '猪口', '鍛冶', '鍛冶屋',
  '刀鍛冶', '硫黄', '太秦', '惟神', '吹雪', '浴衣', '笑顔', '天気', '言葉',
  '七夕', '山車', '紅葉', '大和', '日の出', '小春日和', '風邪', '眼鏡', '意気地',
])

// Supplemental readings for rare kanji/compounds when IPADIC lacks a reading
const FALLBACK_TOKEN_READINGS = {
  '誰': 'だれ',
  '貼る': 'はる',
  '貼っ': 'はっ',
  '貼り': 'はり',
  '貼れ': 'はれ',
  '貼ろ': 'はろ',
  '貼ら': 'はら',
  '籠': 'かご',
  '籠もる': 'こもる',
  '鬱': 'うつ',
  '曖昧': 'あいまい',
  '捗る': 'はかどる',
  '匂う': 'におう',
  '匂い': 'におい',
  '叱る': 'しかる',
  '𠮟る': 'しかる',
  '𠮟': 'しか',
  '辿る': 'たどる',
  '辿り': 'たどり',
  '繋ぐ': 'つなぐ',
  '繋がる': 'つながる',
  '綺麗な': 'きれいな',
  '綺麗': 'きれい',
  '挨拶': 'あいさつ',
  '蕎麦': 'そば',
  '醤油': 'しょうゆ',
  '味噌': 'みそ',
  '珈琲': 'コーヒー',
  '薔薇': 'ばら',
  '檸檬': 'れもん',
  '葡萄': 'ぶどう',
  '苺': 'いちご',
  '蜜柑': 'みかん',
  '林檎': 'りんご',
  '綺麗だ': 'きれいだ',
  '頃': 'ころ',
  '筈': 'はず',
  '訳': 'わけ',
  '為': 'ため',
  '事': 'こと',
  '物': 'もの',
  '所': 'ところ',
  '時': 'とき',
  '方': 'かた',
  '中': 'なか',
  '上': 'うえ',
  '下': 'した',
  '前': 'まえ',
  '後': 'あと',
  '間': 'あいだ',
  '頑': 'かたく',
  '禱': 'とう',
  '淹': 'い',
  '遷': 'せん',
  '含': 'がん',
  '寇': 'こう',
  '救': 'きゅう',
  '癒': 'い',
  '堯': 'ぎょう',
  '炳': 'へい',
  '悍': 'かん',
  '咤': 'た',
  '俐': 'り',
  '嶒': 'そう',
  '琅': 'ろう',
  '漾': 'よう',
  '保湿': 'ほしつ',
}

function kataToHira(str) {
  return String(str ?? '').replace(KATA_RE, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  )
}

function walkMarkdownFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walkMarkdownFiles(full))
    else if (entry.name.endsWith('.md')) files.push(full)
  }
  return files.sort()
}

function stripExistingAnnotations(line) {
  let out = String(line ?? '')
  // Strip ==on:...==, ==kun:...==, ==special:...== back to ==...==
  out = out.replace(/==(on|kun|special):/g, '==')
  // Strip {base|reading} back to base
  out = out.replace(/\{([^|{}]+)\|[^|{}]+\}/g, '$1')
  return out
}

function readingCategoryFromLabel(label) {
  const clean = String(label ?? '').trim()
  if (clean === '音讀') return 'on'
  if (clean === '訓讀' || clean === '連濁' || clean === '訓讀（量詞）') return 'kun'
  if (clean === '熟字訓' || clean === '特殊讀音' || clean === '名乘') return 'special'
  return null
}

function buildFileTableInfo(rawContent) {
  const { meta, body } = parseFrontmatter(rawContent)
  const blocks = parseMarkdown(body)
  const wordMap = new Map() // word -> { reading, type }
  const stemEntries = [] // { stem, suffix, reading, type }

  for (const block of blocks) {
    if (block.type !== 'table') continue
    for (const row of block.rows) {
      if (row.length < 3) continue
      const typeLabel = row[0].map((t) => t.text).join('').trim()
      const rType = readingCategoryFromLabel(typeLabel)
      if (!rType) continue
      const wordsCell = row[2].map((t) => t.text).join('').trim()
      for (const piece of wordsCell.split('、')) {
        const m = /^(.+?)[（(]([^）)]+)[）)]$/.exec(piece.trim())
        if (!m) continue
        const word = m[1].trim()
        const rawReading = m[2].trim().split(/[・／\/]/)[0].trim()
        const reading = kataToHira(rawReading)
        if (!HIRA_ONLY_RE.test(reading)) continue
        if (!wordMap.has(word)) {
          wordMap.set(word, { reading, type: rType })
        }
        // Build verb/i-adjective stem matchers for conjugated examples
        if (/[うくぐすつぬぶむるい]$/.test(word) && word.length >= 2) {
          const lastKanjiIdx = (() => {
            let idx = -1
            for (let i = 0; i < word.length; i++) {
              if (KANJI_RE.test(word[i])) idx = i
            }
            return idx
          })()
          if (lastKanjiIdx >= 0) {
            const stem = word.slice(0, lastKanjiIdx + 1)
            const okuriLen = word.length - (lastKanjiIdx + 1)
            if (okuriLen >= 1 && reading.length > okuriLen) {
              stemEntries.push({
                word,
                stem,
                stemReading: reading.slice(0, reading.length - okuriLen),
                type: rType,
              })
            }
          }
        }
      }
    }
  }

  return { meta, wordMap, stemEntries }
}

function expandReadingVariants(readings) {
  const set = new Set()
  const addWithRendakuAndSokuon = (r) => {
    if (!r) return
    set.add(r)
    // Rendaku on first char
    const dakuten = {
      か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご',
      さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ',
      た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど',
      は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ',
    }
    const handakuten = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' }
    if (dakuten[r[0]]) set.add(dakuten[r[0]] + r.slice(1))
    if (handakuten[r[0]]) set.add(handakuten[r[0]] + r.slice(1))
    // Sokuonbin on coda (く/き/つ/ち -> っ)
    if (r.length >= 2 && /[くきつち]$/.test(r)) {
      const soku = r.slice(0, -1) + 'っ'
      set.add(soku)
      if (dakuten[soku[0]]) set.add(dakuten[soku[0]] + soku.slice(1))
      if (handakuten[soku[0]]) set.add(handakuten[soku[0]] + soku.slice(1))
    }
  }

  for (const raw of readings) {
    const clean = kataToHira(raw).replace(/[（）()]/g, '').trim()
    if (clean) addWithRendakuAndSokuon(clean)
  }
  return set
}

function parseKunyomiStems(kunyomiStr) {
  const list = []
  for (const raw of String(kunyomiStr ?? '').split('・')) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const full = trimmed.replace(/[（）()]/g, '')
    const stem = trimmed.replace(/[（(][^）)]*[）)]/g, '')
    if (full) list.push(full)
    if (stem) list.push(stem)
  }
  return expandReadingVariants(list)
}

function parseOnyomiSet(onyomiStr) {
  const list = String(onyomiStr ?? '')
    .split('・')
    .map((s) => s.trim())
    .filter(Boolean)
  return expandReadingVariants(list)
}

function extractHighlights(rawLine) {
  let plain = ''
  const spans = [] // { start, end }
  let i = 0
  while (i < rawLine.length) {
    if (rawLine.startsWith('==', i)) {
      const end = rawLine.indexOf('==', i + 2)
      if (end !== -1) {
        const inner = rawLine.slice(i + 2, end)
        const start = plain.length
        plain += inner
        spans.push({ start, end: plain.length, text: inner })
        i = end + 2
        continue
      }
    }
    plain += rawLine[i]
    i += 1
  }
  return { plain, spans }
}

// Align kanji+kana surface with hiragana reading -> array of { start, end, surface, reading | null }
function alignSurfaceReading(surface, reading, offsetStart) {
  if (!KANJI_RE.test(surface)) {
    return [{ start: offsetStart, end: offsetStart + surface.length, surface, reading: null }]
  }
  if (!reading || !HIRA_ONLY_RE.test(reading)) {
    return [{ start: offsetStart, end: offsetStart + surface.length, surface, reading: null }]
  }

  // Strip leading shared hiragana (e.g. お国 + おくに -> お + {国|くに})
  let lead = 0
  while (
    lead < surface.length &&
    lead < reading.length &&
    !KANJI_RE.test(surface[lead]) &&
    surface[lead] === reading[lead]
  ) {
    lead += 1
  }

  // Strip trailing shared hiragana (e.g. 食べる + たべる -> {食|た} + べる)
  let trail = 0
  while (
    trail < surface.length - lead &&
    trail < reading.length - lead &&
    !KANJI_RE.test(surface[surface.length - 1 - trail]) &&
    surface[surface.length - 1 - trail] === reading[reading.length - 1 - trail]
  ) {
    trail += 1
  }

  const out = []
  if (lead > 0) {
    out.push({
      start: offsetStart,
      end: offsetStart + lead,
      surface: surface.slice(0, lead),
      reading: null,
    })
  }

  const coreSurf = surface.slice(lead, surface.length - trail)
  const coreRead = reading.slice(lead, reading.length - trail)
  const coreOffset = offsetStart + lead

  if (coreSurf.length > 0 && coreRead.length > 0) {
    // Check if coreSurf has medial kana separating kanji runs (e.g. 食べ物, 取り組み)
    const runs = []
    let pos = 0
    while (pos < coreSurf.length) {
      const isK = KANJI_RE.test(coreSurf[pos])
      let end = pos + 1
      while (end < coreSurf.length && KANJI_RE.test(coreSurf[end]) === isK) end += 1
      runs.push({ isKanji: isK, text: coreSurf.slice(pos, end), start: coreOffset + pos, end: coreOffset + end })
      pos = end
    }

    if (runs.length >= 3 && runs.every((r, idx) => (idx % 2 === 0 ? r.isKanji : !r.isKanji))) {
      // Try matching medial kana runs in order inside coreRead
      const splitPieces = []
      let rPos = 0
      let ok = true
      for (let idx = 0; idx < runs.length; idx++) {
        const run = runs[idx]
        if (!run.isKanji) continue
        if (idx === runs.length - 1) {
          const rem = coreRead.slice(rPos)
          if (rem.length < run.text.length) {
            ok = false
            break
          }
          splitPieces.push({ start: run.start, end: run.end, surface: run.text, reading: rem })
        } else {
          const sep = kataToHira(runs[idx + 1].text)
          const minSearch = rPos + run.text.length
          const found = coreRead.indexOf(sep, minSearch)
          if (found === -1 || found === rPos) {
            ok = false
            break
          }
          splitPieces.push({
            start: run.start,
            end: run.end,
            surface: run.text,
            reading: coreRead.slice(rPos, found),
          })
          splitPieces.push({
            start: runs[idx + 1].start,
            end: runs[idx + 1].end,
            surface: runs[idx + 1].text,
            reading: null,
          })
          rPos = found + sep.length
        }
      }
      if (ok && splitPieces.length > 0) {
        out.push(...splitPieces)
      } else {
        out.push({ start: coreOffset, end: coreOffset + coreSurf.length, surface: coreSurf, reading: coreRead })
      }
    } else {
      out.push({ start: coreOffset, end: coreOffset + coreSurf.length, surface: coreSurf, reading: coreRead })
    }
  } else if (coreSurf.length > 0) {
    out.push({ start: coreOffset, end: coreOffset + coreSurf.length, surface: coreSurf, reading: null })
  }

  if (trail > 0) {
    const tStart = surface.length - trail
    out.push({
      start: offsetStart + tStart,
      end: offsetStart + surface.length,
      surface: surface.slice(tStart),
      reading: null,
    })
  }

  return out
}

function resolveReading(token, globalWordMap, fileTable, fileKanji, fileOnyomi, fileKunyomi) {
  const surf = token.surface_form
  if (!KANJI_RE.test(surf)) return null

  // 1. Check current file's table for exact match
  if (fileTable.wordMap.has(surf)) {
    return fileTable.wordMap.get(surf).reading
  }

  // 2. Check kuromoji reading
  const kRead = token.reading && token.reading !== '*' ? kataToHira(token.reading) : ''
  if (kRead && HIRA_ONLY_RE.test(kRead)) {
    return kRead
  }

  // 3. Check global vocab map & fallback readings
  if (globalWordMap.has(surf)) {
    return globalWordMap.get(surf)
  }
  if (FALLBACK_TOKEN_READINGS[surf]) {
    return FALLBACK_TOKEN_READINGS[surf]
  }

  // 4. Single kanji matching the file's target kanji
  if (surf === fileKanji) {
    const kun = [...fileKunyomi][0]
    if (kun) return kun
    const on = [...fileOnyomi][0]
    if (on) return on
  }

  // 5. Fallback for stem match in file's table (e.g. 貼 + okurigana)
  for (const st of fileTable.stemEntries) {
    if (surf.startsWith(st.stem)) {
      const rest = kataToHira(surf.slice(st.stem.length))
      if (!KANJI_RE.test(rest)) {
        return st.stemReading + rest
      }
    }
  }

  return null
}

function classifyHighlight(spanText, spanTokens, fileTable, fileKanji, onSet, kunSet, isCompare) {
  if (isCompare) return 'kun'

  // 1. Exact match in current file's reading table
  if (fileTable.wordMap.has(spanText)) {
    return fileTable.wordMap.get(spanText).type
  }

  // 2. Jukujikun / special curated words
  if (JUKUJIKUN_WORDS.has(spanText)) {
    return 'special'
  }

  // 3. Verb / adjective stem match in current file's reading table
  for (const st of fileTable.stemEntries) {
    if (spanText === st.stem || (spanText.startsWith(st.stem) && !KANJI_RE.test(spanText.slice(st.stem.length)))) {
      return st.type
    }
  }

  // 4. Phonological match using the annotated reading of the highlighted span
  const spanReading = spanTokens.map((t) => t.reading || kataToHira(t.surface)).join('')
  const spanCoreKanji = spanText.replace(/[^一-龥々ヶヵ]/g, '')

  if (spanCoreKanji === fileKanji && spanReading) {
    // Strip trailing okurigana if any from spanText
    const mTrail = /[ぁ-ゖー]+$/.exec(spanText)
    const trailLen = mTrail ? mTrail[0].length : 0
    const mLead = /^[ぁ-ゖー]+/.exec(spanText)
    const leadLen = mLead ? mLead[0].length : 0
    const targetRead = spanReading.slice(leadLen, spanReading.length - trailLen)

    const inOn = onSet.has(targetRead) || onSet.has(spanReading)
    const inKun = kunSet.has(targetRead) || kunSet.has(spanReading)
    if (inKun && !inOn) return 'kun'
    if (inOn && !inKun) return 'on'
    if (trailLen > 0) return 'kun'
    if (inOn) return 'on'
    if (inKun) return 'kun'
  }

  // 5. Multi-kanji compound check: see if any reading piece matches onSet vs kunSet
  const kanjiChars = [...spanText].filter((ch) => KANJI_RE.test(ch))
  if (kanjiChars.length >= 2) {
    // Check if spanReading starts/ends with any onyomi or kunyomi of fileKanji
    const posInWord = kanjiChars.indexOf(fileKanji)
    if (posInWord === 0) {
      for (const o of onSet) {
        if (spanReading.startsWith(o)) return 'on'
      }
      for (const k of kunSet) {
        if (spanReading.startsWith(k)) return 'kun'
      }
    } else if (posInWord === kanjiChars.length - 1) {
      for (const o of onSet) {
        if (spanReading.endsWith(o)) return 'on'
      }
      for (const k of kunSet) {
        if (spanReading.endsWith(k)) return 'kun'
      }
    } else if (posInWord > 0) {
      for (const o of onSet) {
        if (spanReading.includes(o)) return 'on'
      }
    }
    return 'on'
  }

  // 6. Single kanji with okurigana or standalone
  if (/[ぁ-ゖ]/.test(spanText)) return 'kun'
  return onSet.size > 0 && kunSet.size === 0 ? 'on' : 'kun'
}

function buildGlobalWordMap(files) {
  const globalMap = new Map()
  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8')
    const { wordMap } = buildFileTableInfo(raw)
    for (const [w, info] of wordMap.entries()) {
      if (!globalMap.has(w)) {
        globalMap.set(w, info.reading)
      }
    }
  }
  return globalMap
}

function mergeKnownCompounds(tokens, fileTable, globalWordMap) {
  const merged = []
  let i = 0
  while (i < tokens.length) {
    let matched = false
    for (const span of [3, 2]) {
      if (i + span > tokens.length) continue
      const combined = tokens
        .slice(i, i + span)
        .map((t) => t.surface_form)
        .join('')
      const reading =
        fileTable.wordMap.get(combined)?.reading ??
        globalWordMap.get(combined) ??
        FALLBACK_TOKEN_READINGS[combined]
      if (reading && KANJI_RE.test(combined)) {
        merged.push({
          surface_form: combined,
          word_position: tokens[i].word_position,
          reading,
        })
        i += span
        matched = true
        break
      }
    }
    if (!matched) {
      merged.push(tokens[i])
      i += 1
    }
  }
  return merged
}

function annotateLine(rawContentLine, tokenizer, globalWordMap, fileTable, fileKanji, onSet, kunSet, isCompare, unresolved) {
  const cleanLine = stripExistingAnnotations(rawContentLine)
  const { plain, spans } = extractHighlights(cleanLine)

  const rawTokens = tokenizer.tokenize(plain)
  const kuromojiTokens = mergeKnownCompounds(rawTokens, fileTable, globalWordMap)
  let pieces = []
  let cursor = 0
  let prevTokenReading = null

  for (const tok of kuromojiTokens) {
    const surf = tok.surface_form
    const start = tok.word_position - 1
    if (start > cursor) {
      pieces.push({ start: cursor, end: start, surface: plain.slice(cursor, start), reading: null })
    }
    let reading = resolveReading(tok, globalWordMap, fileTable, fileKanji, onSet, kunSet)
    if (isCompare && (surf === '見' || surf === '観' || surf === '診')) {
      reading = 'み'
    }
    if (!reading && surf === '々' && prevTokenReading) {
      reading = fileKanji === '精' ? 'ぜい' : prevTokenReading
    }
    if (KANJI_RE.test(surf) && !reading) {
      unresolved.push({ fileKanji, surf, plain })
    }
    prevTokenReading = reading || kataToHira(tok.reading && tok.reading !== '*' ? tok.reading : '') || null
    pieces.push(...alignSurfaceReading(surf, reading, start))
    cursor = start + surf.length
  }
  if (cursor < plain.length) {
    pieces.push({ start: cursor, end: plain.length, surface: plain.slice(cursor), reading: null })
  }

  // If a ruby piece straddles a highlight boundary (e.g. ==外国==人 or 岐==阜==),
  // split it at the highlight boundary when readings are known; otherwise wrap the overlapping piece.
  const finalPieces = []
  for (const p of pieces) {
    const boundary = spans.find((s) => (s.start > p.start && s.start < p.end) || (s.end > p.start && s.end < p.end))
    if (!boundary) {
      finalPieces.push(p)
      continue
    }
    const cut = boundary.start > p.start && boundary.start < p.end ? boundary.start : boundary.end
    const leftSurf = plain.slice(p.start, cut)
    const rightSurf = plain.slice(cut, p.end)
    const leftRead =
      fileTable.wordMap.get(leftSurf)?.reading ??
      globalWordMap.get(leftSurf) ??
      FALLBACK_TOKEN_READINGS[leftSurf] ??
      (leftSurf === fileKanji ? [...onSet][0] || [...kunSet][0] : null)
    let rightRead =
      fileTable.wordMap.get(rightSurf)?.reading ??
      globalWordMap.get(rightSurf) ??
      FALLBACK_TOKEN_READINGS[rightSurf] ??
      (rightSurf === fileKanji ? [...onSet][0] || [...kunSet][0] : null)
    if (!rightRead && p.reading && leftRead && p.reading.startsWith(leftRead)) {
      rightRead = p.reading.slice(leftRead.length)
    }
    const resolvedLeft =
      leftRead || (p.reading && rightRead && p.reading.endsWith(rightRead)
        ? p.reading.slice(0, p.reading.length - rightRead.length)
        : null)
    if (resolvedLeft && rightRead) {
      finalPieces.push(...alignSurfaceReading(leftSurf, resolvedLeft, p.start))
      finalPieces.push(...alignSurfaceReading(rightSurf, rightRead, cut))
    } else if (!KANJI_RE.test(leftSurf)) {
      finalPieces.push({ start: p.start, end: cut, surface: leftSurf, reading: null })
      finalPieces.push(...alignSurfaceReading(rightSurf, p.reading, cut))
    } else if (!KANJI_RE.test(rightSurf)) {
      finalPieces.push(...alignSurfaceReading(leftSurf, p.reading, p.start))
      finalPieces.push({ start: cut, end: p.end, surface: rightSurf, reading: null })
    } else {
      finalPieces.push(p)
    }
  }

  // Classify each highlight span and render output string
  const spanTypes = spans.map((sp) => {
    const overlapping = finalPieces.filter((p) => p.end > sp.start && p.start < sp.end)
    return classifyHighlight(sp.text, overlapping, fileTable, fileKanji, onSet, kunSet, isCompare)
  })

  let out = ''
  let activeSpanIdx = -1
  for (const p of finalPieces) {
    const spanIdx = spans.findIndex((s) => p.end > s.start && p.start < s.end)
    if (spanIdx !== activeSpanIdx) {
      if (activeSpanIdx !== -1) out += '=='
      if (spanIdx !== -1) out += `==${spanTypes[spanIdx]}:`
      activeSpanIdx = spanIdx
    }
    if (p.reading && KANJI_RE.test(p.surface)) {
      out += `{${p.surface}|${p.reading}}`
    } else {
      out += p.surface
    }
  }
  if (activeSpanIdx !== -1) out += '=='

  return { line: out, spanTypes }
}

function loadTokenizer() {
  return new Promise((resolve, reject) => {
    kuromoji.builder({ dicPath: DICT_DIR }).build((err, tokenizer) => {
      if (err) reject(err)
      else resolve(tokenizer)
    })
  })
}

async function main() {
  const files = walkMarkdownFiles(CONTENT_DIR)
  const globalWordMap = buildGlobalWordMap(files)
  const tokenizer = await loadTokenizer()

  let updatedFiles = 0
  let totalExamples = 0
  const typeCounts = { on: 0, kun: 0, special: 0 }
  const unresolved = []

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n')
    const fileTable = buildFileTableInfo(raw)
    const fileKanji = String(fileTable.meta.kanji || '').trim()
    const isCompare = fileTable.meta.kind === 'compare'
    const onSet = parseOnyomiSet(fileTable.meta.onyomi)
    const kunSet = parseKunyomiStems(fileTable.meta.kunyomi)

    const lines = raw.split('\n')
    let inExampleSection = false
    let changed = false

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (/^##\s+/.test(line)) {
        inExampleSection = /^#{2,3}\s+(常見例句|典型情境拆解)/.test(line)
        continue
      }
      if (inExampleSection && line.startsWith('- ')) {
        const content = line.slice(2)
        const { line: annotated, spanTypes } = annotateLine(
          content,
          tokenizer,
          globalWordMap,
          fileTable,
          fileKanji,
          onSet,
          kunSet,
          isCompare,
          unresolved,
        )
        totalExamples += 1
        for (const t of spanTypes) typeCounts[t] += 1
        const nextLine = `- ${annotated}`
        if (nextLine !== line) {
          lines[i] = nextLine
          changed = true
        }
      }
    }

    if (changed) {
      fs.writeFileSync(filePath, lines.join('\n'), 'utf8')
      updatedFiles += 1
    }
  }

  console.log('Annotation summary:', {
    files: files.length,
    updatedFiles,
    totalExamples,
    typeCounts,
    unresolvedCount: unresolved.length,
  })
  if (unresolved.length > 0) {
    console.log('Unresolved kanji tokens (first 30):', unresolved.slice(0, 30))
  }
}

main()
