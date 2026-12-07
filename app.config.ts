import type { ExpoConfig } from 'expo/config'
import manifest from './package.json'
import { readConnectedProfile } from './src/connected/profile.ts'
import model from './public/stockflow.model.json'

const preview = process.env.STOCKFLOW_OFFLINE_PREVIEW === '1'
const requestedBundledDebug = process.env.STOCKFLOW_BUNDLED_DEBUG === '1'
const copy = model.locales.en
const developmentId = 'com.localportfolio.stockflow.dev'
const rehearsalId = 'com.localportfolio.stockflow.rehearsal'

function readStoreProfile() {
  const mode = process.env.STOCKFLOW_OFFLINE_STORE
  if (!mode) return undefined
  if (mode !== 'rehearsal' && mode !== 'release') {
    throw new Error('STOCKFLOW_OFFLINE_STORE must be rehearsal or release.')
  }
  if (preview || requestedBundledDebug) {
    throw new Error('Unset the StockFlow preview flags before generating a store build.')
  }

  const packageId = mode === 'rehearsal' ? rehearsalId : process.env.STOCKFLOW_STORE_PACKAGE
  if (
    !packageId ||
    !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageId) ||
    packageId.endsWith('.connected') ||
    (mode === 'release' && packageId.startsWith('com.localportfolio.'))
  ) {
    throw new Error('Set STOCKFLOW_STORE_PACKAGE to the owner-approved permanent Android package.')
  }
  const previous = process.env.STOCKFLOW_STORE_PREVIOUS_VERSION_CODE ?? ''
  const next = process.env.STOCKFLOW_STORE_VERSION_CODE ?? ''
  const versionCode = Number(next)
  if (
    !/^(0|[1-9]\d*)$/.test(previous) ||
    !/^[1-9]\d*$/.test(next) ||
    versionCode <= Number(previous) ||
    versionCode > 2_100_000_000
  ) {
    throw new Error(
      'Set StockFlow store version codes explicitly and choose a version above the previous code.',
    )
  }
  return { mode, packageId, versionCode }
}

const store = readStoreProfile()
const connectedMode = process.env.STOCKFLOW_CONNECTED
const localContract = process.env.STOCKFLOW_LOCAL_CONTRACT
if (localContract && (localContract !== '1' || connectedMode !== '1')) {
  throw new Error('StockFlow contract verification requires the separate connected debug profile.')
}
if (
  connectedMode &&
  (connectedMode !== '1' || preview || store || (requestedBundledDebug && localContract !== '1'))
) {
  throw new Error('The connected profile requires STOCKFLOW_CONNECTED=1 and no offline build flags.')
}
const connected = connectedMode
  ? readConnectedProfile({
      packageId: process.env.STOCKFLOW_CONNECTED_PACKAGE,
      authOrigin: process.env.STOCKFLOW_AUTH_ORIGIN,
      publishableKey: process.env.STOCKFLOW_AUTH_PUBLISHABLE_KEY,
      providers: process.env.STOCKFLOW_AUTH_PROVIDERS?.split(',').map((provider: string) => provider.trim()),
      inventoryOrigin: process.env.STOCKFLOW_INVENTORY_ORIGIN,
      inventoryMaxAgeSeconds: Number(process.env.STOCKFLOW_INVENTORY_MAX_AGE_SECONDS),
      localContract: localContract === '1',
    })
  : undefined

const config: ExpoConfig = {
  name: connected ? 'StockFlow Connected' : copy.appName,
  ...(connected ? { scheme: connected.packageId, extra: { connected } } : {}),
  slug: 'stockflow',
  version: manifest.version,
  userInterfaceStyle: 'automatic',
  updates: { enabled: false },
  icon: './assets/stockflow-icon.png',
  android: {
    package: connected?.packageId ?? store?.packageId ?? developmentId,
    versionCode: store?.versionCode ?? 1,
    allowBackup: false,
    softwareKeyboardLayoutMode: 'resize',
    adaptiveIcon: {
      foregroundImage: './assets/stockflow-mark.png',
      backgroundColor: '#075985',
    },
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      ...(preview || store
        ? [
            'android.permission.INTERNET',
            'android.permission.ACCESS_NETWORK_STATE',
            'android.permission.ACCESS_LOCAL_NETWORK',
          ]
        : []),
    ],
  },
  ios: {
    bundleIdentifier: connected?.packageId ?? developmentId,
    supportsTablet: true,
    buildNumber: '1',
  },
  plugins: [
    ['expo-camera', { cameraPermission: copy.cameraUsage, recordAudioAndroid: false }],
    [
      'expo-splash-screen',
      {
        image: './assets/stockflow-mark.png',
        imageWidth: 152,
        backgroundColor: '#075985',
        dark: { backgroundColor: '#101C24' },
      },
    ],
    [
      './tools/with-stockflow-privacy.cjs',
      {
        offline: Boolean(preview || store || connected),
        removeCodeScannerPreload: Boolean(store || connected),
      },
    ],
    ...(store ? ([['expo-dev-client', { addGeneratedScheme: false }]] satisfies ExpoConfig['plugins']) : []),
    ['./tools/with-android-store.cjs', store ?? {}],
    ...(requestedBundledDebug && (preview || localContract === '1')
      ? ['./tools/with-bundled-android-debug.cjs'] : []),
  ],
}

export default config
