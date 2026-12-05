export const providers = ['google', 'azure', 'apple', 'facebook'] as const
export type Provider = (typeof providers)[number]

export interface ConnectedProfile {
  packageId: string
  authOrigin: string
  publishableKey: string
  providers: Provider[]
}

export function readConnectedProfile(value: unknown): ConnectedProfile {
  if (!value || typeof value !== 'object') throw new Error('Missing connected StockFlow configuration')
  const { packageId, authOrigin, publishableKey, providers: enabled } = value as Record<string, unknown>
  if (
    typeof packageId !== 'string' ||
    !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+\.connected$/.test(packageId) ||
    typeof authOrigin !== 'string' ||
    !/^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.supabase\.co$/.test(authOrigin) ||
    typeof publishableKey !== 'string' ||
    !/^sb_publishable_[a-zA-Z0-9_-]{16,}$/.test(publishableKey) ||
    !Array.isArray(enabled) ||
    !enabled.length ||
    !enabled.every((provider): provider is Provider => providers.some((allowed) => provider === allowed)) ||
    new Set(enabled).size !== enabled.length
  ) {
    throw new Error('Invalid StockFlow connected identity configuration')
  }
  return { packageId, authOrigin, publishableKey, providers: enabled }
}

export const callbackFor = (profile: ConnectedProfile) => `${profile.packageId}://auth/callback`
