import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isInIframe } from './iframe.js'

describe('isInIframe', () => {
  it('returns false when window is missing or has no top reference', () => {
    expect(isInIframe(undefined)).toBe(false)
    expect(isInIframe({})).toBe(false)
  })

  it('returns false when window is the top-level window', () => {
    const win = {}
    win.self = win
    win.top = win
    expect(isInIframe(win)).toBe(false)
  })

  it('returns true when embedded inside an iframe', () => {
    const parent = {}
    const win = { top: parent }
    win.self = win
    expect(isInIframe(win)).toBe(true)
    expect(isInIframe({ top: parent })).toBe(true)
  })

  it('returns true when accessing top throws for cross-origin frames', () => {
    const win = {
      get top() {
        throw new DOMException('Blocked a frame with origin')
      },
    }
    expect(isInIframe(win)).toBe(true)
  })
})

describe('HomeView portal icon', () => {
  it('swaps the top-right Grip icon to X inside an iframe while keeping the portal link', () => {
    const source = fs.readFileSync(new URL('../views/HomeView.vue', import.meta.url), 'utf8')
    expect(source).toMatch(/import\s*\{[^}]*\bGrip\b[^}]*\bX\b[^}]*\}\s*from\s*['"]lucide-vue-next['"]/)
    expect(source).toMatch(/<a\b[^>]*class="icon-button home-portal"[^>]*:href="APP_CONFIG\.portalUrl"/)
    expect(source).not.toMatch(/<a\b[^>]*home-portal[^>]*target="_blank"/)
    expect(source).toContain('<X v-if="inIframe" :size="22" aria-hidden="true" />')
    expect(source).toContain('<Grip v-else :size="22" aria-hidden="true" />')
  })
})
