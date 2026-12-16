// Custom page and dropdown scrollbar geometry. Pure: no DOM, no timers.
export const SCROLLBAR = {
  width: 4,
  inset: 3,
  edgeInset: 16,
  frameInset: 8,
  frameEdgeInset: 32,
  minThumb: 28,
  fadeDelay: 1000,
  fadeMs: 160,
  proximity: 24,
  hitX: 8,
  hitY: 6,
}

export function scrollTopForThumbOffset({
  offset = 0,
  viewport = 0,
  content = 0,
  track = 0,
  length = 0,
} = {}) {
  const maxScroll = Math.max(0, content - viewport)
  const travel = Math.max(0, track - length)
  if (!(maxScroll > 0) || !(travel > 0)) return 0
  const clamped = Math.min(travel, Math.max(0, offset))
  return (clamped / travel) * maxScroll
}

export function dragScrollTop({ startOffset = 0, deltaY = 0, ...geometry } = {}) {
  return scrollTopForThumbOffset({ ...geometry, offset: startOffset + deltaY })
}

export function isNearPageThumb({
  x = 0,
  y = 0,
  viewportWidth = 0,
  viewportHeight = 0,
  right = SCROLLBAR.inset,
  edgeInset = SCROLLBAR.edgeInset,
  proximity = SCROLLBAR.proximity,
} = {}) {
  if (!(viewportWidth > 0) || !(viewportHeight > 0)) return false
  const thumbRight = viewportWidth - right
  const thumbLeft = thumbRight - SCROLLBAR.width
  return (
    x >= thumbLeft - proximity &&
    x <= thumbRight + proximity &&
    y >= edgeInset - proximity &&
    y <= viewportHeight - edgeInset + proximity
  )
}

export function trackHeight(viewportHeight, edgeInset = SCROLLBAR.edgeInset) {
  if (!(viewportHeight > 0)) return 0
  return Math.max(0, viewportHeight - edgeInset * 2)
}

export function thumbMetrics({
  scrollTop = 0,
  viewport = 0,
  content = 0,
  track = 0,
  minThumb = SCROLLBAR.minThumb,
} = {}) {
  if (track <= 0 || viewport <= 0 || content <= viewport + 1) {
    return { visible: false, length: 0, offset: 0 }
  }
  const share = viewport / content
  const floor = Math.min(minThumb, track)
  const length = Math.min(track, Math.max(floor, track * share))
  const maxScroll = content - viewport
  const travel = track - length
  const progress = maxScroll > 0 ? scrollTop / maxScroll : 0
  const offset = Math.min(travel, Math.max(0, travel * progress))
  return {
    visible: true,
    length: Math.round(length * 100) / 100,
    offset: Math.round(offset * 100) / 100,
  }
}

export const LIST_SCROLLBAR = {
  width: 4,
  inset: 4,
  minThumb: 24,
  fadeDelay: 2000,
  fadeMs: 160,
}

export function listThumbMetrics({
  scrollTop = 0,
  clientHeight = 0,
  scrollHeight = 0,
  inset = LIST_SCROLLBAR.inset,
  minThumb = LIST_SCROLLBAR.minThumb,
} = {}) {
  const track = Math.max(0, clientHeight - inset * 2)
  const metrics = thumbMetrics({ scrollTop, viewport: clientHeight, content: scrollHeight, track, minThumb })
  return {
    visible: metrics.visible,
    length: metrics.length,
    offset: metrics.visible ? metrics.offset + inset : 0,
    track,
  }
}

export function isFramed(viewportWidth = 0, columnRight = 0) {
  if (!(viewportWidth > 0)) return false
  const edge = columnRight > 0 ? Math.min(columnRight, viewportWidth) : viewportWidth
  return Math.max(0, viewportWidth - edge) > 0
}

export function rightInset(viewportWidth = 0, columnRight = 0, inset = SCROLLBAR.inset) {
  if (!(viewportWidth > 0)) return inset
  const edge = columnRight > 0 ? Math.min(columnRight, viewportWidth) : viewportWidth
  const margin = Math.max(0, viewportWidth - edge)
  const inside = margin > 0 ? SCROLLBAR.frameInset : inset
  return Math.round(margin + inside)
}

export function trackInset(viewportWidth = 0, columnRight = 0) {
  return isFramed(viewportWidth, columnRight) ? SCROLLBAR.frameEdgeInset : SCROLLBAR.edgeInset
}
