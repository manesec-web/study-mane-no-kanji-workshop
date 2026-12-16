import { specs as bootSpecs } from './boot.js'
import { specs as navSpecs } from './nav.js'
import { specs as themeSpecs } from './theme.js'
import { specs as kanjiSpecs } from './kanji.js'
import { specs as linkSpecs } from './link.js'
import { specs as practiceSpecs } from './practice.js'

export function allSpecs(deps = {}) {
  return [
    ...bootSpecs(deps),
    ...navSpecs(deps),
    ...themeSpecs(deps),
    ...kanjiSpecs(deps),
    ...linkSpecs(deps),
    ...practiceSpecs(deps),
  ]
}
