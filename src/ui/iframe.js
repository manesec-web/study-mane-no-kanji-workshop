export function isInIframe(view = globalThis.window) {
  if (!view) return false
  try {
    const selfRef = view.self ?? view
    return Boolean(view.top) && selfRef !== view.top
  } catch {
    return true
  }
}
