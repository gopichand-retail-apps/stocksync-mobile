export const providers = ['google', 'azure', 'apple', 'facebook'] as const
export type Provider = (typeof providers)[number]

export interface ConnectedProfile {
  packageId: string
  authOrigin: string
  publishableKey: string
  providers: Provider[]
  inventoryOrigin: string
  inventoryMaxAgeSeconds: number
  localContract: boolean
}

const contractPackage = 'com.localportfolio.stockflow.contract.connected'
const loopbackTls = /^https:\/\/127\.0\.0\.1:[1-9]\d{3,4}$/

function httpsOrigin(value: unknown, local: boolean): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.origin !== value) return false
    return local
      ? loopbackTls.test(value)
      : /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url.hostname) &&
          !/^\d+(?:\.\d+){3}$/.test(url.hostname) &&
          !url.hostname.endsWith('.localhost')
  } catch {
    return false
  }
}

export function readConnectedProfile(value: unknown): ConnectedProfile {
  if (!value || typeof value !== 'object') throw new Error('Missing connected StockFlow configuration')
  const {
    packageId,
    authOrigin,
    publishableKey,
    providers: enabled,
    inventoryOrigin,
    inventoryMaxAgeSeconds,
    localContract = false,
  } = value as Record<string, unknown>
  if (
    typeof packageId !== 'string' ||
    !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+\.connected$/.test(packageId) ||
    typeof localContract !== 'boolean' ||
    localContract !== (packageId === contractPackage) ||
    !httpsOrigin(authOrigin, localContract) ||
    (!localContract && !/^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.supabase\.co$/.test(authOrigin)) ||
    typeof publishableKey !== 'string' ||
    !/^sb_publishable_[a-zA-Z0-9_-]{16,}$/.test(publishableKey) ||
    (localContract && publishableKey !== 'sb_publishable_stockflow_contract_fixture') ||
    !Array.isArray(enabled) ||
    !enabled.length ||
    !enabled.every((provider): provider is Provider => providers.some((allowed) => provider === allowed)) ||
    new Set(enabled).size !== enabled.length
  ) {
    throw new Error('Invalid StockFlow connected identity configuration')
  }
  if (
    !httpsOrigin(inventoryOrigin, localContract) ||
    typeof inventoryMaxAgeSeconds !== 'number' ||
    !Number.isSafeInteger(inventoryMaxAgeSeconds) ||
    inventoryMaxAgeSeconds < 1 ||
    inventoryMaxAgeSeconds > 300
  ) {
    throw new Error('Invalid StockFlow connected inventory configuration')
  }
  return {
    packageId,
    authOrigin,
    publishableKey,
    providers: enabled,
    inventoryOrigin,
    inventoryMaxAgeSeconds,
    localContract,
  }
}

export const callbackFor = (profile: ConnectedProfile) => `${profile.packageId}://auth/callback`
