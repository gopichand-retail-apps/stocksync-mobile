import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import Constants from 'expo-constants'
import * as WebBrowser from 'expo-web-browser'
import { ReadableStream } from 'node:stream/web'
import { AppState } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { App } from '../src/App'
import { IdentityScreen } from '../src/connected/identity-screen'
import { readConnectedProfile } from '../src/connected/profile'

const packageId = 'com.localportfolio.stockflow.connected'
const profile = readConnectedProfile(Constants.expoConfig?.extra?.connected)
const mockNativeFetch = jest.fn()
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockNativeFetch(...args) }))
jest.mock('expo-constants', () => ({
  expoConfig: {
    extra: {
      connected: {
        authOrigin: 'https://stockflow-fixture.supabase.co',
        publishableKey: 'sb_publishable_fixture_only_123456',
        packageId: 'com.localportfolio.stockflow.connected',
        providers: ['azure'],
        inventoryOrigin: 'https://stockflow-fixture.example.test',
        inventoryMaxAgeSeconds: 60,
      },
    },
  },
}))
jest.mock('expo-application', () => ({ applicationId: 'com.localportfolio.stockflow.connected' }))
jest.mock('../src/data/native', () => ({ openRepository: jest.fn() }))
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context')
  return {
    ...actual,
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => (
      <actual.SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 400, height: 800 },
          insets: { left: 0, right: 0, top: 0, bottom: 0 },
        }}
      >
        {children}
      </actual.SafeAreaProvider>
    ),
  }
})

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: async () => new Uint8Array(32).fill(21),
  digestStringAsync: async () => 'fixture-digest',
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { BASE64: 'base64' },
}))
jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}))
jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: jest.fn(),
  WebBrowserResultType: { CANCEL: 'cancel' },
}))

jest.setTimeout(20_000)
beforeEach(() => {
  jest.mocked(AppState.addEventListener).mockReturnValue({ remove: jest.fn() })
})

const site = { businessId: 'B', locationId: 'store-a', locationName: 'Store A' }
const otherSite = { ...site, locationId: 'store-b', locationName: 'Store B' }
const item = { ...site, skuId: 'sku-42', sku: '00042', barcode: '00042', name: 'Test Bolt', unit: 'each' }
const observation = (updatedAt: string) => ({
  ...item,
  onHand: 7,
  reserved: 2,
  available: 5,
  version: 4,
  updatedAt,
})
const revokeMessage = 'Inventory access is no longer confirmed. Check access again or sign out.'

function json(data: unknown, status = 200) {
  return {
    ok: status === 200,
    status,
    headers: { get: () => 'application/json' },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(Buffer.from(JSON.stringify(data)))
        controller.close()
      },
    }),
    json: async () => data,
  }
}

function wireFixture(observe: (employee: string) => unknown | Promise<unknown>) {
  let sites = [site, otherSite]
  const calls: [string, string][] = []
  mockNativeFetch.mockImplementation(
    async (input: string, init: { headers: Record<string, string>; body?: string }) => {
      const url = new URL(input)
      const employee = init.headers.Authorization ?? ''
      calls.push([url.pathname, employee])
      if (url.pathname.endsWith('/token')) {
        const request = JSON.parse(init.body ?? '{}')
        return json({
          access_token: request.auth_code,
          refresh_token: `refresh-${request.auth_code}`,
          expires_in: 3600,
        })
      }
      if (url.pathname.endsWith('/grants')) return json({ sites })
      if (url.pathname.endsWith('/item-mapping')) {
        expect(url.searchParams.get('code')).toBe('00042')
        return json({ items: [item] })
      }
      if (url.pathname.endsWith('/inventory')) return json(await observe(employee))
      return json(null, 204)
    },
  )
  return {
    calls,
    revokeA: () => {
      sites = [otherSite]
    },
    grantOnlyA: () => {
      sites = [site]
    },
  }
}

async function signIn(employee = 'employee-a') {
  jest
    .mocked(WebBrowser.openAuthSessionAsync)
    .mockResolvedValue({ type: 'success', url: `${packageId}://auth/callback?code=${employee}` })
  await fireEvent.press(await screen.findByRole('button', { name: 'Sign in with Microsoft' }))
}

async function lookUp() {
  await fireEvent.changeText(await screen.findByLabelText('Exact SKU or barcode'), '00042')
  await fireEvent.press(screen.getByRole('button', { name: 'Look up' }))
}

test('the connected screen offers only enrolled provider options and recovers browser cancellation', async () => {
  const authorize = jest
    .mocked(WebBrowser.openAuthSessionAsync)
    .mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL })
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { left: 0, right: 0, top: 0, bottom: 0 },
      }}
    >
      <IdentityScreen profile={profile} />
    </SafeAreaProvider>,
  )

  expect(screen.queryByRole('button', { name: 'Sign in with Google' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign in with Apple' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign in with Facebook' })).toBeNull()
  const microsoft = screen.getByRole('button', { name: 'Sign in with Microsoft' })
  await fireEvent.press(microsoft)
  expect(screen.getByText('Sign-in was cancelled.')).toBeOnTheScreen()
  expect(microsoft).toBeEnabled()
  expect(authorize).toHaveBeenCalledWith(
    expect.stringContaining('provider=azure'),
    'com.localportfolio.stockflow.connected://auth/callback',
  )
})

