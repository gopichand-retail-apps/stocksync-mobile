import { type ConnectedProfile, callbackFor, type Provider } from './profile.ts'

type AuthResult = 'session' | 'signedOut' | 'cancelled' | 'denied' | 'expired' | 'unavailable'
type TokenGrant = { auth_code: string; code_verifier: string } | { refresh_token: string }
export type ReadAuthorization = { kind: 'authorized'; token: string } | { kind: 'denied' | 'unavailable' }

export interface IdentityPorts {
  pkce: () => Promise<{ verifier: string; challenge: string }>
  authorize: (url: string, callback: string) => Promise<string | null>
  storage: {
    read: () => Promise<string | null>
    save: (token: string) => Promise<void>
    clear: () => Promise<void>
  }
  request: (url: string, options: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>
  now: () => number
}

export class StockFlowIdentity {
  private access?: { token: string; expiresAt: number }
  private refreshing?: Promise<AuthResult>
  private signingOut = false
  private readonly profile: ConnectedProfile
  private readonly ports: IdentityPorts

  constructor(profile: ConnectedProfile, ports: IdentityPorts) {
    this.profile = profile
    this.ports = ports
  }

  async signIn(provider: Provider): Promise<AuthResult> {
    if (!this.profile.providers.includes(provider)) return 'denied'
    this.signingOut = false
    try {
      const { verifier, challenge } = await this.ports.pkce()
      const callback = callbackFor(this.profile)
      const query = new URLSearchParams({
        provider,
        redirect_to: callback,
        code_challenge: challenge,
        code_challenge_method: 's256',
      })
      if (provider === 'azure') query.set('scopes', 'email')
      const url = await this.ports.authorize(`${this.issuer}/authorize?${query}`, callback)
      if (url === null) return 'cancelled'
      const code = readCallback(url, callback)
      if (!code) return 'denied'
      return await this.exchange({ auth_code: code, code_verifier: verifier })
    } catch {
      return 'unavailable'
    }
  }

  async resume(): Promise<AuthResult> {
    if (this.signingOut) return 'signedOut'
    if (this.access && this.access.expiresAt > this.ports.now() + 30_000) return 'session'
    this.refreshing ??= this.refresh().finally(() => {
      this.refreshing = undefined
    })
    return this.refreshing
  }

  async authorizeRead(): Promise<ReadAuthorization> {
    const result = await this.resume()
    if (this.signingOut) return { kind: 'denied' }
    if (result === 'session' && this.access) return { kind: 'authorized', token: this.access.token }
    return { kind: result === 'unavailable' ? 'unavailable' : 'denied' }
  }

  private async refresh(): Promise<AuthResult> {
    this.access = undefined
    try {
      const refreshToken = await this.ports.storage.read()
      return refreshToken ? await this.exchange({ refresh_token: refreshToken }) : 'signedOut'
    } catch {
      return 'unavailable'
    }
  }

  async signOut(): Promise<AuthResult> {
    this.signingOut = true
    const previousToken = this.access?.token
    try {
      // Let a refresh finish saving its rotation before removing it from the device.
      await this.refreshing
      const token = this.access?.token ?? previousToken
      this.access = undefined
      await this.ports.storage.clear()
      if (token) void this.post('/logout?scope=local', undefined, token).catch(() => undefined)
    } catch {
      return 'unavailable'
    }
    return 'signedOut'
  }

  private get issuer() {
    return `${this.profile.authOrigin}/auth/v1`
  }

  private async exchange(grant: TokenGrant): Promise<AuthResult> {
    const refreshing = 'refresh_token' in grant
    const response = await this.post(`/token?grant_type=${refreshing ? 'refresh_token' : 'pkce'}`, grant)
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      if (!refreshing) return 'denied'
      await this.ports.storage.clear()
      return 'expired'
    }
    if (!response.ok) return 'unavailable'

    const session: unknown = await response.json()
    if (!validSession(session)) return 'unavailable'
    await this.ports.storage.save(session.refresh_token)
    this.access = {
      token: session.access_token,
      expiresAt: this.ports.now() + session.expires_in * 1_000,
    }
    return 'session'
  }

  private async post(path: string, body?: TokenGrant, accessToken?: string) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)
    try {
      return await this.ports.request(`${this.issuer}${path}`, {
        method: 'POST',
        signal: controller.signal,
        redirect: 'error',
        credentials: 'omit',
        headers: {
          apikey: this.profile.publishableKey,
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
    } finally {
      clearTimeout(timer)
    }
  }
}

export function readCallback(url: string, expected: string): string | undefined {
  if (!url.startsWith(`${expected}?`) || url.includes('#')) return undefined
  try {
    const params = new URLSearchParams(url.slice(expected.length + 1))
    const [code] = params.getAll('code')
    if (params.has('error') || params.has('error_code') || params.getAll('code').length !== 1)
      return undefined
    return code && /^[A-Za-z0-9_-]{1,256}$/.test(code) ? code : undefined
  } catch {
    return undefined
  }
}

function validSession(value: unknown): value is {
  access_token: string
  refresh_token: string
  expires_in: number
} {
  if (!value || typeof value !== 'object') return false
  const { access_token, refresh_token, expires_in } = value as Record<string, unknown>
  return (
    typeof access_token === 'string' &&
    access_token.length > 0 &&
    typeof refresh_token === 'string' &&
    refresh_token.length > 0 &&
    typeof expires_in === 'number' &&
    Number.isSafeInteger(expires_in) &&
    expires_in > 0
  )
}
