// Theme choice rules: pure, no DOM and no storage access.
import { APP_CONFIG } from '../config/app.js'

export const THEMES = ['light', 'dark']
export const THEME_KEY = `${APP_CONFIG.storagePrefix}-theme`

export function isTheme(value) {
  return THEMES.includes(value)
}

export function systemTheme(prefersDark) {
  return prefersDark ? 'dark' : 'light'
}

export function themeState({ stored = null, system = 'light' } = {}) {
  if (isTheme(stored)) return { value: stored, source: 'user' }
  return { value: isTheme(system) ? system : 'light', source: 'system' }
}

export function nextTheme(value) {
  return value === 'dark' ? 'light' : 'dark'
}
