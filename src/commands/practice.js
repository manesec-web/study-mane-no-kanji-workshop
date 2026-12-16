import { CommandError } from '../engine/errors.js'
import {
  PRACTICE_COUNTS,
  PRACTICE_LEVELS,
  buildPracticeQuiz,
  buildRetryWrongQuiz,
  summarizePracticeResult,
} from '../study/practice.js'
import { loadVocabByLevel, loadVocabMeta } from '../study/vocab-source.js'

export function specs({
  loadVocabFn = loadVocabByLevel,
  loadVocabMetaFn = loadVocabMeta,
} = {}) {
  return [
    {
      id: 'practice.meta',
      async run(session) {
        const meta = await loadVocabMetaFn()
        session.practice.meta = meta
        return { ...meta }
      },
    },
    {
      id: 'practice.config',
      run(session, params = {}) {
        const practice = session.practice
        if ('level' in params) {
          const nextLevel = String(params.level ?? '').trim().toUpperCase()
          if (!PRACTICE_LEVELS.includes(nextLevel)) {
            throw new CommandError('invalid-params', `Invalid practice level: ${params.level}`)
          }
          practice.level = nextLevel
        }
        if ('count' in params) {
          const nextCount = Number(params.count)
          if (!PRACTICE_COUNTS.includes(nextCount)) {
            throw new CommandError('invalid-params', `Invalid practice count: ${params.count}`)
          }
          practice.count = nextCount
        }
        practice.error = null
        return { level: practice.level, count: practice.count }
      },
    },
    {
      id: 'practice.start',
      async run(session, params = {}) {
        const practice = session.practice
        if (params && 'level' in params) {
          const nextLevel = String(params.level ?? '').trim().toUpperCase()
          if (!PRACTICE_LEVELS.includes(nextLevel)) {
            throw new CommandError('invalid-params', `Invalid practice level: ${params.level}`)
          }
          practice.level = nextLevel
        }
        if (params && 'count' in params) {
          const nextCount = Number(params.count)
          if (!PRACTICE_COUNTS.includes(nextCount)) {
            throw new CommandError('invalid-params', `Invalid practice count: ${params.count}`)
          }
          practice.count = nextCount
        }

        practice.loading = true
        practice.error = null
        try {
          const pool = await loadVocabFn(practice.level)
          const questions = buildPracticeQuiz({
            pool,
            count: practice.count,
            kanjiList: session.kanjiList,
          })
          if (questions.length === 0) {
            throw new CommandError('empty-pool', '目前沒有可用的詞彙題庫')
          }
          practice.questions = questions
          practice.index = 0
          practice.answers = []
          practice.phase = 'quiz'
          return { level: practice.level, total: questions.length }
        } catch (error) {
          if (error instanceof CommandError) {
            practice.error = { message: error.message }
            throw error
          }
          const message = error instanceof Error ? error.message : String(error)
          practice.error = { message }
          throw new CommandError('load-failed', message)
        } finally {
          practice.loading = false
        }
      },
    },
    {
      id: 'practice.answer',
      params: ['choiceIndex'],
      run(session, { choiceIndex }) {
        const practice = session.practice
        if (practice.phase !== 'quiz') {
          throw new CommandError('command-disabled', 'Practice is not active')
        }
        const idx = practice.index
        const q = practice.questions[idx]
        if (!q) {
          throw new CommandError('invalid-state', 'Question not found')
        }
        if (Number.isInteger(practice.answers[idx])) {
          throw new CommandError('command-disabled', 'Question already answered')
        }
        const choice = Number(choiceIndex)
        if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) {
          throw new CommandError('invalid-params', `Invalid choiceIndex: ${choiceIndex}`)
        }
        practice.answers[idx] = choice
        return {
          index: idx,
          choiceIndex: choice,
          correctIndex: q.correctIndex,
          correct: choice === q.correctIndex,
        }
      },
    },
    {
      id: 'practice.next',
      enabled: (session) =>
        session.practice.phase === 'quiz' &&
        Number.isInteger(session.practice.answers[session.practice.index]),
      run(session) {
        const practice = session.practice
        if (practice.phase !== 'quiz') {
          throw new CommandError('command-disabled', 'Practice is not active')
        }
        if (!Number.isInteger(practice.answers[practice.index])) {
          throw new CommandError('command-disabled', 'Answer current question first')
        }
        if (practice.index + 1 < practice.questions.length) {
          practice.index += 1
          return { phase: practice.phase, index: practice.index }
        }
        practice.phase = 'result'
        return {
          phase: practice.phase,
          ...summarizePracticeResult(practice.questions, practice.answers),
        }
      },
    },
    {
      id: 'practice.retryWrong',
      async run(session) {
        const practice = session.practice
        const summary = summarizePracticeResult(practice.questions, practice.answers)
        if (summary.wrong === 0) {
          throw new CommandError('command-disabled', 'No wrong answers to retry')
        }
        practice.loading = true
        practice.error = null
        try {
          const pool = await loadVocabFn(practice.level)
          const retryQuestions = buildRetryWrongQuiz(
            practice.questions,
            practice.answers,
            pool,
            session.kanjiList,
          )
          if (retryQuestions.length === 0) {
            throw new CommandError('command-disabled', 'No wrong answers to retry')
          }
          practice.questions = retryQuestions
          practice.index = 0
          practice.answers = []
          practice.phase = 'quiz'
          return { total: retryQuestions.length }
        } finally {
          practice.loading = false
        }
      },
    },
    {
      id: 'practice.reset',
      run(session) {
        const practice = session.practice
        practice.phase = 'setup'
        practice.questions = []
        practice.index = 0
        practice.answers = []
        practice.error = null
        return { phase: practice.phase }
      },
    },
  ]
}
