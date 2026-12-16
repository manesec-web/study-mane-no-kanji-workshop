import fs from 'node:fs'
import path from 'node:path'
import { parseFrontmatter, parseMarkdown } from '../src/study/markdown.js'
import { sortKanji } from '../src/study/kanji.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const CONTENT_DIR = path.join(ROOT, 'content', 'kanji')
const KANJIDIC_PATH = path.join(ROOT, '.cache', 'dicts', 'kanjidic2.xml')
const ANIMCJK_JA_DICT = path.join(ROOT, '.cache', 'dicts', 'dictionaryJa.txt')
const ANIMCJK_TW_DICT = path.join(ROOT, '.cache', 'dicts', 'dictionaryZhHant.txt')
const STROKE_MAP_PATH = path.join(ROOT, 'src', 'data', 'stroke-chunk-map.json')
const STROKES_DIR = path.join(ROOT, 'src', 'data', 'strokes')
const OUT_DIR = path.join(ROOT, '.cache', 'kanji-enrich')
const CHUNKS_OUT_DIR = path.join(OUT_DIR, 'chunks')

const CHUNK_SIZE = 20

const IDS_ARITY = {
  '⿰': 2,
  '⿱': 2,
  '⿴': 2,
  '⿵': 2,
  '⿶': 2,
  '⿷': 2,
  '⿸': 2,
  '⿹': 2,
  '⿺': 2,
  '⿻': 2,
  '⿲': 3,
  '⿳': 3,
}

const STRUCTURE_MAP = {
  '⿰': '左右結構',
  '⿱': '上下結構',
  '⿲': '左中右結構',
  '⿳': '上中下結構',
  '⿴': '全包圍結構',
  '⿵': '上方包圍結構',
  '⿶': '下方包圍結構',
  '⿷': '左方包圍結構',
  '⿸': '左上包圍結構',
  '⿹': '右上包圍結構',
  '⿺': '左下包圍結構',
  '⿻': '穿插結構',
}

// Traditional single-body (獨體) kanji that AnimCJK decomposes into primitive strokes
const SINGLE_BODY_KANJI = new Set([
  ...'一乙日山川水火木人手口目田心大中小入八十二九七力刀子女土白母父雨自方立用文工止夕',
  ...'肉牛犬米支示身飛馬王耳才戸玉皿瓦爪巾氏士己矛寸羊斗臼牙巳酉斤長生西干甘臣虫缶',
  ...'舟糸矢亀玄鳥魚片皮毛衣乃久之乏予井互五六千万元天太夫少尺屯丹勿升午友及反失央',
  ...'平年正永世両並事京来東重垂乗凸凹与丸丈由申甲甫象巨升',
])

