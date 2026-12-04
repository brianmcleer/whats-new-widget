'use strict'
// The notification feed: URL checks, which messages an app shows, the
// sanitizer's no-DOM fallback, and fetchFeedRows (cancel, timeout, errors).
// Run from the widget folder:   node --test "tests/*.test.cjs"
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadTs } = require('./helpers/load.cjs')

const feed = loadTs('shared/feed.ts')
const URL_OK = 'https://services.arcgis.com/abc/arcgis/rest/services/Notices/FeatureServer/0'
const NOW = Date.UTC(2026, 11, 4, 18)
const H = 3600e3

// ---- normalizeFeedUrl --------------------------------------------------------

test('normalizeFeedUrl accepts layer, service and query URLs over https', () => {
  assert.equal(feed.normalizeFeedUrl(URL_OK), URL_OK)
  assert.equal(feed.normalizeFeedUrl(URL_OK.replace(/\/0$/, '/')), URL_OK)
  assert.equal(feed.normalizeFeedUrl(URL_OK + '/query?where=1=1'), URL_OK)
  assert.equal(feed.normalizeFeedUrl('  ' + URL_OK + '  '), URL_OK)
})

test('normalizeFeedUrl rejects http, scripts and non-table URLs', () => {
  for (const bad of ['', null, 'http://x/FeatureServer/0', 'javascript:alert(1)', 'https://x/foo', 'https://x/FeatureServer/abc']) {
    assert.equal(feed.normalizeFeedUrl(bad), null, String(bad))
  }
})

// ---- selectMessages -----------------------------------------------------------

const ROWS = [
  { msg_id: 'a', title: 'New tool', body: 'plain', msg_type: 'whatsnew', active: 1 },
  { MSG_ID: 'b', TITLE: 'Upgrade', BODY: 'Down Dec 5', MSG_TYPE: 'Maintenance', POPUP: 1, START_TIME: NOW - H, END_TIME: NOW + H },
  { msg_id: 'c', title: 'future', body: 'x', start_time: NOW + H },
  { msg_id: 'd', title: 'expired', body: 'x', end_time: NOW - H },
  { msg_id: 'e', title: 'internal only', body: 'x', audience: 'internal' },
  { msg_id: 'f', title: 'external outage', body: 'x', audience: 'External', msg_type: 'outage' },
  { msg_id: 'g', title: 'utility only', body: 'x', apps: 'utility-map, pubsafety' },
  { msg_id: 'h', title: 'city tagged', body: 'x', apps: 'City-Map' },
  { msg_id: 'a', title: 'duplicate id', body: 'x' },
  { msg_id: '', title: 'no id', body: 'x' },
  { msg_id: 'i', title: '', body: '' }
]

test('an external app tagged city-map gets its messages, most urgent first', () => {
  const m = feed.selectMessages(ROWS, { audience: 'external', appTag: 'city-map' }, NOW)
  assert.deepEqual(m.map((x) => x.id), ['f', 'b', 'h', 'a'])
  assert.equal(m[1].type, 'maintenance')
  assert.equal(m[1].popup, true)
  assert.equal(feed.topType(m), 'outage')
})

test('an app with no audience or tag only gets messages meant for everyone', () => {
  assert.deepEqual(feed.selectMessages(ROWS, {}, NOW).map((x) => x.id), ['b', 'a'])
})

test('app tags match case-insensitively from a comma list', () => {
  const ids = feed.selectMessages(ROWS, { audience: 'internal', appTag: 'PUBSAFETY' }, NOW).map((x) => x.id).sort()
  assert.deepEqual(ids, ['a', 'b', 'e', 'g'])
})

test('rows outside their date window, without an id, or empty are left out', () => {
  const ids = feed.selectMessages(ROWS, { audience: 'internal', appTag: 'x' }, NOW).map((x) => x.id)
  for (const left of ['c', 'd', 'i']) assert.ok(!ids.includes(left), left)
  assert.equal(ids.filter((x) => x === 'a').length, 1)
})

test('an unknown message type is shown as info', () => {
  const m = feed.selectMessages([{ msg_id: 'z', title: 't', msg_type: 'party' }], {}, NOW)
  assert.equal(m[0].type, 'info')
  assert.equal(feed.topType([]), null)
})

