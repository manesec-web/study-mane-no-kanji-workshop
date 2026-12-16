import { describe, expect, it } from 'vitest'
import { createScrollGuard } from './scroll-guard.js'

function fakeDoc() {
  const listeners = new Map()
  const root = { scrollTop: 0, clientHeight: 600, scrollHeight: 1200 }
  return {
    body: {},
    documentElement: root,
    scrollingElement: root,
    addEventListener(name, fn) {
      listeners.set(name, fn)
    },
    removeEventListener(name) {
      listeners.delete(name)
    },
    emit(name, event) {
      listeners.get(name)?.(event)
    },
  }
}

describe('scroll guard', () => {
  it('blocks overscroll upward pull at top boundary without locking downward scroll', () => {
    const doc = fakeDoc()
    const guard = createScrollGuard({ document: doc, view: { innerHeight: 600 } })
    guard.attach()

    let prevented = false
    doc.emit('touchstart', { touches: [{ clientX: 100, clientY: 100 }], target: doc.body })
    doc.emit('touchmove', {
      touches: [{ clientX: 100, clientY: 120 }],
      cancelable: true,
      preventDefault() {
        prevented = true
      },
    })
    expect(prevented).toBe(true)

    prevented = false
    doc.emit('touchstart', { touches: [{ clientX: 100, clientY: 200 }], target: doc.body })
    doc.emit('touchmove', {
      touches: [{ clientX: 100, clientY: 160 }],
      cancelable: true,
      preventDefault() {
        prevented = true
      },
    })
    expect(prevented).toBe(false)
    guard.detach()
  })
})