const RADICAL_VARIANTS = {
  人: ['亻', '𠆢', '亼'],
  刀: ['刂', '⺈'],
  竹: ['⺮', '𥫗'],
  足: ['⻊', '龰', '𧾷'],
  羊: ['羊', '⺷', '𦍌'],
  卩: ['卩', '㔾'],
  戶: ['戸', '戶'],
  水: ['氵', '氺'],
  心: ['忄', '⺗'],
  手: ['扌', '龵'],
  犬: ['犭'],
  艸: ['艹', '⺿'],
  辵: ['⻌', '辶', '⻍'],
  邑: ['阝', '⻏'],
  阜: ['阝', '⻖'],
  肉: ['月', '⺼'],
  火: ['灬'],
  衣: ['衤', '𧘇'],
  示: ['礻'],
  言: ['訁', '讠'],
  金: ['釒', '钅'],
  食: ['飠', '𩙿', '饣'],
  糸: ['糹', '纟'],
  网: ['罒', '⺫', '𦉪'],
  玉: ['王'],
  牛: ['牜', '⺧'],
  老: ['耂'],
  攴: ['攵'],
  襾: ['覀', '西'],
  爪: ['爫'],
  小: ['小', '⺌', '⺍'],
  八: ['八', '丷'],
  儿: ['儿', '兀'],
  日: ['日', '曰'],
  黑: ['黒', '黑'],
  靑: ['青', '靑'],
  齊: ['斉', '齊'],
  歯: ['歯', '齒'],
  竜: ['竜', '龍'],
  亀: ['亀', '龜'],
  麦: ['麦', '麥'],
  黄: ['黄', '黃'],
  方: ['方', '𭤨'],
  冫: ['冫', '⺀'],
  巛: ['川', '巛'],
  毋: ['毋', '母'],
  无: ['无', '旡'],
  夊: ['夊', '夂'],
  厂: ['厂'],
  广: ['广'],
  尸: ['尸'],
  宀: ['宀'],
  穴: ['穴'],
  門: ['門'],
  頁: ['頁'],
  貝: ['貝'],
  車: ['車'],
  馬: ['馬'],
  魚: ['魚'],
  鳥: ['鳥'],
  巾: ['巾'],
  山: ['山'],
  土: ['土'],
  木: ['木'],
  石: ['石'],
  禾: ['禾'],
  米: ['米'],
  田: ['田'],
  目: ['目'],
  耳: ['耳'],
  口: ['口'],
  女: ['女'],
  子: ['子'],
  弓: ['弓'],
  戈: ['戈'],
  斤: ['斤'],
  欠: ['欠'],
  止: ['止'],
  歹: ['歹'],
  殳: ['殳'],
  比: ['比'],
  毛: ['毛'],
  氏: ['氏'],
  气: ['气'],
  皿: ['皿'],
  矢: ['矢'],
  立: ['立'],
  虫: ['虫'],
  血: ['血'],
  行: ['行'],
  見: ['見'],
  角: ['角'],
  谷: ['谷'],
  豆: ['豆'],
  豕: ['豕'],
  走: ['走'],
  身: ['身'],
  辛: ['辛'],
  辰: ['辰'],
  酉: ['酉'],
  里: ['里'],
  隹: ['隹'],
  雨: ['雨', '⻗'],
  革: ['革'],
  音: ['音'],
  風: ['風'],
  飛: ['飛'],
  首: ['首'],
  香: ['香'],
  骨: ['骨'],
  高: ['高'],
  鬼: ['鬼'],
  鹿: ['鹿'],
  麻: ['麻'],
  鼓: ['鼓'],
  鼻: ['鼻'],
}

function walkMarkdownFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walkMarkdownFiles(full))
    } else if (entry.name.endsWith('.md')) {
      files.push(full)
    }
  }
  return files.sort()
}

function tokensToRawInline(tokens) {
  let out = ''
  for (const t of tokens ?? []) {
    if (t.type === 'text') out += t.text
    else if (t.type === 'strong') out += `**${t.text}**`
    else if (t.type === 'em') out += `*${t.text}*`
    else if (t.type === 'code') out += `\`${t.text}\``
    else if (t.type === 'ruby') out += `{${t.text}|${t.reading}}`
    else if (t.type === 'mark') {
      const prefix = t.readingType ? `${t.readingType}:` : ''
      const inner = t.children ? tokensToRawInline(t.children) : t.text
      out += `==${prefix}${inner}==`
    }
  }
  return out
}

function extractExistingSections(rawBody) {
  const lines = String(rawBody ?? '').replace(/\r\n/g, '\n').split('\n')
  let section = ''
  const originLines = []
  const tableLines = []
  const exampleLines = []
  const tipLines = []

  for (const line of lines) {
    const h2 = /^##\s+(.+)$/.exec(line.trim())
    if (h2) {
      section = h2[1].trim()
      continue
    }
    if (line.trim().startsWith('>')) {
      tipLines.push(line.trim().replace(/^>\s*/, '').replace(/^小提醒[：:]\s*/, '').trim())
      continue
    }
    if (section === '字源與核心印象') {
      originLines.push(line)
    } else if (section === '讀音與常用詞') {
      tableLines.push(line)
    } else if (section === '常見例句') {
      exampleLines.push(line)
    }
  }

  const existingOrigin = originLines.join('\n').trim()

  const blocksTable = parseMarkdown(tableLines.join('\n'))
  const tableBlock = blocksTable.find((b) => b.type === 'table')
  const existingTableRows = (tableBlock?.rows ?? []).map((row) => ({
    type: tokensToRawInline(row[0]).trim(),
    reading: tokensToRawInline(row[1]).trim(),
    words: tokensToRawInline(row[2]).trim(),
    meaning: tokensToRawInline(row[3]).trim(),
  }))

  // Preserve exact raw lines for examples so ruby/mark annotations remain lossless
  const existingExamples = []
  let currentEx = null
  for (const line of exampleLines) {
    const ul = /^-\s+(.+)$/.exec(line)
    if (ul) {
      if (currentEx) existingExamples.push(currentEx)
      currentEx = { ja: ul[1].trim(), zh: '' }
    } else if (currentEx && line.trim()) {
      currentEx.zh = currentEx.zh ? `${currentEx.zh} ${line.trim()}` : line.trim()
    }
  }
  if (currentEx) existingExamples.push(currentEx)

  const existingTip = tipLines.join(' ').trim()
  return { existingOrigin, existingTableRows, existingExamples, existingTip }
}

