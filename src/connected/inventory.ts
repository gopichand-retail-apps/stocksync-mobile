// The reviewed StockSync /api/v1/inventory wire shape is an array with string identifiers.
export interface VerifiedInventoryMapping {
  businessId: string
  locationId: string
  localProductId?: number
  skuId: string
  barcode: string
  unit: string
}

export interface StockObservation {
  mapping: Readonly<VerifiedInventoryMapping>
  source: 'stocksync'
  onHand: number
  reserved: number
  available: number
  version: number
  updatedAt: string
}

export type ObservationState =
  | { kind: 'observed'; observation: StockObservation }
  | { kind: 'denied' | 'unmapped' | 'unknown' | 'unavailable' | 'invalid' | 'stale' }

export interface InventoryClock {
  now: () => number
  maxAgeMs: number
}

export function isFresh(observation: StockObservation, clock: InventoryClock) {
  const age = clock.now() - Date.parse(observation.updatedAt)
  return age >= 0 && age <= clock.maxAgeMs
}

// Instantiate per verified operator and mapping. Drop the instance on logout, scope change or denial.
export class StockSyncInventoryRead {
  private readonly mapping: Readonly<VerifiedInventoryMapping>
  private readonly clock: InventoryClock
  private latest?: StockObservation
  private denied = false

  constructor(mapping: VerifiedInventoryMapping, clock: InventoryClock) {
    this.mapping = Object.freeze({ ...mapping })
    this.clock = clock
  }

  apply(status: number, payload: unknown): ObservationState {
    if (this.denied || status === 401 || status === 403 || status === 404) return this.deny()
    if (status !== 200) return { kind: 'unavailable' }
    if (!Array.isArray(payload) || !payload.every(isRecord)) return { kind: 'invalid' }
    if (payload.some((row) => typeof row.locationId !== 'string')) return { kind: 'invalid' }
    if (payload.some((row) => row.locationId !== this.mapping.locationId)) return this.deny()

    const rows = payload.filter((row) => row.skuId === this.mapping.skuId)
    const [row] = rows
    if (payload.some((item) => typeof item.skuId !== 'string')) return { kind: 'invalid' }
    if (!row) return { kind: payload.length ? 'unmapped' : 'unknown' }
    if (rows.length !== 1) return { kind: 'invalid' }
    if (row.barcode !== this.mapping.barcode || row.unit !== this.mapping.unit) return { kind: 'unmapped' }

    const observation = decodeObservation(row, this.mapping)
    if (!observation) return { kind: 'invalid' }
    if (!isFresh(observation, this.clock)) return { kind: 'stale' }
    const previous = this.latest
    if (
      previous &&
      (observation.version < previous.version ||
        (observation.version > previous.version &&
          Date.parse(observation.updatedAt) < Date.parse(previous.updatedAt)))
    ) {
      return isFresh(previous, this.clock) ? { kind: 'observed', observation: previous } : { kind: 'stale' }
    }
    if (previous && observation.version === previous.version && !sameBalance(observation, previous)) {
      return { kind: 'invalid' }
    }
    this.latest = observation
    return { kind: 'observed', observation }
  }

  private deny(): ObservationState {
    this.denied = true
    this.latest = undefined
    return { kind: 'denied' }
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function decodeObservation(row: Record<string, unknown>, mapping: Readonly<VerifiedInventoryMapping>) {
  const { onHand, reserved, available, version, updatedAt } = row
  if (
    !nonnegative(onHand) ||
    !nonnegative(reserved) ||
    !nonnegative(available) ||
    available !== onHand - reserved ||
    !nonnegative(version) ||
    version < 1 ||
    typeof updatedAt !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(updatedAt) ||
    !Number.isFinite(Date.parse(updatedAt))
  )
    return undefined
  return { mapping, source: 'stocksync', onHand, reserved, available, version, updatedAt } as const
}

function sameBalance(left: StockObservation, right: StockObservation) {
  return (
    left.onHand === right.onHand &&
    left.reserved === right.reserved &&
    left.available === right.available &&
    Date.parse(left.updatedAt) === Date.parse(right.updatedAt)
  )
}
