// App startup coordinator: runs app.boot and opens requested kanji or home.
export async function bootstrap(store, { initialKanjiId = null } = {}) {
  const res = await store.send('app.boot')
  if (!res.ok) return res
  if (initialKanjiId) {
    const opened = await store.send('kanji.open', { id: initialKanjiId })
    if (opened.ok) return opened
  }
  return store.send('nav.go', { screen: 'home' })
}
