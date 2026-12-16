import fs from 'node:fs'
import path from 'node:path'
import * as OpenCC from 'opencc-js'

const ROOT = path.resolve(import.meta.dirname, '..')
const INDEX_PATH = path.join(ROOT, 'src', 'data', 'kanji-index.json')
const ANIMCJK_DIR = path.join(ROOT, '.cache', 'animcjk')
const OUT_DIR = path.join(ROOT, 'src', 'data', 'strokes')
const MAP_PATH = path.join(ROOT, 'src', 'data', 'stroke-chunk-map.json')
const LOADERS_PATH = path.join(ROOT, 'src', 'study', 'stroke-chunks.js')

const MAX_CHUNK_BYTES = 380 * 1024

// OpenCC jp->tw/t occasionally maps modern Japanese kanji to archaic Kangxi codepoints
// (e.g. 研->硏) or leaves kokuji/shinjitai unmapped. Overrides give standard TW & CN chars.
const CHAR_OVERRIDES = {
  研: ['研', '研'],
  真: ['真', '真'],
  並: ['並', '并'],
  緒: ['緒', '绪'],
  瓶: ['瓶', '瓶'],
  餅: ['餅', '饼'],
  衛: ['衛', '卫'],
  郎: ['郎', '郎'],
  併: ['併', '并'],
  慎: ['慎', '慎'],
  概: ['概', '概'],
  翻: ['翻', '翻'],
  晃: ['晃', '晃'],
  叙: ['敘', '叙'],
  褒: ['褒', '褒'],
  鉱: ['礦', '矿'],
  挙: ['舉', '举'],
  闘: ['鬥', '斗'],
  渋: ['澀', '涩'],
  郷: ['鄉', '乡'],
  姉: ['姊', '姐'],
  値: ['值', '值'],
  窓: ['窗', '窗'],
  戸: ['戶', '户'],
  汚: ['污', '污'],
  氷: ['冰', '冰'],
  舎: ['舍', '舍'],
  隣: ['鄰', '邻'],
  舗: ['鋪', '铺'],
  駄: ['馱', '驮'],
  聡: ['聰', '聪'],
  姫: ['姬', '姬'],
  疎: ['疏', '疏'],
  娯: ['娛', '娱'],
  隷: ['隸', '隶'],
  搾: ['榨', '榨'],
  呪: ['咒', '咒'],
  倣: ['仿', '仿'],
  喩: ['喻', '喻'],
  塡: ['填', '填'],
  弁: ['辨', '辩'],
  黒: ['黑', '黑'],
  紘: ['紘', '纮'],
  紬: ['紬', '䌷'],
  '𠮟': ['叱', '叱'],
  脇: ['脅', '胁'],
  粧: ['妝', '妆'],
  抜: ['拔', '拔'],
  昼: ['晝', '昼'],
  産: ['產', '产'],
  槙: ['槇', '槙'],
  栃: ['櫪', '枥'],
  菓: ['菓', '果'],
}

