import { describe, expect, it } from 'vitest'
import { isTheme, nextTheme, systemTheme, themeState } from './theme.js'

describe('theme rules', () => {
  it('recognizes only light and dark', () => {
    expect(isTheme('light')).toBe(true)
    expect(isTheme('dark')).toBe(true)
    expect(isTheme('blue')).toBe(false)
  })

  it('prefers stored user choice over system preference', () => {
    expect(themeState({ stored: 'light', system: 'dark' })).toEqual({
      value: 'light',
      source: 'user',
    })
    expect(themeState({ stored: null, system: systemTheme(true) })).toEqual({
      value: 'dark',
      source: 'system',
    })
  })

  it('toggles between light and dark', () => {
    expect(nextTheme('light')).toBe('dark')
    expect(nextTheme('dark')).toBe('light')
  })
})
