const { withAppBuildGradle, withGradleProperties, withSettingsGradle } = require('expo/config-plugins')

const debugRelease = `        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`

const loadSigning = `def stockFlowSigning = ['KEYSTORE', 'STORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD']
    .collectEntries { field -> [(field): System.getenv("STOCKFLOW_STORE_" + field)] }
def missingStockFlowSigning = stockFlowSigning.findAll { field, value -> !value?.trim() }.keySet()
if (!missingStockFlowSigning.isEmpty()) {
    throw new GradleException("Missing StockFlow store signing settings: " + missingStockFlowSigning)
}
if (!new File(stockFlowSigning.KEYSTORE).isAbsolute() || !file(stockFlowSigning.KEYSTORE).isFile() ||
        stockFlowSigning.KEY_ALIAS.equalsIgnoreCase("androiddebugkey")) {
    throw new GradleException("Use an absolute path to a dedicated StockFlow store keystore and alias.")
}

`

const requireArm64 = `if (findProperty("reactNativeArchitectures") != "arm64-v8a") {
    throw new GradleException("The StockFlow release profile requires arm64-v8a.")
}

`

function replace(mod, original, replacement) {
  if (mod.modResults.contents.includes(replacement)) return mod
  if (!mod.modResults.contents.includes(original)) {
    throw new Error('The StockFlow Android template changed. Review its release configuration.')
  }
  mod.modResults.contents = mod.modResults.contents.replace(original, replacement)
  return mod
}

module.exports = (config, { mode, packageId, versionCode }) => {
  config = withAppBuildGradle(config, (mod) => {
    if (!mode) {
      replace(
        mod,
        debugRelease,
        '        release {\n            // Store signing is configured by the offline store profile.',
      )
      return replace(
        mod,
        '\ndependencies {',
        '\nandroidComponents.beforeVariants(androidComponents.selector().withBuildType("release")) { variant ->\n    variant.enable = false\n}\n\ndependencies {',
      )
    }
    const requireProfile = `if (System.getenv("STOCKFLOW_OFFLINE_STORE") != "${mode}" ||
        System.getenv("STOCKFLOW_STORE_VERSION_CODE") != "${versionCode}"${
          mode === 'release'
            ? ` ||
        System.getenv("STOCKFLOW_STORE_PACKAGE") != "${packageId}"`
            : ''
        }) {
    throw new GradleException("Regenerate Android with the requested StockFlow store profile, package, and version.")
}

`
    replace(
      mod,
      '\nandroid {',
      `\n${requireProfile}${mode === 'release' ? requireArm64 : ''}${loadSigning}android {`,
    )
    replace(
      mod,
      '    signingConfigs {',
      `    signingConfigs {
        stockFlowStore {
            storeFile file(stockFlowSigning.KEYSTORE)
            storePassword stockFlowSigning.STORE_PASSWORD
            keyAlias stockFlowSigning.KEY_ALIAS
            keyPassword stockFlowSigning.KEY_PASSWORD
        }`,
    )
    return replace(
      mod,
      debugRelease,
      '        release {\n            signingConfig signingConfigs.stockFlowStore',
    )
  })
  if (!mode) return config

  config = withGradleProperties(config, (mod) => {
    const key = 'reactNativeArchitectures'
    const entries = mod.modResults.filter((entry) => entry.type !== 'property' || entry.key !== key)
    mod.modResults = [...entries, { type: 'property', key, value: 'arm64-v8a' }]
    return mod
  })
  return withSettingsGradle(config, (mod) =>
    replace(
      mod,
      'extensions.configure(com.facebook.react.ReactSettingsExtension)',
      "expoAutolinking.exclude = ['expo-dev-client', 'expo-dev-launcher', 'expo-dev-menu', 'expo-dev-menu-interface']\n\nextensions.configure(com.facebook.react.ReactSettingsExtension)",
    ),
  )
}
