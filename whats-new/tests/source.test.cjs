'use strict'
// Checks on the UI source that need no browser: every message key the runtime
// and settings use exists in translations/default.ts, and the accessibility
// pieces from the Esri check (December 2026) stay in place.
// Run from the widget folder:   node --test "tests/*.test.cjs"
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs, readText } = require('./helpers/load.cjs')

function keysUsed (source) {
  const keys = new Set()
  const rx = /(?:\bt|__t|__tc\([^,()]*?,\s*)\(\s*['"]([A-Za-z_][\w]*)['"]|__tc\([^,()]*,\s*['"]([A-Za-z_][\w]*)['"]/g
  let m
  while ((m = rx.exec(source))) keys.add(m[1] || m[2])
  return keys
}

for (const part of ['runtime', 'setting']) {
  test(`every ${part} message key is in ${part}/translations/default.ts`, () => {
    const messages = loadTs(`${part}/translations/default.ts`).default
    const src = readText(`src/${part}/${part === 'runtime' ? 'widget' : 'setting'}.tsx`)
    const used = keysUsed(src)
    assert.ok(used.size > 3, 'found the keys')
    for (const k of used) assert.ok(k in messages, `missing ${part} key: ${k}`)
  })
}

test('new notifications are announced in a polite live region', () => {
  const src = readText('src/runtime/widget.tsx')
  assert.match(src, /role="status" aria-live="polite"[\s\S]{0,120}hasUnseen \? ariaLabel : ''/)
})

test('the feed Test result is announced and its errors are translated', () => {
  const src = readText('src/setting/setting.tsx')
  assert.match(src, /role="status" aria-live="polite"/)
  for (const k of ['feedErrTimeout', 'feedErrNetwork', 'feedErrNotShared', 'feedErrHttp', 'feedErrService']) {
    assert.ok(src.includes(`'${k}'`), k)
  }
  assert.ok(!/feedTestFailed', \{ value: String\(/.test(src), 'raw error text no longer shown')
})

test('feed checks are cancelled on a new check and on unmount', () => {
  const src = readText('src/runtime/widget.tsx')
  assert.match(src, /if \(inFlight\) inFlight\.abort\(\)/)
  assert.match(src, /fetchFeedRows\(feedUrl, controller \? controller\.signal : undefined\)/)
  assert.match(src, /cancelled \|\| isAbortError\(e\)/)
})

test('muted text uses the Calcite muted color, not #888 or #666', () => {
  const src = readText('src/runtime/widget.tsx')
  assert.ok(!/#888|'#666'/.test(src))
})

test('manifest, package and package-lock agree on the version', () => {
  const v = JSON.parse(readText('manifest.json')).version
  assert.equal(JSON.parse(readText('package.json')).version, v)
  const lock = JSON.parse(readText('package-lock.json'))
  assert.equal(lock.version, v)
  assert.equal(lock.packages[''].version, v)
})
