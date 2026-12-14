// Session storage regression suite.
//
// Proves that bearer tokens are no longer stored in localStorage, that
// legacy token keys are cleared on load, and that the API client sends
// the httpOnly refresh cookie instead of reading a stored token.
//
// Usage: npm run test:tokens

import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)

class FakeStorage {
  constructor(entries = {}) {
    this.entries = new Map(Object.entries(entries))
  }

  getItem(key) {
    return this.entries.has(key) ? this.entries.get(key) : null
  }

  setItem(key, value) {
    this.entries.set(key, String(value))
  }

  removeItem(key) {
    this.entries.delete(key)
  }

  keys() {
    return [...this.entries.keys()].sort()
  }
}

const storage = new FakeStorage({
  rayern_access_token: 'legacy-access',
  rayern_refresh_token: 'legacy-refresh',
  klientbond_access_token: 'old-access',
  klientbond_refresh_token: 'old-refresh',
  klientbond_user: JSON.stringify({ id: '1', firstName: 'Old' }),
})

globalThis.localStorage = storage

const { USER_KEY, clearStoredTokens, migrateLegacySessionKeys } =
  await import('../src/utils/sessionKeys.js')

let passed = 0
const failures = []

async function check(label, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ok   ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`  FAIL ${label}\n       ${error.message}`)
  }
}

await check('legacy access and refresh tokens are cleared on load', () => {
  migrateLegacySessionKeys()

  assert.equal(storage.getItem('rayern_access_token'), null)
  assert.equal(storage.getItem('rayern_refresh_token'), null)
  assert.equal(storage.getItem('klientbond_access_token'), null)
  assert.equal(storage.getItem('klientbond_refresh_token'), null)
})

await check('the non-secret user profile is preserved and rebranded', () => {
  assert.deepEqual(JSON.parse(storage.getItem(USER_KEY)), {
    id: '1',
    firstName: 'Old',
  })
  assert.equal(storage.getItem('klientbond_user'), null)
})

await check('clearStoredTokens leaves the user profile alone', () => {
  storage.setItem('rayern_access_token', 'leftover')

  clearStoredTokens()

  assert.equal(storage.getItem('rayern_access_token'), null)
  assert.ok(storage.getItem(USER_KEY))
})

await check('the API client stores no token in localStorage', () => {
  const source = fs.readFileSync(
    path.join(root, 'src/api/apiClient.js'),
    'utf8',
  )

  assert.equal(
    /localStorage\.setItem\(\s*(ACCESS_TOKEN_KEY|REFRESH_TOKEN_KEY)/.test(
      source,
    ),
    false,
  )
  assert.equal(source.includes('ACCESS_TOKEN_KEY'), false)
  assert.equal(source.includes("credentials: 'include'"), true)
})

await check('the auth context never persists a bearer token', () => {
  const source = fs.readFileSync(
    path.join(root, 'src/context/authContext.jsx'),
    'utf8',
  )

  assert.equal(source.includes('refreshToken'), false)
  assert.equal(source.includes('ACCESS_TOKEN_KEY'), false)
  assert.equal(
    /localStorage\.setItem\(\s*['"]rayern_(access|refresh)_token/.test(
      source,
    ),
    false,
  )
})

console.log(
  `\nToken storage: ${passed} passed, ${failures.length} failed`,
)

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(` - ${failure}`)
  }

  process.exitCode = 1
}
