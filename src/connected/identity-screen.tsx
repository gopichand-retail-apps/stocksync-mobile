import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetch as nativeFetch } from 'expo/fetch'
import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import * as WebBrowser from 'expo-web-browser'
import { StockFlowIdentity } from './auth'
import { StockSyncInventoryClient } from './inventory-client'
import { LookupScreen } from './lookup-screen'
import type { InventoryClock } from './inventory'
import type { ConnectedProfile, Provider } from './profile'
import { copy } from '../shared/content'
import { Button, Heading, Notice, Page } from '../shared/ui'

const { t } = copy
const providerLabels = {
  google: 'signInGoogle',
  azure: 'signInMicrosoft',
  apple: 'signInApple',
  facebook: 'signInFacebook',
} as const satisfies Record<Provider, string>

function nativeIdentity(profile: ConnectedProfile) {
  const key = `stockflow.refresh.${profile.authOrigin.slice('https://'.length).replace(':', '.')}`
  const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
  return new StockFlowIdentity(profile, {
    async pkce() {
      const bytes = await Crypto.getRandomBytesAsync(32)
      const verifier = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      })
      return { verifier, challenge: digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
    },
    async authorize(url, callback) {
      const result = await WebBrowser.openAuthSessionAsync(url, callback)
      return result.type === 'success' ? result.url : null
    },
    storage: {
      read: () => SecureStore.getItemAsync(key, options),
      save: (token) => SecureStore.setItemAsync(key, token, options),
      clear: () => SecureStore.deleteItemAsync(key, options),
    },
    request: nativeFetch,
    now: () => Date.now(),
  })
}

type Result = Awaited<ReturnType<StockFlowIdentity['resume']>>
const notices = {
  session: undefined,
  cancelled: 'signInCancelled',
  denied: 'signInDenied',
  expired: 'signInExpired',
  unavailable: 'signInUnavailable',
  signedOut: undefined,
} as const satisfies Record<Result, string | undefined>

export function IdentityScreen({
  profile,
  now = systemClock,
}: {
  profile: ConnectedProfile
  now?: () => number
}) {
  const identity = useMemo(() => nativeIdentity(profile), [profile])
  const client = useMemo(() => new StockSyncInventoryClient(profile.inventoryOrigin, nativeFetch), [profile])
  const clock = useMemo<InventoryClock>(
    () => ({ now, maxAgeMs: profile.inventoryMaxAgeSeconds * 1_000 }),
    [now, profile],
  )
  const authorize = useCallback(() => identity.authorizeRead(), [identity])
  const pending = useRef(false)
  const [busy, setBusy] = useState(true)
  const [result, setResult] = useState<Result>('signedOut')
  const run = useCallback(async (task: () => Promise<Result>) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      setResult(await task())
    } finally {
      pending.current = false
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void run(() => identity.resume())
  }, [identity, run])

  if (result === 'session' && !busy) {
    return (
      <LookupScreen
        client={client}
        authorize={authorize}
        clock={clock}
        onSignOut={() => void run(() => identity.signOut())}
      />
    )
  }

  return (
    <Page>
      <Heading title="connectedTitle" description="connectedInfo" />
      <Notice message={busy ? 'loading' : notices[result]} />
      {result !== 'session' && (
        <>
          {profile.providers.map((provider) => (
            <Button
              key={provider}
              label={t(providerLabels[provider])}
              disabled={busy}
              onPress={() => void run(() => identity.signIn(provider))}
            />
          ))}
          {result === 'unavailable' && (
            <>
              <Button label={t('retry')} disabled={busy} onPress={() => void run(() => identity.resume())} />
              <Button
                label={t('signOut')}
                disabled={busy}
                onPress={() => void run(() => identity.signOut())}
              />
            </>
          )}
        </>
      )}
    </Page>
  )
}

const systemClock = () => Date.now()