test('the normal app entry withholds invalid availability and later displays explicit zero', async () => {
  const time = new Date().toISOString()
  let row = { ...observation(time), available: 99 }
  wireFixture(() => [row])
  await render(<App />)
  await signIn()
  await fireEvent.press(await screen.findByRole('button', { name: 'Store A' }))
  await lookUp()
  expect(await screen.findByText(/returned an invalid stock response/)).toBeOnTheScreen()
  expect(screen.queryByText(/each available/)).toBeNull()
  row = { ...row, onHand: 0, reserved: 0, available: 0, version: 5 }
  await fireEvent.press(screen.getByRole('button', { name: 'Look up' }))
  expect(await screen.findByText('0 each available')).toBeOnTheScreen()
  expect(screen.getByText('StockSync revision 5')).toBeOnTheScreen()
})

test('a displayed result expires and a foreground recheck uses the same UTC clock', async () => {
  let now = Date.parse('2026-12-05T12:00:00Z')
  const observedAt = new Date(now - 60_000).toISOString()
  const f = wireFixture(() => [observation(observedAt)])
  f.grantOnlyA()
  const listeners = new Set<(state: 'active' | 'background') => void>()
  jest.mocked(AppState.addEventListener).mockImplementation((_event, listener) => {
    listeners.add(listener)
    return {
      remove: () => {
        listeners.delete(listener)
      },
    }
  })
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 400, height: 800 },
        insets: { left: 0, right: 0, top: 0, bottom: 0 },
      }}
    >
      <IdentityScreen profile={profile} now={() => now} />
    </SafeAreaProvider>,
  )
  await signIn()
  await lookUp()
  expect(await screen.findByText('5 each available')).toBeOnTheScreen()
  expect(screen.getByText('7 each on hand')).toBeOnTheScreen()
  expect(screen.getByText('2 each reserved')).toBeOnTheScreen()
  expect(screen.getByText('SKU 00042 · Barcode 00042')).toBeOnTheScreen()
  expect(screen.getByText('StockSync revision 4')).toBeOnTheScreen()
  expect(screen.getByText(`Observed ${observedAt}`)).toBeOnTheScreen()
  now += 1
  expect(await screen.findByText(/current stock observation is unavailable/)).toBeOnTheScreen()
  expect(screen.queryByText('5 each available')).toBeNull()
  await act(() => {
    for (const listener of listeners) listener('background')
  })
  await act(() => {
    for (const listener of listeners) listener('active')
  })
  expect(await screen.findByText(/current stock observation is unavailable/)).toBeOnTheScreen()
  expect(f.calls.filter(([route]) => route.endsWith('/inventory'))).toHaveLength(2)
})

test('revocation clears the authorized site and ignores a successful lookup already in flight', async () => {
  const time = new Date().toISOString()
  let finish = (_payload: unknown) => {}
  const late = new Promise<unknown>((resolve) => {
    finish = resolve
  })
  const f = wireFixture(() => late)
  f.grantOnlyA()
  await render(<App />)
  await signIn()
  expect(screen.queryByRole('button', { name: 'Store B' })).toBeNull()
  await lookUp()
  await waitFor(() => expect(f.calls).toContainEqual(['/api/v1/inventory', 'Bearer employee-a']))
  f.revokeA()
  await fireEvent.press(screen.getByRole('button', { name: 'Check site access' }))
  expect(await screen.findByText(revokeMessage)).toBeOnTheScreen()
  await act(async () => finish([observation(time)]))
  expect(screen.queryByText('Store A')).toBeNull()
  expect(screen.queryByText('5 each available')).toBeNull()
})

test('sign-out discards revision history and pending reads before another employee uses the same site', async () => {
  const time = new Date().toISOString()
  let reads = 0
  let finish = (_payload: unknown) => {}
  const old = new Promise<unknown>((resolve) => {
    finish = resolve
  })
  const row = observation(time)
  const f = wireFixture((employee) => {
    if (employee === 'Bearer employee-b') return [row]
    if (++reads > 1) return old
    return [{ ...row, onHand: 0, available: 0, reserved: 0, version: 5 }]
  })
  f.grantOnlyA()
  await render(<App />)
  await signIn()
  await lookUp()
  expect(await screen.findByText('0 each available')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Look up' }))
  await waitFor(() => expect(reads).toBe(2))
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out on this device' }))
  expect(screen.queryByText('Store A')).toBeNull()
  await signIn('employee-b')
  await lookUp()
  expect(await screen.findByText('5 each available')).toBeOnTheScreen()
  await act(async () => finish([{ ...row, onHand: 0, available: 0, reserved: 0, version: 6 }]))
  expect(screen.getByText('StockSync revision 4')).toBeOnTheScreen()
  expect(screen.queryByText('0 each available')).toBeNull()
})
