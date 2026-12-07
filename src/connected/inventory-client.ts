import { isRecord, type VerifiedInventoryMapping } from './inventory.ts'

export interface SiteGrant {
  businessId: string
  locationId: string
  locationName: string
}

export interface ResolvedItem extends VerifiedInventoryMapping {
  sku: string
  name: string
}

type ReadFailure = 'denied' | 'unmapped' | 'unavailable' | 'invalid'
type ReadResult<T> = { kind: 'ok'; data: T } | { kind: ReadFailure }
type ReadRequest = (
  url: string,
  options: RequestInit,
) => Promise<Pick<Response, 'status' | 'headers' | 'body'>>

const byteLimit = 64 * 1024
const timeoutMs = 8_000
const mobile = '/api/v1/mobile/stockflow'

function boundedText(value: unknown, limit = 80): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= limit &&
    value.trim() === value &&
    !/[\p{Cc}\p{Cf}]/u.test(value)
  )
}

export function sameSite(left: SiteGrant, right: SiteGrant) {
  return left.businessId === right.businessId && left.locationId === right.locationId
}

function decodeSite(value: unknown): SiteGrant | undefined {
  if (!isRecord(value)) return undefined
  const { businessId, locationId, locationName } = value
  if (boundedText(businessId) && boundedText(locationId) && boundedText(locationName, 120)) {
    return { businessId, locationId, locationName }
  }
}

function decodeItem(value: unknown, site: SiteGrant, code: string): ReadResult<ResolvedItem> {
  if (!isRecord(value)) return { kind: 'invalid' }
  const { businessId, locationId, skuId, sku, barcode, unit, name } = value
  if (!boundedText(businessId) || !boundedText(locationId)) return { kind: 'invalid' }
  if (businessId !== site.businessId || locationId !== site.locationId) return { kind: 'denied' }
  if (
    !boundedText(skuId) ||
    !boundedText(sku) ||
    !boundedText(barcode) ||
    !boundedText(name, 120) ||
    unit !== 'each' ||
    (code !== barcode && code !== sku)
  )
    return { kind: 'unmapped' }
  return { kind: 'ok', data: { businessId, locationId, skuId, sku, barcode, unit, name } }
}

export class StockSyncInventoryClient {
  private readonly origin: string
  private readonly request: ReadRequest

  constructor(origin: string, request: ReadRequest) {
    this.origin = origin
    this.request = request
  }

  async grants(token: string, signal: AbortSignal): Promise<ReadResult<SiteGrant[]>> {
    const response = await this.read(`${mobile}/grants`, token, signal)
    if (response.kind !== 'ok') return response
    const { data } = response
    if (!isRecord(data) || !Array.isArray(data.sites) || data.sites.length > 64) return { kind: 'invalid' }
    const sites: SiteGrant[] = []
    for (const value of data.sites) {
      const site = decodeSite(value)
      if (!site || sites.some((existing) => existing.locationId === site.locationId))
        return { kind: 'invalid' }
      sites.push(site)
    }
    return { kind: 'ok', data: sites }
  }

  async resolve(
    token: string,
    site: SiteGrant,
    code: string,
    signal: AbortSignal,
  ): Promise<ReadResult<ResolvedItem>> {
    if (signal.aborted) return { kind: 'unavailable' }
    if (!boundedText(code)) return { kind: 'unmapped' }
    const params = new URLSearchParams({ businessId: site.businessId, locationId: site.locationId, code })
    const response = await this.read(`${mobile}/item-mapping?${params}`, token, signal)
    if (response.kind !== 'ok') return response
    if (!isRecord(response.data) || !Array.isArray(response.data.items)) return { kind: 'invalid' }
    const [item] = response.data.items
    return response.data.items.length === 1 ? decodeItem(item, site, code) : { kind: 'unmapped' }
  }

  inventory(token: string, item: ResolvedItem, signal: AbortSignal): Promise<ReadResult<unknown>> {
    const params = new URLSearchParams({ locationId: item.locationId, search: item.sku })
    return this.read(`/api/v1/inventory?${params}`, token, signal)
  }

  private async read(path: string, token: string, signal: AbortSignal): Promise<ReadResult<unknown>> {
    if (signal.aborted) return { kind: 'unavailable' }
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(abort, timeoutMs)
    try {
      const response = await this.request(`${this.origin}${path}`, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Cache-Control': 'no-store',
        },
      })
      if (response.status === 401 || response.status === 403 || response.status === 404)
        return { kind: 'denied' }
      if (response.status !== 200) return { kind: 'unavailable' }
      return await readJson(response)
    } catch {
      return { kind: 'unavailable' }
    } finally {
      signal.removeEventListener('abort', abort)
      clearTimeout(timer)
      // Stop unread error bodies and canceled or over-limit streams as well.
      abort()
    }
  }
}

async function readJson(response: Awaited<ReturnType<ReadRequest>>): Promise<ReadResult<unknown>> {
  if (!response.body || !/^application\/json\s*(;|$)/i.test(response.headers.get('content-type') ?? '')) {
    return { kind: 'invalid' }
  }
  const stream = response.body.getReader()
  const bytes = new Uint8Array(byteLimit)
  let used = 0
  try {
    for (;;) {
      const { value, done } = await stream.read()
      if (done) break
      if (used + value.length > byteLimit) return { kind: 'invalid' }
      bytes.set(value, used)
      used += value.length
    }
  } finally {
    stream.releaseLock()
  }
  try {
    const data: unknown = JSON.parse(new TextDecoder('utf-8').decode(bytes.subarray(0, used)))
    return { kind: 'ok', data }
  } catch {
    return { kind: 'invalid' }
  }
}