function loadKanjidic2() {
  const xml = fs.readFileSync(KANJIDIC_PATH, 'utf8')
  const map = new Map()
  const charRe = /<character>([\s\S]*?)<\/character>/g
  let m
  while ((m = charRe.exec(xml)) !== null) {
    const block = m[1]
    const lit = /<literal>([^<]+)<\/literal>/.exec(block)?.[1]
    if (!lit) continue
    const gradeRaw = /<grade>(\d+)<\/grade>/.exec(block)?.[1]
    const freqRaw = /<freq>(\d+)<\/freq>/.exec(block)?.[1]
    const nanori = []
    const seenN = new Set()
    const nRe = /<nanori>([^<]+)<\/nanori>/g
    let nm
    while ((nm = nRe.exec(block)) !== null) {
      const val = nm[1].trim()
      if (val && !seenN.has(val)) {
        seenN.add(val)
        nanori.push(val)
      }
    }
    map.set(lit, {
      gradeNum: gradeRaw ? Number(gradeRaw) : null,
      freq: freqRaw ? Number(freqRaw) : null,
      nanori: nanori.join('・'),
    })
  }
  return map
}

function mapGradeAndJoyo(gradeNum) {
  if (gradeNum >= 1 && gradeNum <= 6) {
    return {
      grade: `小學${gradeNum}年級`,
      joyo: '常用漢字（教育漢字）',
    }
  }
  if (gradeNum === 8) {
    return {
      grade: '中學',
      joyo: '常用漢字',
    }
  }
  if (gradeNum === 9 || gradeNum === 10) {
    return {
      grade: '人名用漢字',
      joyo: '人名用漢字',
    }
  }
  return {
    grade: '常用表外',
    joyo: '表外漢字',
  }
}

function loadAnimCjkDict(filePath) {
  const map = new Map()
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const obj = JSON.parse(line)
    if (obj.character && !map.has(obj.character)) {
      map.set(obj.character, obj)
    }
  }
  return map
}

function parseIds(chars, pos = 0) {
  if (pos >= chars.length) return { node: null, next: pos }
  const ch = chars[pos]
  const arity = IDS_ARITY[ch]
  if (!arity) return { node: { op: null, text: ch, raw: ch }, next: pos + 1 }
  let cur = pos + 1
  const children = []
  for (let i = 0; i < arity; i++) {
    const res = parseIds(chars, cur)
    if (res.node) children.push(res.node)
    cur = res.next
  }
  return {
    node: { op: ch, children, raw: ch + children.map((c) => c.raw).join('') },
    next: cur,
  }
}

function expandChars(str, jaDict, twDict, depth = 0, out = new Set()) {
  for (const ch of str) {
    if (IDS_ARITY[ch]) continue
    out.add(ch)
    if (depth < 2) {
      const rec = jaDict.get(ch) || twDict.get(ch)
      const d = rec?.decomposition || ''
      if (d) expandChars(d, jaDict, twDict, depth + 1, out)
    }
  }
  return out
}

