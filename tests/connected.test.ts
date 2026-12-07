import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type IdentityPorts, StockFlowIdentity } from '../src/connected/auth.ts'
import { StockSyncInventoryRead, type VerifiedInventoryMapping } from '../src/connected/inventory.ts'
import { StockSyncInventoryClient } from '../src/connected/inventory-client.ts'
import { callbackFor, providers, readConnectedProfile } from '../src/connected/profile.ts'

const profile = readConnectedProfile({
  authOrigin: 'https://stockflow-synthetic.supabase.co',
  publishableKey: 'sb_publishable_fixture_only_123456',
  packageId: 'com.localportfolio.stockflow.connected',
  providers: [...providers],
  inventoryOrigin: 'https://stocksync.example.test',
  inventoryMaxAgeSeconds: 60,
})

function identityFixture() {
  const requests: { url: string; body: unknown; bearer: string | null }[] = []
  let refresh: string | null = null
  let now = 0
  let callback: string | null = `${callbackFor(profile)}?code=synthetic-code`
  let response = () => Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 60 })
  const browser: URL[] = []
  const ports: IdentityPorts = {
    pkce: async () => ({ verifier: 'synthetic-verifier', challenge: 'synthetic-challenge' }),
    authorize: async (url) => {
      browser.push(new URL(url))
      return callback
    },
    storage: {
      read: async () => refresh,
      save: async (token) => {
        refresh = token
      },
      clear: async () => {
        refresh = null
      },
    },
    request: async (url, init) => {
      requests.push({
        url: String(url),
        body: init?.body ? JSON.parse(String(init.body)) : null,
        bearer: new Headers(init?.headers).get('Authorization'),
      })
      return response()
    },
    now: () => now,
  }
  return {
    browser,
    requests,
    ports,
    setCallback: (next: string | null) => {
      callback = next
    },
    setResponse: (next: typeof response) => {
      response = next
    },
    stored: () => refresh,
    expire: () => {
      now += 61_000
    },
  }
}

test('connected profile requires an HTTPS Supabase origin, a publishable key and configured providers', () => {
  for (const patch of [
    { providers: [] },
    { providers: ['microsoft'] },
    { providers: ['google', 'google'] },
    { authOrigin: 'https://wrong.supabase.co@elsewhere.example' },
    { authOrigin: 'http://127.0.0.1:54321' },
    { publishableKey: 'sb_secret_fixture_only_123456' },
    { packageId: 'com.localportfolio.stockflow.dev' },
    { inventoryOrigin: 'http://inventory.example.test' },
    { inventoryOrigin: 'https://inventory.example.test/api/v1' },
    { inventoryOrigin: 'https://127.0.0.1:5864' },
    { inventoryOrigin: 'https://stocksync.example.test@otherwise.example' },
    { inventoryMaxAgeSeconds: 0 },
    { inventoryMaxAgeSeconds: 1.25 },
    { inventoryMaxAgeSeconds: 301 },
  ]) {
    assert.throws(() => readConnectedProfile({ ...profile, ...patch }), /Invalid StockFlow connected/)
  }
})

for (const provider of providers) {
  test(`${provider} uses the native callback, exchanges only a PKCE code and handles browser cancellation`, async () => {
    const f = identityFixture()
    const identity = new StockFlowIdentity(profile, f.ports)
    assert.equal(await identity.signIn(provider), 'session')
    const [first] = f.browser
    assert.equal(first?.origin, profile.authOrigin)
    assert.equal(first?.pathname, '/auth/v1/authorize')
    assert.equal(first?.searchParams.get('provider'), provider)
    assert.equal(first?.searchParams.get('redirect_to'), callbackFor(profile))
    assert.equal(first?.searchParams.get('code_challenge_method'), 's256')
    assert.equal(first?.searchParams.get('code_challenge'), 'synthetic-challenge')
    assert.equal(first?.searchParams.get('scopes'), provider === 'azure' ? 'email' : null)
    assert.deepEqual(f.requests[0]?.body, {
      auth_code: 'synthetic-code',
      code_verifier: 'synthetic-verifier',
    })
    assert.equal(f.requests[0]?.url, `${profile.authOrigin}/auth/v1/token?grant_type=pkce`)
    assert.equal(f.stored(), 'refresh')
    await identity.signOut()
    f.setCallback(null)
    assert.equal(await identity.signIn(provider), 'cancelled')
    assert.equal(f.requests.length, 2)
    assert.equal(f.stored(), null)
  })
}

