import { describe, expect, it } from 'vitest'
import {
  SCROLLBAR,
  dragScrollTop,
  isFramed,
  isNearPageThumb,
  listThumbMetrics,
  rightInset,
  thumbMetrics,
  trackInset,
} from './scrollbar.js'

describe('scrollbar geometry', () => {
  it('hides thumb when content fits viewport', () => {
    expect(thumbMetrics({ scrollTop: 0, viewport: 600, content: 600, track: 500 })).toEqual({
      visible: false,
      length: 0,
      offset: 0,
    })
  })

  it('distinguishes framed desktop column from full-bleed phone', () => {
    expect(isFramed(390, 390)).toBe(false)
    expect(isFramed(1024, 752)).toBe(true)
    expect(rightInset(390, 390)).toBe(SCROLLBAR.inset)
    expect(trackInset(1024, 752)).toBe(SCROLLBAR.frameEdgeInset)
  })

  it('detects mouse proximity and maps drag offset without jumping', () => {
    expect(isNearPageThumb({ x: 380, y: 200, viewportWidth: 390, viewportHeight: 800 })).toBe(true)
    expect(
      dragScrollTop({ startOffset: 50, deltaY: 50, viewport: 400, content: 1200, track: 300, length: 100 }),
    ).toBe(400)
  })

  it('computes inner dropdown list thumb metrics', () => {
    const m = listThumbMetrics({ scrollTop: 0, clientHeight: 200, scrollHeight: 600 })
    expect(m.visible).toBe(true)
    expect(m.offset).toBe(4)
  })
})
