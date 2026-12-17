// Session state. Plain data only; commands perform all transitions.

export const SCREENS = ['loading', 'home', 'learn', 'kanji', 'practice']

export function createSession() {
  return {
    screen: 'loading',
    boot: {
      checked: 0,
      total: 0,
      done: false,
      error: null,
      running: false,
    },
    theme: { value: 'light', source: 'system' },
    kanjiList: [],
    kanjiBlocks: {},
    kanjiStrokes: {},
    kanjiDetailLoading: false,
    kanjiDetailError: null,
    currentKanjiId: null,
    kanjiHistory: [],
    kanjiReturnScreen: 'learn',
    learn: {
      category: '',
      query: '',
      searchOpen: false,
      limit: 60,
      viewMode: 'list',
    },
    practice: {
      phase: 'setup',
      level: 'N5',
      count: 10,
      loading: false,
      error: null,
      questions: [],
      index: 0,
      answers: [],
      meta: null,
    },
    lastCopiedUrl: null,
  }
}
