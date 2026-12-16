import { CommandError } from '../engine/errors.js'
import { SCREENS } from '../engine/session.js'

export function specs() {
  return [
    {
      id: 'nav.go',
      params: ['screen'],
      run(session, { screen }) {
        if (!SCREENS.includes(screen)) {
          throw new CommandError('invalid-params', `Unknown screen: ${screen}`)
        }
        if (screen !== 'kanji') {
          session.kanjiHistory = []
        }
        session.screen = screen
        return { screen: session.screen }
      },
    },
  ]
}
