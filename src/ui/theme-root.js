// Applies the resolved theme to the document root and follows OS preference
// until the user explicitly chooses a theme.

export function applyTheme(root, value) {
  if (!root || !root.dataset) return false
  root.dataset.theme = value
  return true
}

export function watchSystemTheme(media, onChange) {
  if (!media || typeof media.addEventListener !== 'function') return () => {}
  const listener = (event) => onChange(event.matches ? 'dark' : 'light')
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
