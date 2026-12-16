// Motion preference helper and WAAPI paging settle animation.
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export const SETTLE_MS = 190
export const SETTLE_EASE = 'cubic-bezier(0.4, 0.3, 0.5, 1)'

export function slideRow(row, fromPx, onfinish) {
  const animation = row.animate(
    [
      { transform: `translateX(${fromPx}px)` },
      { transform: 'translateX(0px)' },
    ],
    { duration: SETTLE_MS, easing: SETTLE_EASE },
  )
  animation.onfinish = () => {
    animation.onfinish = null
    onfinish?.()
  }
  return animation
}
