const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { AndroidConfig, withAndroidManifest, withDangerousMod, withInfoPlist } = require('expo/config-plugins')

module.exports = (config) => {
  config = withInfoPlist(config, (mod) => {
    delete mod.modResults.NSMicrophoneUsageDescription
    return mod
  })
  config = withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults)
    app.$['android:fullBackupContent'] = 'false'
    app.$['android:dataExtractionRules'] = '@xml/stockflow_data_extraction'
    return mod
  })
  return withDangerousMod(config, [
    'android',
    (mod) => {
      const folder = join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml')
      mkdirSync(folder, { recursive: true })
      const domains = [
        'root',
        'file',
        'database',
        'sharedpref',
        'external',
        'device_root',
        'device_file',
        'device_database',
        'device_sharedpref',
      ]
      const exclusions = domains.map((domain) => `    <exclude domain="${domain}" path="." />`).join('\n')
      writeFileSync(
        join(folder, 'stockflow_data_extraction.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${exclusions}
  </cloud-backup>
  <device-transfer>
${exclusions}
  </device-transfer>
</data-extraction-rules>
`,
      )
      return mod
    },
  ])
}
