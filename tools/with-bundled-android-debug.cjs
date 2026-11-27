const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const {
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
  withSettingsGradle,
} = require('expo/config-plugins')

function insert(mod, marker, replacement) {
  const { contents } = mod.modResults
  if (!contents.includes(replacement)) {
    if (!contents.includes(marker)) throw new Error(`StockFlow native template changed near ${marker}`)
    mod.modResults.contents = contents.replace(marker, replacement)
  }
  return mod
}

module.exports = (config) => {
  config = withSettingsGradle(config, (mod) =>
    insert(
      mod,
      'extensions.configure(com.facebook.react.ReactSettingsExtension)',
      "expoAutolinking.exclude = ['expo-dev-client', 'expo-dev-launcher', 'expo-dev-menu']\n\nextensions.configure(com.facebook.react.ReactSettingsExtension)",
    ),
  )
  config = withAppBuildGradle(config, (mod) => insert(mod, 'react {', 'react {\n    debuggableVariants = []'))
  config = withMainApplication(config, (mod) =>
    insert(
      mod,
      'context = applicationContext,',
      'context = applicationContext,\n      useDevSupport = false,',
    ),
  )
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const path = join(mod.modRequest.platformProjectRoot, 'app', 'src', 'debug', 'AndroidManifest.xml')
      const manifest = readFileSync(path, 'utf8')
      const localOverlay = '<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW"'
      const offlineManifest = manifest
        .replace(`${localOverlay}/>`, `${localOverlay} tools:node="remove"/>`)
        .replace('android:usesCleartextTraffic="true"', 'android:usesCleartextTraffic="false"')
      if (!offlineManifest.includes(`${localOverlay} tools:node="remove"/>`)) {
        throw new Error('StockFlow offline debug manifest template changed')
      }
      writeFileSync(path, offlineManifest)
      return mod
    },
  ])
}
