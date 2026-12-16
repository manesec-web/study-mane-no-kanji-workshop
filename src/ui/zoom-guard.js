export const MOBILE_MEDIA_QUERY = '(hover: none) and (pointer: coarse)'

const MOBILE_UA_RE =
  /Android.*Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini/i

export function isMobileDevice({
  coarseHoverNone,
  userAgentDataMobile,
  userAgent,
} = {}) {
  if (userAgentDataMobile === true) return true
  if (coarseHoverNone === true) return true
  if (typeof userAgent === 'string' && MOBILE_UA_RE.test(userAgent)) return true
  return false
}

export function detectMobile(view = globalThis.window) {
  if (!view) return false
  let coarseHoverNone = false
  if (typeof view.matchMedia === 'function') {
    try {
      coarseHoverNone = view.matchMedia(MOBILE_MEDIA_QUERY).matches
    } catch {
      coarseHoverNone = false
    }
  }
  const nav = view.navigator
  return isMobileDevice({
    coarseHoverNone,
    userAgentDataMobile: nav?.userAgentData?.mobile,
    userAgent: nav?.userAgent,
  })
}

export function createZoomGuard({
  document: doc = globalThis.document,
  view = globalThis.window,
} = {}) {
  let attached = false

  function preventIfMobile(event) {
    if (event.cancelable !== false && detectMobile(view)) {
      event.preventDefault()
    }
  }

  function onTouchMove(event) {
    if ((event.touches?.length ?? 0) > 1) {
      preventIfMobile(event)
    }
  }

  function attach() {
    if (attached || !doc?.addEventListener) return
    doc.addEventListener('gesturestart', preventIfMobile, { passive: false })
    doc.addEventListener('gesturechange', preventIfMobile, { passive: false })
    doc.addEventListener('touchmove', onTouchMove, { passive: false })
    attached = true
  }

  function detach() {
    if (!attached) return
    doc.removeEventListener('gesturestart', preventIfMobile)
    doc.removeEventListener('gesturechange', preventIfMobile)
    doc.removeEventListener('touchmove', onTouchMove)
    attached = false
  }

  return { attach, detach }
}
