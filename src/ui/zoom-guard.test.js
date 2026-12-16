import { describe, expect, it } from 'vitest'
import { isMobileDevice } from './zoom-guard.js'

describe('zoom guard detection', () => {
  it('identifies mobile environments without blocking desktop browsers', () => {
    expect(isMobileDevice({ coarseHoverNone: true })).toBe(true)
    expect(isMobileDevice({ userAgentDataMobile: true })).toBe(true)
    expect(isMobileDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' })).toBe(true)
    expect(isMobileDevice({ coarseHoverNone: false, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' })).toBe(false)
  })
})