function inferStructureAndRadicalPos(kanji, radical, jaDict, twDict) {
  const rec = jaDict.get(kanji) || twDict.get(kanji)
  const decomp = rec?.decomposition || ''
  const chars = [...decomp]
  const first = chars[0] || ''

  if (SINGLE_BODY_KANJI.has(kanji) || !decomp || !IDS_ARITY[first]) {
    return {
      structure: '獨體',
      radicalPos: '獨體',
      decomp,
    }
  }

  const structure = STRUCTURE_MAP[first] || '獨體'
  if (kanji === radical) {
    return {
      structure,
      radicalPos: '獨體',
      decomp,
    }
  }

  const { node } = parseIds(chars)
  if (!node || !Array.isArray(node.children) || node.children.length === 0) {
    return { structure, radicalPos: '穿插／複合', decomp }
  }

  const jaRad = rec?.radical ? rec.radical.split(' ')[0] : ''
  const targets = new Set([
    radical,
    ...(jaRad ? [jaRad] : []),
    ...(RADICAL_VARIANTS[radical] || []),
  ])

  const slotIdx = node.children.findIndex((child) => {
    const expanded = expandChars(child.raw, jaDict, twDict)
    for (const t of targets) {
      if (expanded.has(t)) return true
    }
    return false
  })

  if (slotIdx === -1) {
    return { structure, radicalPos: '穿插／複合', decomp }
  }

  let radicalPos = '穿插／複合'
  if (first === '⿰') {
    radicalPos = slotIdx === 0 ? '左偏（偏）' : '右旁（旁）'
  } else if (first === '⿱') {
    radicalPos = slotIdx === 0 ? '上冠（冠）' : '下腳（腳）'
  } else if (first === '⿲') {
    radicalPos = slotIdx === 0 ? '左偏（偏）' : slotIdx === 1 ? '中嵌' : '右旁（旁）'
  } else if (first === '⿳') {
    radicalPos = slotIdx === 0 ? '上冠（冠）' : slotIdx === 1 ? '中嵌' : '下腳（腳）'
  } else if (first === '⿴') {
    radicalPos = slotIdx === 0 ? '全包圍（構）' : '內部'
  } else if (first === '⿵') {
    radicalPos = slotIdx === 0 ? '上方包圍（構）' : '內部'
  } else if (first === '⿶') {
    radicalPos = slotIdx === 0 ? '下方包圍（構）' : '內部'
  } else if (first === '⿷') {
    radicalPos = slotIdx === 0 ? '左方包圍（構）' : '內部'
  } else if (first === '⿸') {
    radicalPos = slotIdx === 0 ? '左上垂（垂）' : '內部'
  } else if (first === '⿹') {
    radicalPos = slotIdx === 0 ? '右上包圍（構）' : '內部'
  } else if (first === '⿺') {
    radicalPos = slotIdx === 0 ? '左下繞（繞）' : '內部'
  } else if (first === '⿻') {
    radicalPos = '穿插／複合'
  }

  return { structure, radicalPos, decomp }
}

function loadStrokeComparisons() {
  const chunkMap = JSON.parse(fs.readFileSync(STROKE_MAP_PATH, 'utf8'))
  const chunkCache = new Map()
  const byId = new Map()

  for (const [id, chunkName] of Object.entries(chunkMap)) {
    if (!chunkCache.has(chunkName)) {
      const p = path.join(STROKES_DIR, `${chunkName}.json`)
      chunkCache.set(chunkName, JSON.parse(fs.readFileSync(p, 'utf8')))
    }
    const chunk = chunkCache.get(chunkName)
    const item = chunk?.items?.[id]
    if (!item) continue
    byId.set(id, {
      jpChar: item.jp?.c || '',
      twChar: item.tw?.c || '',
      cnChar: item.cn?.c || '',
      strokeLabel: item.v?.label || '',
      strokeNote: item.v?.note || '',
    })
  }
  return byId
}

function extractLeafComponents(decomp, jaDict, twDict) {
  const leaves = new Set()
  const chars = [...(decomp || '')]
  for (const ch of chars) {
    if (IDS_ARITY[ch] || /[\u31C0-\u31EF]/.test(ch)) continue
    leaves.add(ch)
    const sub = jaDict.get(ch)?.decomposition || twDict.get(ch)?.decomposition || ''
    for (const sc of sub) {
      if (!IDS_ARITY[sc] && !/[\u31C0-\u31EF]/.test(sc)) {
        leaves.add(sc)
      }
    }
  }
  return leaves
}

