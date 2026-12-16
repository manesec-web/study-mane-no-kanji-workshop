import { nextTheme } from '../ui/theme.js'

export function specs({ themeStorage } = {}) {
  return [
    {
      id: 'theme.toggle',
      run(session) {
        const next = nextTheme(session.theme?.value)
        session.theme = { value: next, source: 'user' }
        themeStorage?.save(next)
        return { value: next }
      },
    },
  ]
}