test('denied enrollment, unconfigured provider and unexpected callbacks leave no stored session', async () => {
  const f = identityFixture()
  const identity = new StockFlowIdentity({ ...profile, providers: ['google'] }, f.ports)
  assert.equal(await identity.signIn('facebook'), 'denied')
  assert.equal(f.browser.length, 0)
  for (const callback of [
    'com.other.connected://auth/callback?code=wrong',
    `${callbackFor(profile)}?code=a&code=b`,
    `${callbackFor(profile)}?code=a#access_token=fake`,
    `${callbackFor(profile)}?error=access_denied&error_code=signup_disabled`,
    `${callbackFor(profile)}?error=access_denied&code=a`,
  ]) {
    f.setCallback(callback)
    assert.equal(await identity.signIn('google'), 'denied')
  }
  assert.equal(f.requests.length, 0)
  f.setCallback(`${callbackFor(profile)}?code=fixture`)
  f.setResponse(() => new Response(null, { status: 403 }))
  assert.equal(await identity.signIn('google'), 'denied')
  assert.equal(f.stored(), null)
})

test('relaunch rotates an expired access session, preserves a refresh token on outage and clears an invalid grant', async () => {
  const f = identityFixture()
  const identity = new StockFlowIdentity(profile, f.ports)
  await identity.signIn('google')
  assert.equal(await identity.resume(), 'session')
  assert.equal(f.requests.length, 1)
  f.expire()
  const relaunched = new StockFlowIdentity(profile, f.ports)
  f.setResponse(() => new Response(null, { status: 503 }))
  assert.equal(await relaunched.resume(), 'unavailable')
  assert.equal(f.stored(), 'refresh')
  f.setResponse(() => Response.json({ access_token: 'second', refresh_token: 'rotated', expires_in: 60 }))
  assert.equal(await relaunched.resume(), 'session')
  assert.deepEqual(f.requests[2]?.body, { refresh_token: 'refresh' })
  assert.equal(f.stored(), 'rotated')
  f.expire()
  f.setResponse(() => new Response(null, { status: 401 }))
  assert.equal(await relaunched.resume(), 'expired')
  assert.equal(f.stored(), null)
  assert.equal(await relaunched.resume(), 'signedOut')
})

test('logout clears device credentials even if the issuer is temporarily unavailable', async () => {
  const f = identityFixture()
  const identity = new StockFlowIdentity(profile, f.ports)
  await identity.signIn('apple')
  f.setResponse(() => {
    throw new Error('Offline')
  })
  assert.equal(await identity.signOut(), 'signedOut')
  assert.equal(f.requests[1]?.bearer, 'Bearer access')
  assert.equal(f.stored(), null)
  assert.equal(await new StockFlowIdentity(profile, f.ports).resume(), 'signedOut')
})

const storeA: VerifiedInventoryMapping = {
  businessId: 'B',
  locationId: 'store-a',
  localProductId: 42,
  skuId: 'sku-42',
  barcode: '00042',
  unit: 'each',
}
const item = {
  locationId: 'store-a',
  skuId: 'sku-42',
  sku: '00042',
  barcode: '00042',
  unit: 'each',
  name: 'Shelf label test',
  category: 'Hardware',
  threshold: 3,
  accent: 'blue',
  locationCode: 'A',
  locationName: 'Store A',
  onHand: 7,
  reserved: 2,
  available: 5,
  version: 4,
  updatedAt: '2026-12-04T12:00:00Z',
}
const zero = { ...item, onHand: 0, reserved: 0, available: 0, version: 5, updatedAt: '2026-12-04T12:02:00Z' }

test('a day-old first observation never supplies current stock', () => {
  const clock = { now: () => Date.parse('2026-12-05T12:00:00Z'), maxAgeMs: 60_000 }
  assert.deepEqual(new StockSyncInventoryRead(storeA, clock).apply(200, [item]), { kind: 'stale' })
})

test('StockSync v1 uses native IDs and preserves balances, freshness and explicit zero', () => {
  let now = Date.parse(item.updatedAt) + 60_000
  const clock = { now: () => now, maxAgeMs: 60_000 }
  const read = new StockSyncInventoryRead(storeA, clock)
  assert.deepEqual(read.apply(200, [item]), {
    kind: 'observed',
    observation: {
      mapping: storeA,
      source: 'stocksync',
      onHand: 7,
      reserved: 2,
      available: 5,
      version: 4,
      updatedAt: item.updatedAt,
    },
  })
  now = Date.parse(zero.updatedAt)
  const expectedZero = {
    kind: 'observed',
    observation: {
      mapping: storeA,
      source: 'stocksync',
      onHand: 0,
      reserved: 0,
      available: 0,
      version: 5,
      updatedAt: zero.updatedAt,
    },
  }
  assert.deepEqual(read.apply(200, [zero]), expectedZero)
  const older = { ...item, updatedAt: '2026-12-04T12:01:59Z' }
  assert.deepEqual(read.apply(200, [older]), expectedZero)
  assert.deepEqual(read.apply(200, [{ ...older, version: 6 }]), expectedZero)
  assert.deepEqual(read.apply(200, [{ ...zero, onHand: 7, available: 7 }]), { kind: 'invalid' })
  const storeB = new StockSyncInventoryRead({ ...storeA, locationId: 'store-b' }, clock)
  assert.deepEqual(storeB.apply(200, []), { kind: 'unknown' })
  assert.deepEqual(read.apply(503, [item]), { kind: 'unavailable' })
  assert.deepEqual(read.apply(200, [{ ...item, barcode: '42' }]), { kind: 'unmapped' })
  assert.deepEqual(read.apply(200, [{ ...item, unit: 'case' }]), { kind: 'unmapped' })
  assert.deepEqual(read.apply(200, [{ ...item, available: 7 }]), { kind: 'invalid' })
  now += 60_001
  assert.deepEqual(read.apply(200, [{ ...item, updatedAt: new Date(now).toISOString() }]), { kind: 'stale' })
})

