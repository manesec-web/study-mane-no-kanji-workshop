import { describe, expect, it } from 'vitest'
import { createRegistry } from './registry.js'
import { CommandError } from './errors.js'
import { createSession } from './session.js'

describe('command registry', () => {
  it('returns ok: false on unknown command without throwing', () => {
    const reg = createRegistry()
    const res = reg.dispatch(createSession(), 'does.not.exist')
    expect(res.ok).toBe(false)
    expect(res.error.code).toBe('unknown-command')
  })

  it('validates required params and enabled guard', () => {
    const reg = createRegistry()
    let ran = false
    reg.register({
      id: 'demo.run',
      params: ['count'],
      enabled: (session) => session.boot.checked > 0,
      run(session, { count }) {
        ran = true
        return { count }
      },
    })

    const session = createSession()
    expect(reg.dispatch(session, 'demo.run', {}).error.code).toBe('missing-param')
    expect(reg.dispatch(session, 'demo.run', { count: 1 }).error.code).toBe('command-disabled')
    expect(ran).toBe(false)

    session.boot.checked = 1
    const ok = reg.dispatch(session, 'demo.run', { count: 2 })
    expect(ok).toEqual({ ok: true, result: { count: 2 } })
  })

  it('preserves CommandError code in failure envelope', () => {
    const reg = createRegistry()
    reg.register({
      id: 'demo.fail',
      run() {
        throw new CommandError('custom-code', 'bad input', { field: 'x' })
      },
    })
    const res = reg.dispatch(createSession(), 'demo.fail')
    expect(res).toEqual({
      ok: false,
      error: { code: 'custom-code', message: 'bad input', details: { field: 'x' } },
    })
  })
})
