// Disposable loopback HTTPS fixture for the Android connected-profile walkthrough.
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createServer } from 'node:https'

const callback = 'com.localportfolio.stockflow.contract.connected://auth/callback'
const publicKey = 'sb_publishable_stockflow_contract_fixture'
const site = { businessId: 'B', locationId: 'store-a', locationName: 'Store A' }
const item = {
  locationId: site.locationId,
  locationName: site.locationName,
  skuId: 'sku-42',
  sku: '00042',
  barcode: '00042',
  name: 'Test Bolt',
  unit: 'each',
  category: 'Hardware',
  locationCode: 'A',
  threshold: 3,
  accent: 'blue',
}
const modes = ['current', 'old', 'invalid', 'zero', 'missing', 'outage', 'revoked']
let mode = 'current'
let observedAt = Date.now() - 500
const codes = new Map<string, string>()
const tokens = new Set<string>()
const sessions = new Map<string, string>()

function json(reply: ServerResponse, status: number, body: unknown = null) {
  reply.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  reply.end(JSON.stringify(body))
}

async function tokenExchange(request: IncomingMessage, reply: ServerResponse, url: URL) {
  if (request.headers.apikey !== publicKey) return json(reply, 403)
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 4_096) return json(reply, 400)
    chunks.push(chunk)
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  switch (url.searchParams.get('grant_type')) {
    case 'pkce': {
      const challenge = codes.get(body.auth_code)
      codes.delete(body.auth_code)
      if (
        !challenge ||
        typeof body.code_verifier !== 'string' ||
        createHash('sha256').update(body.code_verifier).digest('base64url') !== challenge
      )
        return json(reply, 403)
      break
    }
    case 'refresh_token': {
      const previous = sessions.get(body.refresh_token)
      if (!previous) return json(reply, 403)
      tokens.delete(previous)
      sessions.delete(body.refresh_token)
      break
    }
    default:
      return json(reply, 400)
  }
  const accessToken = randomUUID()
  const refreshToken = randomUUID()
  tokens.add(accessToken)
  sessions.set(refreshToken, accessToken)
  return json(reply, 200, { access_token: accessToken, refresh_token: refreshToken, expires_in: 3_600 })
}

function authorize(reply: ServerResponse, url: URL) {
  const challenge = url.searchParams.get('code_challenge')
  if (
    url.searchParams.get('provider') !== 'google' ||
    url.searchParams.get('redirect_to') !== callback ||
    url.searchParams.get('code_challenge_method') !== 's256' ||
    !challenge ||
    !/^[\w-]{43}$/.test(challenge)
  ) {
    return json(reply, 400)
  }
  const code = randomUUID()
  codes.set(code, challenge)
  reply.writeHead(302, { Location: `${callback}?code=${code}`, 'Cache-Control': 'no-store' }).end()
}

function handleRead(reply: ServerResponse, url: URL) {
  if (mode === 'outage') return json(reply, 503)
  if (url.pathname.endsWith('/grants')) return json(reply, 200, { sites: mode === 'revoked' ? [] : [site] })
  if (mode === 'revoked' || url.searchParams.get('locationId') !== site.locationId) return json(reply, 403)
  if (url.pathname.endsWith('/item-mapping')) {
    if (url.searchParams.get('businessId') !== site.businessId) return json(reply, 403)
    return json(reply, 200, {
      items: url.searchParams.get('code') === item.barcode ? [{ ...item, businessId: site.businessId }] : [],
    })
  }
  if (url.pathname !== '/api/v1/inventory') return json(reply, 404)
  if (mode === 'missing' || url.searchParams.get('search') !== item.sku) return json(reply, 200, [])
  const zero = mode === 'zero'
  const updatedAt = new Date(observedAt - (mode === 'old' ? 86_400_000 : 0)).toISOString()
  return json(reply, 200, [
    {
      ...item,
      version: zero ? 5 : 4,
      updatedAt,
      onHand: zero ? 0 : 7,
      reserved: zero ? 0 : 2,
      available: zero ? 0 : mode === 'invalid' ? 99 : 5,
    },
  ])
}

async function route(request: IncomingMessage, reply: ServerResponse) {
  const url = new URL(request.url ?? '/', 'https://127.0.0.1')
  const accessToken = (request.headers.authorization ?? '').replace(/^Bearer /, '')
  if (request.method === 'PUT' && url.pathname === '/__fixture/mode') {
    const next = url.searchParams.get('name') ?? ''
    if (!modes.includes(next)) return json(reply, 400)
    mode = next
    observedAt = Date.now() - 500
    return json(reply, 200, { mode })
  }
  if (request.method === 'GET' && url.pathname === '/auth/v1/authorize') return authorize(reply, url)
  if (request.method === 'POST' && url.pathname === '/auth/v1/token')
    return tokenExchange(request, reply, url)
  if (!tokens.has(accessToken)) return json(reply, 401)
  if (request.method === 'POST' && url.pathname === '/auth/v1/logout') {
    tokens.delete(accessToken)
    for (const [refresh, token] of sessions) if (token === accessToken) sessions.delete(refresh)
    reply.writeHead(204).end()
    return
  }
  if (request.method !== 'GET') return json(reply, 405)
  return handleRead(reply, url)
}

const [cert, key, port] = process.argv.slice(2)
if (!cert || !key || !port || !/^[1-9]\d{3,4}$/.test(port)) {
  throw new Error('Usage: node tools/stocksync-contract.ts certificate.pem key.pem PORT')
}
const server = createServer({ cert: readFileSync(cert), key: readFileSync(key) }, (request, reply) => {
  reply.once('finish', () => {
    // Record route and result only. Never log credentials, codes or queries.
    console.log(request.method, request.url?.split('?')[0], reply.statusCode)
  })
  void route(request, reply).catch(() => json(reply, 400))
})
server.listen(Number(port), '127.0.0.1', () =>
  console.log(`StockFlow synthetic contract listening on 127.0.0.1:${port}`),
)
