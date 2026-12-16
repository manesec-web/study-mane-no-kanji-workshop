import { describe, expect, it } from 'vitest'
import { createThemeStorage } from './theme.js'

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  }
}

describe('theme storage', () => {
  it('loads null on empty or unknown values and saves valid themes', () => {
    const storage = memoryStorage()
    const adapter = createThemeStorage({ storage })
    expect(adapter.load()).toBeNull()
    storage.setItem(adapter.key, 'invalid')
    expect(adapter.load()).toBeNull()
    expect(adapter.save('dark')).toBe(true)
    expect(adapter.load()).toBe('dark')
  })
})
