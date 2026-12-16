import { CommandError } from '../engine/errors.js'
import { loadKanji } from '../study/kanji-source.js'

export function specs({ loadKanjiFn = () => loadKanji() } = {}) {
  return [
    {
      id: 'app.boot',
      enabled: (session) => !session.boot.running,
      async run(session) {
        session.boot.running = true
        session.boot.error = null
        try {
          const kanjiList = await loadKanjiFn()
          if (!Array.isArray(kanjiList)) {
            throw new Error('Invalid kanji dataset')
          }
          session.kanjiList = kanjiList
          session.boot.total = kanjiList.length
          session.boot.checked = kanjiList.length
          session.boot.done = true
          return { total: session.boot.total }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          session.boot.done = false
          session.boot.error = { message }
          throw new CommandError('boot-failed', message)
        } finally {
          session.boot.running = false
        }
      },
    },
  ]
}
