import type { ExpoConfig } from 'expo/config'
import manifest from './package.json'
import model from './public/stockflow.model.json'

const preview = process.env.STOCKFLOW_OFFLINE_PREVIEW === '1'
const bundledDebug = preview && process.env.STOCKFLOW_BUNDLED_DEBUG === '1'
const copy = model.locales.en

const config: ExpoConfig = {
  name: copy.appName,
  slug: 'stockflow',
  version: manifest.version,
  userInterfaceStyle: 'automatic',
  updates: { enabled: false },
  icon: './assets/stockflow-icon.png',
  android: {
    package: 'com.localportfolio.stockflow.dev',
    versionCode: 1,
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
      ...(preview
        ? [
            'android.permission.INTERNET',
            'android.permission.ACCESS_NETWORK_STATE',
            'android.permission.ACCESS_LOCAL_NETWORK',
          ]
        : []),
    ],
  },
  ios: {
    bundleIdentifier: 'com.localportfolio.stockflow.dev',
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
    './tools/with-stockflow-privacy.cjs',
    ...(bundledDebug ? ['./tools/with-bundled-android-debug.cjs'] : []),
  ],
}

export default config