function loadGraphics(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing AnimCJK file: ${filePath}`)
  }
  const map = new Map()
  const lines = fs.readFileSync(filePath, 'utf8').split('\n')
  for (const line of lines) {
    if (!line.trim()) continue
    const obj = JSON.parse(line)
    if (obj.character && Array.isArray(obj.strokes) && Array.isArray(obj.medians) && !map.has(obj.character)) {
      map.set(obj.character, {
        s: obj.strokes,
        m: obj.medians,
      })
    }
  }
  return map
}

function resamplePolyline(points, sampleCount = 5) {
  if (!Array.isArray(points) || points.length === 0) {
    return Array.from({ length: sampleCount }, () => [0, 0])
  }
  if (points.length === 1) {
    return Array.from({ length: sampleCount }, () => [...points[0]])
  }
  const cumLen = [0]
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0]
    const dy = points[i][1] - points[i - 1][1]
    cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy))
  }
  const total = cumLen[cumLen.length - 1]
  if (total === 0) {
    return Array.from({ length: sampleCount }, () => [...points[0]])
  }
  const out = []
  let segIdx = 0
  for (let k = 0; k < sampleCount; k++) {
    const target = (total * k) / (sampleCount - 1)
    while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < target) {
      segIdx++
    }
    const segLen = cumLen[segIdx + 1] - cumLen[segIdx]
    const t = segLen > 0 ? (target - cumLen[segIdx]) / segLen : 0
    const p0 = points[segIdx]
    const p1 = points[segIdx + 1]
    out.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t])
  }
  return out
}

function normalizeMedians(medians) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of medians) {
    for (const pt of stroke) {
      if (pt[0] < minX) minX = pt[0]
      if (pt[0] > maxX) maxX = pt[0]
      if (pt[1] < minY) minY = pt[1]
      if (pt[1] > maxY) maxY = pt[1]
    }
  }
  const span = Math.max(maxX - minX, maxY - minY, 1)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  return medians.map((stroke) =>
    resamplePolyline(
      stroke.map(([x, y]) => [(x - cx) / span + 0.5, (y - cy) / span + 0.5]),
      5,
    ),
  )
}

function polylineDistance(a, b) {
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    sum += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1])
  }
  return sum / a.length
}

function polylineLength(pts) {
  let len = 0
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  return len
}

// Exact O(N^3) Hungarian algorithm for square cost matrix
function hungarian(cost) {
  const n = cost.length
  const u = new Array(n + 1).fill(0)
  const v = new Array(n + 1).fill(0)
  const p = new Array(n + 1).fill(0)
  const way = new Array(n + 1).fill(0)

  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = new Array(n + 1).fill(Infinity)
    const used = new Array(n + 1).fill(false)
    do {
      used[j0] = true
      const i0 = p[j0]
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (cur < minv[j]) {
          minv[j] = cur
          way[j] = j0
        }
        if (minv[j] < delta) {
          delta = minv[j]
          j1 = j
        }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta
          v[j] -= delta
        } else {
          minv[j] -= delta
        }
      }
      j0 = j1
    } while (p[j0] !== 0)
    do {
      const j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0 !== 0)
  }

  const assignment = new Array(n).fill(0)
  for (let j = 1; j <= n; j++) {
    if (p[j] > 0) assignment[p[j] - 1] = j - 1
  }
  return assignment
}

function compareVariantStrokes(recA, recB) {
  if (recA.c !== recB.c) {
    return { glyphSame: false, strokeSame: false, reason: 'glyph-diff', diffStrokes: [] }
  }
  if (!recA.data || !recB.data) {
    return { glyphSame: true, strokeSame: null, reason: 'missing-data', diffStrokes: [] }
  }
  const n = recA.data.s.length
  if (n !== recB.data.s.length) {
    return { glyphSame: true, strokeSame: false, reason: 'count-diff', diffStrokes: [] }
  }
  if (n === 0) {
    return { glyphSame: true, strokeSame: true, reason: 'same', diffStrokes: [] }
  }

  const normA = normalizeMedians(recA.data.m)
  const normB = normalizeMedians(recB.data.m)
  const cost = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => polylineDistance(normA[i], normB[j])),
  )
  const perm = hungarian(cost)

  const mismatched = []
  let diagSum = 0
  let matchSum = 0
  for (let i = 0; i < n; i++) {
    if (perm[i] !== i) {
      mismatched.push(i + 1)
      diagSum += cost[i][i]
      matchSum += cost[i][perm[i]]
    }
  }

  const diffStrokes = new Set()
  if (mismatched.length > 0 && (diagSum - matchSum) / mismatched.length > 0.12) {
    for (const sNum of mismatched) diffStrokes.add(sNum)
  }

  for (let i = 0; i < n; i++) {
    if (perm[i] === i) {
      const len = polylineLength(normA[i])
      const dSame = cost[i][i]
      const dRev = polylineDistance(normA[i], [...normB[i]].reverse())
      if (len > 0.12 && dRev + 0.22 < dSame) {
        diffStrokes.add(i + 1)
      }
    }
  }

  const sortedDiff = [...diffStrokes].sort((a, b) => a - b)
  if (sortedDiff.length > 0) {
    return { glyphSame: true, strokeSame: false, reason: 'order-diff', diffStrokes: sortedDiff }
  }
  return { glyphSame: true, strokeSame: true, reason: 'same', diffStrokes: [] }
}

function fmtVariant(label, rec) {
  const count = rec.data ? `（${rec.data.s.length} 畫）` : ''
  return `${label}「${rec.c}」${count}`
}

function fmtStrokeNums(nums) {
  return `第 ${nums.join('、')} 畫`
}

function describeStrokePairDiff(labelA, recA, labelB, recB, cmp) {
  if (cmp.reason === 'count-diff') {
    return `${labelA}為 ${recA.data.s.length} 畫、${labelB}為 ${recB.data.s.length} 畫`
  }
  if (cmp.reason === 'order-diff') {
    return `${labelA}與${labelB}${fmtStrokeNums(cmp.diffStrokes)}筆順或運筆方向不同`
  }
  return `${labelA}與${labelB}寫法不同`
}

function buildVerdict(jp, tw, cn) {
  const jpTw = compareVariantStrokes(jp, tw)
  const jpCn = compareVariantStrokes(jp, cn)
  const twCn = compareVariantStrokes(tw, cn)

  const pair = {
    jpTw: jpTw.strokeSame,
    jpCn: jpCn.strokeSame,
    twCn: twCn.strokeSame,
  }
  const allDiffStrokes = [
    ...new Set([...jpTw.diffStrokes, ...jpCn.diffStrokes, ...twCn.diffStrokes]),
  ].sort((a, b) => a - b)

  const allSameChar = jp.c === tw.c && jp.c === cn.c
  if (allSameChar) {
    const missingLabels = []
    if (!jp.data) missingLabels.push('日語')
    if (!tw.data) missingLabels.push('繁體')
    if (!cn.data) missingLabels.push('簡體')

    const strokeCount = jp.data?.s.length ?? tw.data?.s.length ?? cn.data?.s.length
    const countPart = strokeCount ? `（${strokeCount} 畫）` : ''

    if (missingLabels.length === 0) {
      if (jpTw.strokeSame && jpCn.strokeSame && twCn.strokeSame) {
        return {
          status: 'same',
          tone: 'green',
          label: '三者一致',
          note: `日語、繁體與簡體字形皆為「${jp.c}」${countPart}，筆順完全一致。`,
          pair,
          diffStrokes: [],
        }
      }
      const diffs = []
      if (jpTw.strokeSame === false) diffs.push(describeStrokePairDiff('日語', jp, '繁體', tw, jpTw))
      if (jpCn.strokeSame === false) diffs.push(describeStrokePairDiff('日語', jp, '簡體', cn, jpCn))
      if (twCn.strokeSame === false && diffs.length < 2) {
        diffs.push(describeStrokePairDiff('繁體', tw, '簡體', cn, twCn))
      }
      return {
        status: 'partial',
        tone: 'amber',
        label: '字形一致・筆順不同',
        note: `三者字形皆為「${jp.c}」，但${diffs.join('；')}。`,
        pair,
        diffStrokes: allDiffStrokes,
      }
    }

    // Some vector data missing while all 3 characters are identical
    const availableDiffs = []
    const availableSame = []
    if (jp.data && tw.data) {
      if (jpTw.strokeSame) availableSame.push('日語與繁體筆順一致')
      else availableDiffs.push(describeStrokePairDiff('日語', jp, '繁體', tw, jpTw))
    }
    if (jp.data && cn.data) {
      if (jpCn.strokeSame) availableSame.push('日語與簡體筆順一致')
      else availableDiffs.push(describeStrokePairDiff('日語', jp, '簡體', cn, jpCn))
    }
    if (tw.data && cn.data) {
      if (twCn.strokeSame) availableSame.push('繁體與簡體筆順一致')
      else availableDiffs.push(describeStrokePairDiff('繁體', tw, '簡體', cn, twCn))
    }

    const missingText = `${missingLabels.join('、')}暫無筆順向量資料可供比對`
    if (availableDiffs.length > 0) {
      return {
        status: 'partial',
        tone: 'amber',
        label: '字形一致・筆順不同',
        note: `三者字形皆為「${jp.c}」；${availableDiffs.join('；')}（${missingText}）。`,
        pair,
        diffStrokes: allDiffStrokes,
      }
    }
    const sameText = availableSame.length > 0 ? `${availableSame[0]}，` : ''
    return {
      status: 'partial',
      tone: 'amber',
      label: '字形一致・待補筆順',
      note: `三者字形皆為「${jp.c}」${countPart}；${sameText}${missingText}。`,
      pair,
      diffStrokes: [],
    }
  }

  // Exactly 2 variants share the same character, 1 differs
  let samePairLabel = ''
  let sameA = null
  let sameB = null
  let samePairCmp = null
  let sameNames = ''
  let otherLabel = ''
  let otherRec = null

  if (jp.c === tw.c && jp.c !== cn.c) {
    samePairLabel = '日繁'
    sameNames = '日語與繁體'
    sameA = jp
    sameB = tw
    samePairCmp = jpTw
    otherLabel = '簡體'
    otherRec = cn
  } else if (jp.c === cn.c && jp.c !== tw.c) {
    samePairLabel = '日簡'
    sameNames = '日語與簡體'
    sameA = jp
    sameB = cn
    samePairCmp = jpCn
    otherLabel = '繁體'
    otherRec = tw
  } else if (tw.c === cn.c && tw.c !== jp.c) {
    samePairLabel = '簡繁'
    sameNames = '繁體與簡體'
    sameA = tw
    sameB = cn
    samePairCmp = twCn
    otherLabel = '日語'
    otherRec = jp
  }

  if (samePairLabel) {
    const otherStr = fmtVariant(otherLabel, otherRec)
    const countStr = sameA.data ? `（${sameA.data.s.length} 畫）` : ''
    if (samePairCmp.strokeSame === true) {
      return {
        status: 'partial',
        tone: 'amber',
        label: `${samePairLabel}一致・${otherLabel}不同`,
        note: `${sameNames}字形皆為「${sameA.c}」${countStr}且筆順一致；${otherStr}字形不同。`,
        pair,
        diffStrokes: [],
      }
    }
    if (samePairCmp.strokeSame === false) {
      const [lA, lB] = sameNames.split('與')
      const diffMsg = describeStrokePairDiff(lA, sameA, lB, sameB, samePairCmp)
      return {
        status: 'diff',
        tone: 'red',
        label: `${samePairLabel}同字異筆・${otherLabel}不同`,
        note: `${sameNames}字形雖皆為「${sameA.c}」，但${diffMsg}；${otherStr}字形亦不同。`,
        pair,
        diffStrokes: samePairCmp.diffStrokes,
      }
    }
    const missingSide = !sameA.data && !sameB.data
      ? sameNames
      : !sameA.data
        ? sameNames.split('與')[0]
        : sameNames.split('與')[1]
    return {
      status: 'partial',
      tone: 'amber',
      label: `${samePairLabel}同字・${otherLabel}不同`,
      note: `${sameNames}字形皆為「${sameA.c}」${countStr}（${missingSide}暫無筆順向量資料）；${otherStr}字形不同。`,
      pair,
      diffStrokes: [],
    }
  }

  // All 3 characters differ
  return {
    status: 'diff',
    tone: 'red',
    label: '三者皆有差異',
    note: `三地寫法皆不同：${fmtVariant('日語', jp)}、${fmtVariant('繁體', tw)}、${fmtVariant('簡體', cn)}。`,
    pair,
    diffStrokes: [],
  }
}

function main() {
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8')).filter((e) => e.kind !== 'compare')
  const jaMap = loadGraphics(path.join(ANIMCJK_DIR, 'graphicsJa.txt'))
  const twMap = loadGraphics(path.join(ANIMCJK_DIR, 'graphicsZhHant.txt'))
  const cnMap = loadGraphics(path.join(ANIMCJK_DIR, 'graphicsZhHans.txt'))

  const jpToTw = OpenCC.Converter({ from: 'jp', to: 'tw' })
  const jpToT = OpenCC.Converter({ from: 'jp', to: 't' })
  const tToCn = OpenCC.Converter({ from: 't', to: 'cn' })

  const verdictCounts = new Map()
  const records = []

  for (const entry of index) {
    const jpChar = entry.kanji
    const override = CHAR_OVERRIDES[jpChar]
    const twChar = override ? override[0] : jpToTw(jpChar)
    const cnChar = override ? override[1] : tToCn(jpToT(jpChar))

    const jp = { c: jpChar, data: jaMap.get(jpChar) ?? null }
    const tw = { c: twChar, data: twMap.get(twChar) ?? null }
    const cn = { c: cnChar, data: cnMap.get(cnChar) ?? null }
    const v = buildVerdict(jp, tw, cn)

    verdictCounts.set(v.label, (verdictCounts.get(v.label) || 0) + 1)
    records.push({ id: entry.id, jp, tw, cn, v })
  }

  // Sanity-check key kanji
  const sanityKanji = new Set(['日', '山', '川', '左', '右', '田', '必', '国', '車', '気', '駅', '歩', '黒', '毎', '馬', '飛', '登', '王', '方', '火', '水', '木', '骨', '学'])
  console.log('--- Sanity Check ---')
  for (const r of records) {
    if (sanityKanji.has(r.jp.c)) {
      console.log(`${r.jp.c} | tw:${r.tw.c} | cn:${r.cn.c} | [${r.v.label}] ${r.v.note}`)
    }
  }

  // Split into bounded chunks under MAX_CHUNK_BYTES with per-chunk lossless glyph dedup
  fs.rmSync(OUT_DIR, { recursive: true, force: true })
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const chunks = []
  let curGlyphs = {}
  let curItems = {}
  let glyphKeyMap = new Map()
  let glyphSeq = 0
  let approxBytes = 32

  function flushChunk() {
    if (Object.keys(curItems).length === 0) return
    const name = `s-${String(chunks.length + 1).padStart(2, '0')}`
    const payload = JSON.stringify({ glyphs: curGlyphs, items: curItems })
    chunks.push({ name, payload, count: Object.keys(curItems).length })
    curGlyphs = {}
    curItems = {}
    glyphKeyMap = new Map()
    glyphSeq = 0
    approxBytes = 32
  }

  function registerGlyph(data) {
    if (!data) return { key: null, addedBytes: 0 }
    const serialized = JSON.stringify(data)
    if (glyphKeyMap.has(serialized)) {
      return { key: glyphKeyMap.get(serialized), addedBytes: 0 }
    }
    const key = `g${glyphSeq++}`
    glyphKeyMap.set(serialized, key)
    curGlyphs[key] = data
    return { key, addedBytes: serialized.length + key.length + 6 }
  }

  const chunkMap = {}
  for (const rec of records) {
    // Estimate entry size before committing to current chunk
    const jpSer = rec.jp.data ? JSON.stringify(rec.jp.data) : ''
    const twSer = rec.tw.data ? JSON.stringify(rec.tw.data) : ''
    const cnSer = rec.cn.data ? JSON.stringify(rec.cn.data) : ''
    const extraGlyphBytes =
      (jpSer && !glyphKeyMap.has(jpSer) ? jpSer.length : 0) +
      (twSer && !glyphKeyMap.has(twSer) ? twSer.length : 0) +
      (cnSer && !glyphKeyMap.has(cnSer) ? cnSer.length : 0)
    const itemOverhead = JSON.stringify(rec.v).length + 80

    if (approxBytes + extraGlyphBytes + itemOverhead > MAX_CHUNK_BYTES && Object.keys(curItems).length > 0) {
      flushChunk()
    }

    const gJp = registerGlyph(rec.jp.data)
    const gTw = registerGlyph(rec.tw.data)
    const gCn = registerGlyph(rec.cn.data)
    const itemObj = {
      jp: gJp.key ? { c: rec.jp.c, g: gJp.key } : { c: rec.jp.c },
      tw: gTw.key ? { c: rec.tw.c, g: gTw.key } : { c: rec.tw.c },
      cn: gCn.key ? { c: rec.cn.c, g: gCn.key } : { c: rec.cn.c },
      v: rec.v,
    }
    curItems[rec.id] = itemObj
    approxBytes += gJp.addedBytes + gTw.addedBytes + gCn.addedBytes + JSON.stringify(itemObj).length + rec.id.length + 6
    chunkMap[rec.id] = `s-${String(chunks.length + 1).padStart(2, '0')}`
  }
  flushChunk()

  const chunkStats = []
  for (const ch of chunks) {
    fs.writeFileSync(path.join(OUT_DIR, `${ch.name}.json`), ch.payload, 'utf8')
    chunkStats.push({
      chunk: ch.name,
      count: ch.count,
      kb: Math.round((Buffer.byteLength(ch.payload, 'utf8') / 1024) * 10) / 10,
    })
  }

  fs.writeFileSync(MAP_PATH, JSON.stringify(chunkMap), 'utf8')

  const loaderLines = [
    '// Auto-generated by scripts/build-stroke-data.mjs. Do not edit manually.',
    'export const STROKE_CHUNK_LOADERS = {',
    ...chunks.map((ch) => `  '${ch.name}': () => import('../data/strokes/${ch.name}.json'),`),
    '}',
    '',
  ]
  fs.writeFileSync(LOADERS_PATH, loaderLines.join('\n'), 'utf8')

  console.log('\n--- Summary ---')
  console.log('Total kanji processed:', records.length)
  console.log('Verdict breakdown:', Object.fromEntries(verdictCounts))
  console.log('Stroke chunks:', chunkStats)
}

main()
