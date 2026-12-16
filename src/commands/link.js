import { CommandError } from '../engine/errors.js'
import { buildKanjiUrl } from '../ui/url.js'

function defaultCopy(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text)
  }
  return Promise.resolve()
}

export function specs({
  copyText = defaultCopy,
  getUrl = () => (typeof window !== 'undefined' ? window.location.href : ''),
} = {}) {
  return [
    {
      id: 'link.copy',
      async run(session, params = {}) {
        const kanjiId = params?.kanjiId ?? session.currentKanjiId
        const url = buildKanjiUrl(getUrl(), kanjiId)
        try {
          await copyText(url)
          session.lastCopiedUrl = url
          return { url }
        } catch (error) {
          throw new CommandError(
            'command-failed',
            error instanceof Error ? error.message : String(error),
          )
        }
      },
    },
  ]
}
