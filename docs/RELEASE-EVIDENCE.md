# StockFlow verification and release evidence

## Stage A evidence

Inspection date was November 24, 2026, Central time. The StockFlow folder has no Git baseline. Related repository states are recorded in [architecture](03-ARCHITECTURE.md#3-verified-source-boundaries).

| Input | Bytes | SHA-256 |
| --- | ---: | --- |
| Supplied StockFlow V3 ZIP | 48,104 | `2794E827FB99312EF595629FE9F3BADEFF7CBB319F60F02925A70AAEDF99A48B` |
| [Universal Application Agent Standard v2.6.2](../AGENTS.md), also matched to separately supplied copy | 69,680 | `ED3442D9BB56D176CCFB916477BD26950A78598EBDBBE1F8F6766BE984136643` |
| [StockFlow V3 product specification](../02_REACT_NATIVE_STOCKFLOW.md) | 55,608 | `5C30F26B8A8A03149A268F2C2EAB62397A6DAC386AE91F839D32A21DF18426AC` |

| Check | Observed |
| --- | --- |
| Input inventory | The ZIP has exactly the two documented entries. The packaged standard matches the owner-supplied copy. Extracted file hashes checked after copying |
| Workspace runtime | Workspace Node v24.15.0 and its npm 11.12.1 ran. The default PATH Node was v22.13.1. PATH Java reported 21.0.11 and JAVA_HOME refers to a separate JDK 17 setup. Resolve and pin the actual Android build JVM after approval |
| Installed Android SDK | Platform directories 34, 35, 36 and 37.0, build-tools directories 34.0.0 through 37.0.0, and API 35 system-image directory observed. No AVD listed for the current execution account. No StockFlow APK installed |
| Proposed ports | Workspace Node with `scripts/check-ports.mjs 5761 5762` successfully bound and released both loopback ports during discovery |
| Design documentation | Checked 51 relative links and anchors in nine authored files, verified all five requirement IDs, and parsed four diagrams with Mermaid 12.3.0 |
| Proposed palette | Computed 13.68:1 light text, 7.56:1 light action label, 15.45:1 dark text and 10.00:1 dark action label. Packaged theme and semantic state colors remain unmeasured |
| App at Stage A | Design documents and input copies were present. Product build and runtime work began after approval |

## November 26 local preview evidence

| Check | Evidence |
| --- | --- |
| Frozen install | `npm.cmd ci --offline` passed in a clean temporary folder from the supplied lockfile. npm warned about Jest 29 versus the nested Jest watch plugin's Jest 30 peer requirement |
| Quality | Typecheck, Biome lint and format check, and strict content validation passed. Nine Node tests with real SQLite and one React Native Testing Library test passed |
| Critical coverage | Domain and repository measured together at 100% lines, 99.08% branches and 100% functions. Domain alone measured 97.92% branches. Whole-app, statement and changed-code coverage were not measured |
| Dependency and source checks | Gitleaks 8.30.1 found zero matches in the selected app source, tools, tests, content and manifests. Synthetic positive and negative controls behaved as expected. npm audit reported no high or critical findings, 3 moderate with dev packages omitted and 11 moderate including dev packages |
| SDK version check | Expo's online SDK check recommended newer Expo, dev client, splash screen and Jest packages. The validated preview uses the frozen versions below. A version-aligned refresh and verification remain open |
| Android packaging | Node 24.15.0, npm 11.12.1, JDK 17.0.19, Gradle 9.4.1, SDK 37, NDK 27.1.12297006, CMake 3.31.6, React Native 0.88.1 and Expo 58.0.26. Offline Gradle debug build succeeded |
| iOS | Expo exported a Hermes JavaScript bundle on Windows. A Mac, Xcode build, install, physical scanner and VoiceOver evidence remain pending |

The moderate production-tree npm advisories resolve to the Expo build fingerprint dependency and its glob matcher. Fingerprinting does not participate in the handset inventory flow. Developer dependencies have a separate advisory set. Recheck these and run a native dependency/SDK review before release.

**Artifact.** [StockFlow-Android-Preview.apk](../.local/artifacts/StockFlow-Android-Preview.apk) · [Checksum](../.local/artifacts/StockFlow-Android-Preview.apk.sha256). It contains 121,120,816 bytes with SHA-256 `f8415c0b1c0c6f7378be5df49b89c013a8b29835e5bf1f33fb0f0b2e17e54d5d`.

`aapt dump badging` reported `com.localportfolio.stockflow.dev`, version 0.1.0, code 1, min API 24, target API 36, and ARM64 plus x86-64. `apksigner verify --verbose --print-certs` verified APK Signature Scheme v2 with Android Debug certificate digest `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The APK contains `assets/index.android.bundle`. Packaged permission inspection found Camera and an application-scoped non-exported receiver permission. The package lacks Android Internet, network-state, local-network, overlay, microphone and shared-storage permissions. The manifest declares disabled cleartext, disabled automatic backup and an explicit data-extraction policy.

The attempted `assembleRelease` run could not retrieve the matching React Android and Hermes release archives. The offline debug build uses cached artifacts and an embedded bundle. Owner release signing, deterministic build comparison, signed upgrade and native release approval remain open.

### Offline Android workflow

The final APK was installed with `adb -P 5046 -s emulator-5592 install -r` on the dedicated Pixel 6 API 35 x86-64 emulator. Only the StockFlow test package was reset. Airplane mode was enabled, Wi-Fi was off and no Metro process or server connection was needed.

The harness created an empty-start workspace, saved two synthetic catalog items, denied camera permission and entered a barcode manually. The truncated code returned no match. The full code `001204100007` resolved to the saved item. The count saved zero and the note “Empty shelf” on the first item, advanced its cursor to the second item and force-stopped the process. After relaunch, **Resume count** opened the second item, and the summary displayed the saved zero, note and distinct uncounted row. [Lookup](evidence/barcode-lookup.png) · [Save result](evidence/saved-observation.png) · [Recovered draft](evidence/recovered-count.png)

The first camera attempts reported a missing lens and later showed a cropped QR image. On November 27, the installed final APK decoded the corrected synthetic QR frame and returned to the lookup result for the saved product with the emulator still offline. The test used the API 35 emulator's rear image input, an emulated front lens, and the final 640 × 480 fixture in `tests/fixtures/stockflow-camera.png`. The app retains manual input when camera access is refused, a mount error is reported or camera startup takes longer than 10 seconds. Physical scanner, keyboard-wedge and field performance measurements remain separate checks. [Android Emulator camera inputs](https://developer.android.com/studio/run/emulator-commandline#common)

The November 27 compact check used an 864 × 1920 emulator display at 432 dpi (320 dp wide), dark mode and Android font scale 2.0. A simulated Enter key submitted the scan field and showed the complete leading-zero code in the result. The control reached the result through vertical scrolling. Tablet, rotation, and assistive technology workflows are still pending. [Compact lookup screenshot](evidence/compact-dark-lookup.png)

## Build and release plan

Pending approval, choose a temporary development/IT application ID, then confirm the permanent owner namespace, exact package/bundle values and signing custody before release work. Use a single product version, monotonic version code/build number, original icon/adaptive icon/splash, explicit native permission copy and disabled remote updates. The local-only artifact needs a verified network-free manifest. The connected artifact requires approved HTTPS with a trusted certificate. Development-only loopback exceptions never enter release settings. Disable camera audio recording and inspect the packaged microphone, storage, backup/transfer and export permissions.

After an authorized implementation, planned Android verification is local Expo prebuild followed by the pinned Gradle wrapper. Build development for device interaction and run `gradlew.bat :app:assembleRelease` from the generated Android project for the authorized release flavor after signing configuration. Verify two clean builds, compare digests, inspect package ID and Android manifest, run `apksigner verify --verbose --print-certs` and record SHA-256. Verify installed release launch with Metro stopped. On a disposable authorized device, install a previous APK and `adb -s <serial> install -r <next.apk>`. Verify signature identity, migration and draft survival. Staged evidence includes exact commands, environment, logs, outcome, hashes and discrepancies. [Android signature tool](https://developer.android.com/tools/apksigner)

For iOS on a compatible Mac, generate the iOS workspace with the matching Expo SDK, build for a supported simulator and test packaged layout/recovery. Use an authorized physical iPhone for scanner and VoiceOver evidence. Record signing, provisioning/expiry and entitlements separately. The signed Android and iOS releases, publish action, and public links require release authorization. [Device compatibility](DEVICE-COMPATIBILITY.md)

## Local preview build on Windows

The development build uses the native Expo client and a loopback Metro server. Prebuild Android with the preview variables unset, assemble a regular debug APK and use ADB reverse port 5762 on your dedicated development emulator. Start Metro with `npm.cmd start`.

For the bundled offline preview, use the task folder and the following local build commands. Use `--offline` for Gradle when the matching dependency cache is already populated. The native generation flags embed the JavaScript bundle, omit the Expo developer launcher, disable React Native development support and remove Android Internet permission. A debug key is used for local evaluation.

```powershell
$env:Path="$(Resolve-Path '..\..\.tools\node-v24.15.0-win-x64');$env:Path"
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY='1'
$env:STOCKFLOW_OFFLINE_PREVIEW='1'
$env:STOCKFLOW_BUNDLED_DEBUG='1'
npm.cmd ci
npm.cmd run prebuild:android
$stockFlowInit=(Resolve-Path 'tools\windows-cmake.init.gradle').Path
Push-Location android
.\gradlew.bat -I "$stockFlowInit" '-PreactNativeArchitectures=x86_64,arm64-v8a' :app:assembleDebug
Pop-Location
```

If switching profiles, regenerate only the generated native project with `npm.cmd run prebuild:android -- --clean` after preserving any local native edits. For Android install and verification, use an explicitly selected device. The witness harness runs only against the dedicated `StockFlow_API35` emulator. Its optional `--reset-test-app` switch clears the synthetic preview data on that emulator. To run the additional camera exercise, start the virtual device using the QR image in `tests/fixtures/stockflow-camera.png` as the rear camera source and add `--camera-fixture` to the witness command. Physical cameras and wedge devices need independent checks. [Android Emulator camera inputs](https://developer.android.com/studio/run/emulator-commandline#common)

```powershell
python tools/android-witness.py emulator-5592 --adb-port 5046 --reset-test-app
```