// ---- sanitizeHtml (no DOM in Node: the safe fallback paths) -----------------

test('plain text is escaped and keeps its line breaks', () => {
  assert.equal(feed.sanitizeHtml('a < b\nc & d'), 'a &lt; b<br>c &amp; d')
  assert.equal(feed.sanitizeHtml(''), '')
})

test('markup with no DOMParser available falls back to escaped text, never raw HTML', () => {
  const out = feed.sanitizeHtml('<p onclick="x()">hi<script>alert(1)</script></p>')
  assert.ok(!/<script|<p /.test(out), out)
  assert.ok(out.includes('&lt;script&gt;'))
})

// ---- fetchFeedRows ----------------------------------------------------------

function withFetch (impl, fn) {
  const real = global.fetch
  global.fetch = impl
  return Promise.resolve().then(fn).finally(() => { global.fetch = real })
}
const jsonRes = (body, status = 200) => ({ ok: status < 400, status, json: async () => body })
const hangUntilAbort = (u, o) => new Promise((resolve, reject) => {
  o.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e) })
})

test('fetchFeedRows asks only for active rows and returns their attributes', () => withFetch(async (u, o) => {
  assert.match(u, /\/FeatureServer\/0\/query\?where=active%20%3D%201&outFields=\*&returnGeometry=false&f=json$/)
  assert.equal(o.credentials, 'omit')
  return jsonRes({ features: [{ attributes: { msg_id: 'a' } }, null] })
}, async () => {
  assert.deepEqual(await feed.fetchFeedRows(URL_OK), [{ msg_id: 'a' }, {}])
}))

test('a cancelled check rejects with an abort, not a failure', () => withFetch(hangUntilAbort, async () => {
  const c = new AbortController()
  const p = feed.fetchFeedRows(URL_OK, c.signal)
  c.abort()
  await assert.rejects(p, (e) => feed.isAbortError(e) && feed.feedErrorCode(e) === 'abort')
}))

test('an already cancelled check never sends a request', () => withFetch(() => { throw new Error('should not fetch') }, async () => {
  const c = new AbortController()
  c.abort()
  await assert.rejects(feed.fetchFeedRows(URL_OK, c.signal), (e) => feed.feedErrorCode(e) === 'abort')
}))

test('no answer in time is a timeout, not a cancel', () => withFetch(hangUntilAbort, async () => {
  const realSetTimeout = global.setTimeout
  global.setTimeout = (fn) => realSetTimeout(fn, 5)
  try {
    const c = new AbortController()
    await assert.rejects(feed.fetchFeedRows(URL_OK, c.signal), (e) => feed.feedErrorCode(e) === 'timeout' && !feed.isAbortError(e))
  } finally { global.setTimeout = realSetTimeout }
}))

test('errors carry a code the settings panel can translate', async () => {
  await assert.rejects(feed.fetchFeedRows('https://x/foo'), (e) => feed.feedErrorCode(e) === 'bad-url')
  await withFetch(async () => { throw new TypeError('Failed to fetch') }, () =>
    assert.rejects(feed.fetchFeedRows(URL_OK), (e) => feed.feedErrorCode(e) === 'network'))
  await withFetch(async () => jsonRes({}, 500), () =>
    assert.rejects(feed.fetchFeedRows(URL_OK), (e) => feed.feedErrorCode(e) === 'http' && e.detail === '500'))
  await withFetch(async () => jsonRes({ error: { code: 499, message: 'Token Required' } }), () =>
    assert.rejects(feed.fetchFeedRows(URL_OK), (e) => feed.feedErrorCode(e) === 'not-shared' && e.detail === '499'))
  await withFetch(async () => jsonRes({ error: { code: 400, message: 'Invalid query' } }), () =>
    assert.rejects(feed.fetchFeedRows(URL_OK), (e) => feed.feedErrorCode(e) === 'service' && e.detail === '400'))
  await withFetch(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad') } }), () =>
    assert.rejects(feed.fetchFeedRows(URL_OK), (e) => feed.feedErrorCode(e) === 'service'))
  assert.equal(feed.feedErrorCode(new Error('anything else')), 'network')
})
