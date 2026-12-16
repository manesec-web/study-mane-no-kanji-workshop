import { THEME_KEY, isTheme } from '../ui/theme.js'

// localStorage-backed theme choice. Missing or unknown values fall back to
// OS preference; storage failures are non-fatal.
export function createThemeStorage({ storage = globalThis.localStorage } = {}) {
  function load() {
    if (!storage) return null
    try {
      const raw = storage.getItem(THEME_KEY)
      return isTheme(raw) ? raw : null
    } catch {
      return null
    }
  }

  function save(value) {
    if (!storage || !isTheme(value)) return false
    try {
      storage.setItem(THEME_KEY, value)
      return true
    } catch {
      return false
    }
  }

  return { key: THEME_KEY, load, save }
}
