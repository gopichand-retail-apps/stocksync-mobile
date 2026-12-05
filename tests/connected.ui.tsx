import { fireEvent, render, screen } from '@testing-library/react-native'
import * as WebBrowser from 'expo-web-browser'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { IdentityScreen } from '../src/connected/identity-screen'
import { readConnectedProfile } from '../src/connected/profile'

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

test('the connected screen offers only enrolled provider options and recovers browser cancellation', async () => {
  const authorize = jest
    .mocked(WebBrowser.openAuthSessionAsync)
    .mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL })
  const profile = readConnectedProfile({
    authOrigin: 'https://stockflow-fixture.supabase.co',
    publishableKey: 'sb_publishable_fixture_only_123456',
    packageId: 'com.localportfolio.stockflow.connected',
    providers: ['azure'],
  })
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
