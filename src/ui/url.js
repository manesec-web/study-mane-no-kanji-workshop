// Pure URL query helpers for deep-linking individual kanji pages.

export function readKanjiIdFromSearch(search) {
  if (typeof search !== 'string' || search.trim() === '') return null
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const raw = params.get('kanji') ?? params.get('k')
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed === '' ? null : trimmed
}

export function buildKanjiUrl(currentHref, kanjiId) {
  if (typeof currentHref !== 'string' || currentHref === '') return ''
  try {
    const url = new URL(currentHref, 'https://example.invalid')
    url.searchParams.delete('k')
    if (kanjiId) {
      url.searchParams.set('kanji', String(kanjiId))
    } else {
      url.searchParams.delete('kanji')
    }
    if (currentHref.startsWith('http://') || currentHref.startsWith('https://')) {
      return url.toString()
    }
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    const base = currentHref.split('?')[0].split('#')[0]
    return kanjiId ? `${base}?kanji=${encodeURIComponent(kanjiId)}` : base
  }
}
