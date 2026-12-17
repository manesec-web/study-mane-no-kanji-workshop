// Google Analytics adapter: GTM container + gtag.js screen views.
import {
  isLocalAnalyticsHost,
  normalizeContainerId,
  normalizeMeasurementId,
  pageViewPayload,
} from './page-view.js'

export const GTM_SCRIPT_URL = 'https://www.googletagmanager.com/gtm.js?id='
export const GTAG_SCRIPT_URL = 'https://www.googletagmanager.com/gtag/js?id='

export function createGtm({ window: win = globalThis.window, document: doc = globalThis.document } = {}) {
  const loaded = new Set()
  const tags = new Set()
  let landed = false

  function isDisabledHost() {
    const loc = win?.location
    if (!loc) return false
    if (typeof loc.protocol === 'string' && loc.protocol.toLowerCase() === 'file:') {
      return true
    }
    if (typeof loc.hostname === 'string' && loc.hostname !== '') {
      return isLocalAnalyticsHost(loc.hostname)
    }
    return isLocalAnalyticsHost(loc.href)
  }

  function dataLayer() {
    if (!win) return null
    if (!win.dataLayer) win.dataLayer = []
    return win.dataLayer
  }

  function push(entry) {
    const layer = dataLayer()
    if (!layer) return false
    layer.push(entry)
    return true
  }

  function load(containerId) {
    if (isDisabledHost()) return false
    const id = normalizeContainerId(containerId)
    if (!id || !doc || !doc.head) return false
    if (loaded.has(id)) return false
    loaded.add(id)
    push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    const script = doc.createElement('script')
    script.async = true
    script.src = GTM_SCRIPT_URL + encodeURIComponent(id)
    script.setAttribute('data-gtm-id', id)
    doc.head.appendChild(script)
    return true
  }

  function loadTag(measurementId) {
    if (isDisabledHost()) return false
    const id = normalizeMeasurementId(measurementId)
    if (!id) return false
    const layer = dataLayer()
    if (!layer || !doc || !doc.head) return false
    if (typeof win.gtag !== 'function') {
      win.gtag = function gtag() {
        layer.push(arguments)
      }
    }
    if (tags.has(id)) return false
    tags.add(id)
    win.gtag('js', new Date())
    win.gtag('config', id, { send_page_view: false })
    const script = doc.createElement('script')
    script.async = true
    script.src = GTAG_SCRIPT_URL + encodeURIComponent(id)
    script.setAttribute('data-gtag-id', id)
    doc.head.appendChild(script)
    return true
  }

  function screen(screenName) {
    if (isDisabledHost()) return false
    const href = win?.location?.href ?? ''
    const payload = pageViewPayload(screenName, href)
    push(payload)
    if (tags.size === 0) return false
    if (screenName === 'loading') return false
    if (screenName === 'home' && !landed) {
      landed = true
      return false
    }
    landed = true
    win.gtag('event', 'page_view', {
      screen_name: payload.screen_name,
      page_title: payload.page_title,
      page_location: payload.page_location,
    })
    return true
  }

  return { load, loadTag, screen, push, loaded, tags }
}
