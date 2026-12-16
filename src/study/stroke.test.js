import { describe, expect, it } from 'vitest'
import {
  clampStep,
  medianToPath,
  normalizeStrokeComparison,
  strokeStartCoords,
} from './stroke.js'

describe('stroke comparison helpers', () => {
  it('normalizes 3-region stroke comparison payloads and missing vectors', () => {
    const rec = {
      jp: { c: '国', s: ['M0,0', 'M1,1'], m: [[[100, 700], [300, 700]], [[200, 500], [200, 200]]] },
      tw: { c: '國' },
      cn: { c: '国', s: ['M0,0', 'M1,1'], m: [[[100, 700], [300, 700]], [[200, 500], [200, 200]]] },
      v: {
        status: 'partial',
        tone: 'amber',
        label: '日簡一致・繁體不同',
        note: '測試備註',
        diffStrokes: [4, 5],
      },
    }
    const norm = normalizeStrokeComparison(rec, '国')
    expect(norm.maxStrokes).toBe(2)
    expect(norm.yUp).toBe(true)
    expect(norm.verdict).toEqual({
      status: 'partial',
      tone: 'amber',
      label: '日簡一致・繁體不同',
      note: '測試備註',
      diffStrokes: [4, 5],
    })
    expect(norm.variants.map((v) => [v.key, v.char, v.hasVector, v.strokeCount])).toEqual([
      ['jp', '国', true, 2],
      ['tw', '國', false, 0],
      ['cn', '国', true, 2],
    ])
    expect(normalizeStrokeComparison(null)).toBeNull()
  })

  it('formats median paths, converts Y-up coordinates, and clamps steps', () => {
    expect(medianToPath([[100, 700], [300, 650]])).toBe('M 100 700 L 300 650')
    expect(medianToPath([])).toBe('')

    expect(strokeStartCoords([[269, 585], [735, 632]], true)).toEqual({ x: 269, y: 315 })
    expect(strokeStartCoords([[10, 890]], true)).toEqual({ x: 72, y: 72 })
    expect(strokeStartCoords([[269, 585]], false)).toEqual({ x: 269, y: 585 })
    expect(strokeStartCoords([])).toBeNull()

    expect(clampStep(-3, 8)).toBe(0)
    expect(clampStep(4, 8)).toBe(4)
    expect(clampStep(12, 8)).toBe(8)
    expect(clampStep(NaN, 8)).toBe(0)
  })
})
