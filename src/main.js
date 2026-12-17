import { createApp, watch } from 'vue'
import './styles/app.css'
import App from './App.vue'
import { registry } from './engine/registry.js'
import { allSpecs } from './commands/index.js'
import { createStore } from './ui/store.js'
import { bootstrap } from './ui/bootstrap.js'
import { createThemeStorage } from './storage/theme.js'
import { createScrollGuard } from './ui/scroll-guard.js'
import { createZoomGuard } from './ui/zoom-guard.js'
import { systemTheme, themeState } from './ui/theme.js'
import { applyTheme, watchSystemTheme } from './ui/theme-root.js'
import { buildKanjiUrl, readKanjiIdFromSearch } from './ui/url.js'
import { GTM_ID, GA4_ID } from './config/analytics.js'
import { createGtm } from './analytics/gtm.js'

const themeStorage = createThemeStorage()

registry.registerAll(allSpecs({ themeStorage }))

const store = createStore(registry, { themeStorage })

// Resolve initial theme before first mount: stored choice wins over OS preference.
const systemQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null
const theme = themeState({
  stored: themeStorage.load(),
  system: systemTheme(systemQuery?.matches ?? false),
})
store.session.theme = theme
applyTheme(document.documentElement, theme.value)

watch(
  () => store.session.theme.value,
  (value) => applyTheme(document.documentElement, value),
)

const stopWatchingSystem = watchSystemTheme(systemQuery, (value) => {
  if (store.session.theme.source !== 'system') return
  store.session.theme = { value, source: 'system' }
})

// Sync URL ?kanji=<id> with active kanji page without adding history noise.
watch(
  () => [store.session.screen, store.session.currentKanjiId],
  ([screen, kanjiId]) => {
    if (typeof window === 'undefined' || !window.history?.replaceState) return
    const nextUrl =
      screen === 'kanji' && kanjiId
        ? buildKanjiUrl(window.location.href, kanjiId)
        : buildKanjiUrl(window.location.href, null)
    if (nextUrl && nextUrl !== window.location.href) {
      window.history.replaceState(null, '', nextUrl)
    }
  },
)

// Analytics (disabled when GTM_ID / GA4_ID are empty or running on localhost).
const gtm = createGtm()
gtm.load(GTM_ID)
gtm.loadTag(GA4_ID)
watch(
  () => store.session.screen,
  (screen) => gtm.screen(screen),
  { immediate: true },
)

const app = createApp(App).provide('store', store)
const scrollGuard = createScrollGuard()
scrollGuard.attach()
const zoomGuard = createZoomGuard()
zoomGuard.attach()
app.mount('#app')

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    zoomGuard.detach()
    scrollGuard.detach()
    stopWatchingSystem()
    app.unmount()
  })
}

const initialKanjiId =
  typeof window !== 'undefined' ? readKanjiIdFromSearch(window.location.search) : null
bootstrap(store, { initialKanjiId })