test('site denial reveals no resource and blocks a late successful read after revocation', () => {
  const clock = { now: () => Date.parse(item.updatedAt), maxAgeMs: 60_000 }
  const read = new StockSyncInventoryRead(storeA, clock)
  assert.equal(read.apply(200, [item]).kind, 'observed')
  assert.deepEqual(read.apply(403, { locationId: 'store-b' }), { kind: 'denied' })
  assert.deepEqual(read.apply(200, [zero]), { kind: 'denied' })
  const foreignRow = new StockSyncInventoryRead(storeA, clock)
  assert.deepEqual(foreignRow.apply(200, [{ ...item, locationId: 'store-b' }]), { kind: 'denied' })
  assert.deepEqual(new StockSyncInventoryRead(storeA, clock).apply(404, null), { kind: 'denied' })
})

test('the common oracle withholds future, over-age, impossible and non-integer availability', () => {
  const now = Date.parse(item.updatedAt) + 60_000
  const check = (row: object) =>
    new StockSyncInventoryRead(storeA, { now: () => now, maxAgeMs: 60_000 }).apply(200, [row])
  for (const time of [now - 60_001, now + 1]) {
    assert.deepEqual(check({ ...item, updatedAt: new Date(time).toISOString() }), { kind: 'stale' })
  }
  for (const patch of [
    { available: 99 },
    { reserved: 8, available: 0 },
    { onHand: 7.4 },
    { reserved: -1 },
    { onHand: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    assert.deepEqual(check({ ...item, ...patch }), { kind: 'invalid' })
  }
})

test('HTTPS client sends only scoped GETs and does not treat incomplete, wrong-site or oversized replies as zero', async () => {
  const site = { businessId: 'B', locationId: 'store-a', locationName: 'Store A' }
  const urls: URL[] = []
  let reply = Response.json({ sites: [site] })
  const client = new StockSyncInventoryClient(profile.inventoryOrigin, async (address, init) => {
    urls.push(new URL(address))
    assert.equal(init.method, 'GET')
    assert.equal(init.redirect, 'error')
    assert.equal(init.credentials, 'omit')
    assert.deepEqual(init.headers, {
      Authorization: 'Bearer staff-a',
      Accept: 'application/json',
      'Cache-Control': 'no-store',
    })
    return reply
  })
  const { signal } = new AbortController()
  assert.deepEqual(await client.grants('staff-a', signal), { kind: 'ok', data: [site] })
  assert.equal(urls.at(-1)?.pathname, '/api/v1/mobile/stockflow/grants')
  for (const patch of [{ barcode: '42', sku: '42' }, { unit: 'case' }, { skuId: undefined }]) {
    reply = Response.json({ items: [{ ...site, ...item, ...patch }] })
    assert.deepEqual(await client.resolve('staff-a', site, '00042', signal), { kind: 'unmapped' })
  }
  reply = Response.json({ items: [{ ...site, ...item, businessId: 'other' }] })
  assert.deepEqual(await client.resolve('staff-a', site, '00042', signal), { kind: 'denied' })
  reply = Response.json({ items: [{ ...site, ...item }] })
  const mapping = await client.resolve('staff-a', site, '00042', signal)
  assert.equal(urls.at(-1)?.searchParams.toString(), 'businessId=B&locationId=store-a&code=00042')
  assert.equal(mapping.kind, 'ok')
  if (mapping.kind !== 'ok') assert.fail('Missing fixture mapping')
  reply = Response.json([item])
  assert.deepEqual(await client.inventory('staff-a', mapping.data, signal), { kind: 'ok', data: [item] })
  assert.equal(urls.at(-1)?.pathname, '/api/v1/inventory')
  assert.equal(urls.at(-1)?.searchParams.toString(), 'locationId=store-a&search=00042')
  reply = new Response(null, { status: 403 })
  assert.deepEqual(await client.inventory('staff-a', mapping.data, signal), { kind: 'denied' })
  reply = new Response(null, { status: 503 })
  assert.deepEqual(await client.inventory('staff-a', mapping.data, signal), { kind: 'unavailable' })
  reply = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(65_537))
        controller.close()
      },
    }),
    {
      headers: { 'content-type': 'application/json' },
    },
  )
  assert.deepEqual(await client.inventory('staff-a', mapping.data, signal), { kind: 'invalid' })
})
