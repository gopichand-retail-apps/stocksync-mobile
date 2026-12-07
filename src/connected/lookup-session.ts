import type { ReadAuthorization } from './auth.ts'
import { type InventoryClock, isFresh, type ObservationState, StockSyncInventoryRead } from './inventory.ts'
import {
  type ResolvedItem,
  sameSite,
  type SiteGrant,
  type StockSyncInventoryClient,
} from './inventory-client.ts'

type LookupResult =
  | Exclude<ObservationState, { kind: 'observed' }>
  | {
      kind: 'observed'
      observation: Extract<ObservationState, { kind: 'observed' }>['observation']
      item: ResolvedItem
    }
  | { kind: 'loading' }

interface LookupState {
  active: boolean
  sites: SiteGrant[]
  site?: SiteGrant
  grants: 'loading' | 'ready' | 'denied' | 'unavailable'
  result?: LookupResult
}

export class LookupSession {
  private state: LookupState = { active: false, sites: [], grants: 'loading' }
  private listeners = new Set<() => void>()
  private grantRequest?: AbortController
  private lookupRequest?: AbortController
  private expiry?: ReturnType<typeof setTimeout>
  private readers = new Map<string, { site: SiteGrant; reader: StockSyncInventoryRead }>()
  private lastCode?: string

  constructor(
    private readonly client: StockSyncInventoryClient,
    private readonly authorize: () => Promise<ReadAuthorization>,
    private readonly clock: InventoryClock,
  ) {}

  readonly getSnapshot = () => this.state

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  resume() {
    if (this.state.active) return
    this.set({ active: true, grants: 'loading' })
    void this.refreshGrants(true)
  }

  pause() {
    this.grantRequest?.abort()
    this.grantRequest = undefined
    this.cancelLookup()
    this.set({ active: false, sites: [], result: undefined })
  }

  stop() {
    this.pause()
    this.readers.clear()
    this.lastCode = undefined
    this.set({ site: undefined, grants: 'loading' })
  }

  async refreshGrants(reopen = false) {
    if (!this.state.active || this.grantRequest) return
    const request = new AbortController()
    this.grantRequest = request
    try {
      const authorization = await this.authorize()
      if (request.signal.aborted) return
      const result =
        authorization.kind === 'authorized'
          ? await this.client.grants(authorization.token, request.signal)
          : authorization
      if (request.signal.aborted) return
      if (result.kind !== 'ok') {
        this.suspendAccess(result.kind === 'denied' ? 'denied' : 'unavailable')
        return
      }
      this.acceptGrants(result.data)
      if (reopen && this.lastCode && this.state.site && this.state.grants === 'ready') {
        void this.lookup(this.lastCode)
      }
    } finally {
      if (this.grantRequest === request) this.grantRequest = undefined
    }
  }

  choose(site?: SiteGrant) {
    if (
      this.state.grants !== 'ready' ||
      (site && !this.state.sites.some((allowed) => sameSite(site, allowed)))
    )
      return
    this.edit()
    this.set({ site })
  }

  edit() {
    this.lastCode = undefined
    this.cancelLookup()
    this.set({ result: undefined })
  }

  async lookup(code: string) {
    const { site, active, grants } = this.state
    if (!site || !active || grants !== 'ready' || !code) return
    this.cancelLookup()
    const request = new AbortController()
    this.lookupRequest = request
    this.lastCode = code
    this.set({ result: { kind: 'loading' } })
    try {
      const authorization = await this.authorize()
      if (request.signal.aborted) return
      if (authorization.kind !== 'authorized') return this.suspendAccess(authorization.kind)
      const mapping = await this.client.resolve(authorization.token, site, code, request.signal)
      if (request.signal.aborted) return
      if (mapping.kind !== 'ok') return this.show(mapping)
      const response = await this.client.inventory(authorization.token, mapping.data, request.signal)
      if (request.signal.aborted) return
      if (response.kind !== 'ok') return this.show(response)
      const outcome = this.readerFor(site, mapping.data).apply(200, response.data)
      this.show(outcome.kind === 'observed' ? { ...outcome, item: mapping.data } : outcome)
    } finally {
      if (this.lookupRequest === request) this.lookupRequest = undefined
    }
  }

  private acceptGrants(sites: SiteGrant[]) {
    for (const [key, entry] of this.readers) {
      if (!sites.some((site) => sameSite(site, entry.site))) this.readers.delete(key)
    }
    const previous = this.state.site
    const site = sites.find((grant) => previous && sameSite(grant, previous))
    if (previous && !site) return this.suspendAccess('denied')
    this.set({ sites, site: site ?? (sites.length === 1 ? sites[0] : undefined), grants: 'ready' })
  }

  private suspendAccess(grants: 'denied' | 'unavailable') {
    this.cancelLookup()
    if (grants === 'denied') {
      this.grantRequest?.abort()
      this.readers.clear()
      this.lastCode = undefined
    }
    this.set({ grants, sites: [], ...(grants === 'denied' ? { site: undefined } : {}), result: undefined })
  }

  private readerFor(site: SiteGrant, item: ResolvedItem) {
    const key = JSON.stringify([site.businessId, site.locationId, item.skuId])
    const reader = this.readers.get(key)?.reader ?? new StockSyncInventoryRead(item, this.clock)
    this.readers.delete(key)
    this.readers.set(key, { site, reader })
    const oldest = this.readers.keys().next().value
    if (this.readers.size > 128 && oldest) this.readers.delete(oldest)
    return reader
  }

  private show(result: LookupResult) {
    if (result.kind === 'denied') return this.suspendAccess('denied')
    this.set({ result })
    if (result.kind === 'observed') this.expire(result.observation)
  }

  private expire(observation: Extract<LookupResult, { kind: 'observed' }>['observation']) {
    if (!isFresh(observation, this.clock)) {
      this.set({ result: { kind: 'stale' } })
      return
    }
    const remaining = Date.parse(observation.updatedAt) + this.clock.maxAgeMs - this.clock.now()
    this.expiry = setTimeout(() => this.expire(observation), Math.min(1_000, Math.max(1, remaining + 1)))
  }

  private cancelLookup() {
    this.lookupRequest?.abort()
    this.lookupRequest = undefined
    clearTimeout(this.expiry)
  }

  private set(change: Partial<LookupState>) {
    this.state = { ...this.state, ...change }
    for (const notify of this.listeners) notify()
  }
}