function main() {
  const files = walkMarkdownFiles(CONTENT_DIR)
  const parsedEntries = []
  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8')
    const { meta, body } = parseFrontmatter(raw)
    if (meta.kind === 'compare') continue
    const sections = extractExistingSections(body)
    parsedEntries.push({
      filePath: path.relative(ROOT, filePath),
      id: String(meta.id || '').trim(),
      kanji: String(meta.kanji || '').trim(),
      onyomi: String(meta.onyomi || '').trim(),
      kunyomi: String(meta.kunyomi || '').trim(),
      radical: String(meta.radical || '').trim(),
      strokes: Number.isFinite(meta.strokes) ? meta.strokes : null,
      category: String(meta.category || '').trim(),
      level: String(meta.level || '').trim(),
      order: Number.isFinite(meta.order) ? meta.order : 99999,
      summary: String(meta.summary || '').trim(),
      ...sections,
    })
  }

  const sorted = sortKanji(parsedEntries)
  const kanjidic = loadKanjidic2()
  const jaDict = loadAnimCjkDict(ANIMCJK_JA_DICT)
  const twDict = loadAnimCjkDict(ANIMCJK_TW_DICT)
  const strokeById = loadStrokeComparisons()

  const enriched = sorted.map((entry) => {
    let kd = kanjidic.get(entry.kanji)
    if (!kd && entry.kanji === '𠮟') kd = kanjidic.get('叱')
    const { grade, joyo } = mapGradeAndJoyo(kd?.gradeNum ?? null)
    const { structure, radicalPos, decomp } = inferStructureAndRadicalPos(
      entry.kanji,
      entry.radical,
      jaDict,
      twDict,
    )
    const stroke = strokeById.get(entry.id) ?? {
      jpChar: entry.kanji,
      twChar: entry.kanji,
      cnChar: entry.kanji,
      strokeLabel: '',
      strokeNote: '',
    }

    return {
      ...entry,
      grade,
      joyo,
      freq: kd?.freq ?? null,
      nanori: kd?.nanori ?? '',
      structure,
      radicalPos,
      decomp,
      ...stroke,
    }
  })

  // Precompute visual & same-onyomi candidates from within the 2,383 site kanji
  const compMap = new Map()
  const onyomiMap = new Map()
  for (const e of enriched) {
    compMap.set(e.kanji, extractLeafComponents(e.decomp, jaDict, twDict))
    if (e.onyomi) {
      for (const on of e.onyomi.split('・').map((s) => s.trim()).filter(Boolean)) {
        if (!onyomiMap.has(on)) onyomiMap.set(on, [])
        onyomiMap.get(on).push(e.kanji)
      }
    }
  }

  for (const e of enriched) {
    const myLeaves = compMap.get(e.kanji)
    const scored = []
    for (const other of enriched) {
      if (other.kanji === e.kanji) continue
      const oLeaves = compMap.get(other.kanji)
      let overlap = 0
      for (const c of myLeaves) {
        if (oLeaves.has(c)) overlap += 1
      }
      if (overlap === 0 && other.radical !== e.radical) continue
      const strokeDiff = Math.abs((other.strokes ?? 0) - (e.strokes ?? 0))
      const score = overlap * 10 + (other.radical === e.radical ? 3 : 0) - strokeDiff * 0.5
      scored.push({ kanji: other.kanji, score, order: other.order })
    }
    scored.sort((a, b) => b.score - a.score || a.order - b.order)
    e.visualCandidates = scored.slice(0, 6).map((s) => s.kanji)

    const sameOn = []
    const seenOn = new Set([e.kanji])
    if (e.onyomi) {
      for (const on of e.onyomi.split('・').map((s) => s.trim()).filter(Boolean)) {
        for (const cand of onyomiMap.get(on) ?? []) {
          if (seenOn.has(cand)) continue
          seenOn.add(cand)
          sameOn.push(cand)
          if (sameOn.length >= 6) break
        }
        if (sameOn.length >= 6) break
      }
    }
    e.sameOnyomiCandidates = sameOn
    delete e.decomp
  }

  fs.mkdirSync(CHUNKS_OUT_DIR, { recursive: true })
  fs.writeFileSync(path.join(OUT_DIR, 'input.json'), JSON.stringify(enriched, null, 2), 'utf8')

  const totalChunks = Math.ceil(enriched.length / CHUNK_SIZE)
  for (let i = 0; i < totalChunks; i++) {
    const slice = enriched.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
    const chunkName = `in-${String(i + 1).padStart(4, '0')}.json`
    fs.writeFileSync(path.join(CHUNKS_OUT_DIR, chunkName), JSON.stringify(slice, null, 2), 'utf8')
  }

  // Coverage report
  const structCounts = {}
  const radPosCounts = {}
  const gradeCounts = {}
  const joyoCounts = {}
  let emptyExamples = 0
  for (const e of enriched) {
    structCounts[e.structure] = (structCounts[e.structure] || 0) + 1
    radPosCounts[e.radicalPos] = (radPosCounts[e.radicalPos] || 0) + 1
    gradeCounts[e.grade] = (gradeCounts[e.grade] || 0) + 1
    joyoCounts[e.joyo] = (joyoCounts[e.joyo] || 0) + 1
    if (!e.existingExamples || e.existingExamples.length < 2) emptyExamples += 1
  }

  console.log(`Prepared ${enriched.length} kanji across ${totalChunks} chunks in ${OUT_DIR}`)
  console.log('Grades:', gradeCounts)
  console.log('Joyo:', joyoCounts)
  console.log('Structures:', structCounts)
  console.log('Radical positions:', radPosCounts)
  console.log('Entries with <2 existing examples:', emptyExamples)
}

main()
