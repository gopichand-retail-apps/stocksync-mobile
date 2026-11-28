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

## November 28 draft lifecycle and field checks

**Source and scope.** Local working tree on `stockflow/draft-lifecycle`, based on `70de7d9148de2fc134d28ca21d6d92d744e9b46f`. The fast-forward-only pull reported an up-to-date `main`. All data was synthetic. The previous Android preview and the existing StockFlow instructions supplied in the working tree were preserved.

**Migration and dataset.** Schema v2 adds a draft status and a status/ID index inside the startup transaction. Each v1 draft starts active. The fixture uses the v1 schema with 100 assignments, 200 count lines and one workspace. Draft 100 starts at revision 3 on its second line. Its first line has quantity zero and the note “Empty shelf”, and its second line has a NULL quantity. Both catalog items share an exact leading-zero barcode under different formats. The real SQLite test compares every original assignment at migration and all 200 original count lines after restart. It also checks rollback after a forced index conflict, refusal to restore at capacity, stale commands and paged history.

| Local check | Result |
| --- | --- |
| V1 baseline | The v1 repository under Node SQLite created 100 drafts, rejected the 101st and offered no lifecycle action |
| Node and Jest | `npm.cmd run test` passed 12/12. `npm.cmd run test:ui` passed 1/1. `npm.cmd run coverage` passed for the repository and inventory domain at 100% lines, 99.22% branches and 100% functions. Whole-app and changed-code coverage were not measured |
| Static and content | `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run check:content` and `git diff --check` passed |
| Metro separation | `node ../../scripts/check-ports.mjs 5764` confirmed the StockFlow port was free. Started `npm.cmd start` with `EXPO_OFFLINE=1` and `CI=1`, then `curl.exe -fsS http://127.0.0.1:5764/status` returned `packager-status:running`. OrderFlow uses 5762. The bundled preview runs without Metro |
| Android package | Offline Gradle build passed on Windows with Node 24.15.0, npm 11.12.1, JDK 17.0.19 and Gradle 9.4.1. SDK Build Tools 36.0.0 `aapt dump badging`, `aapt dump permissions` and `aapt dump xmltree <apk> AndroidManifest.xml` confirmed the manifest below. `apksigner verify --verbose --print-certs` and `zipalign -c -P 16 4` passed. A static scan found all load segments in the 23 native libraries per ABI aligned to at least 16 KB. A 16 KB runtime remains pending |
| Android upgrade and lookup | On the `StockFlow_API35` Pixel 6 x86-64 emulator (1080 × 2400, 420 dpi), the baseline APK rejected draft 101. The candidate installed in place with `adb install -r`. With airplane mode on and Wi-Fi off, manual entry worked after camera denial, the stripped-zero code missed, and both matches for `001204100007` waited for a deliberate selection |
| Android draft recovery | Through the v2 UI, archived draft 100, created draft 101 and saved quantity 4. After a force-stop/relaunch, read draft 101 as active and draft 100 as archived with zero, “Empty shelf” and an uncounted row. Restore at capacity was refused. Cancelled discard once, then confirmed it for draft 101 and restored draft 100 to its previously saved second item. A second restart preserved the discarded draft and its quantity |
| Android data reconciliation | After force-stop, read the synthetic app-private SQLite database and WAL using ADB `exec-out run-as com.localportfolio.stockflow.dev cat files/SQLite/stockflow.sqlite` and the corresponding `-wal` path. Python `sqlite3` confirmed schema v2, all original 100 IDs, cursors, creation times and 200 lines, 100 active drafts, one discarded draft, and successful integrity and foreign key checks |
| Granted camera | The optional `--camera-fixture` leg and a fresh-process retry on the candidate did not decode the test QR. CameraX reported a capture-session configuration timeout. Used the offered manual fallback and successfully looked up `BOLT-01`. The November 27 synthetic decode belongs to the baseline APK |

**Local APK manifest.** `android/app/build/outputs/apk/debug/app-debug.apk` is 121,127,640 bytes with SHA-256 `58ce94fa1600a5695f6a2db45fbb82c30e5c852899f2a619729377ecba7e14ce`. It embeds the JS bundle, uses `com.localportfolio.stockflow.dev` with versionName 0.1.0 and versionCode 1, and contains ARM64 and x86-64 libraries. It targets API 36 and has minimum API 24. The Android Debug certificate matches the baseline APK at `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. The manifest grants Camera and the app-scoped non-exported receiver permission, disables backup and cleartext, and references explicit data extraction rules. The package has no Android Internet permission. Google Play currently requires API 36 or higher for standard phone submissions. [Play target API requirement](https://support.google.com/googleplay/android-developer/answer/11926878)

### Reproduce the upgrade

Use a Windows shell with the workspace Node and the configured Android SDK. Build from the bundled Android debug profile below with `--offline --max-workers=2` added to the Gradle command. Keep the November 26 debug APK and leave the candidate at the separate Gradle output path. Launch the dedicated, disposable API 35 x86-64 AVD using the QR fixture and a separate ADB server. The harness verifies the AVD name before it writes any test data. The reset applies to the synthetic app fixture on that emulator.

```powershell
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:ANDROID_AVD_HOME=(Resolve-Path '.local/avd').Path
$env:ANDROID_ADB_SERVER_PORT='5046'
$stockflowCamera=(Resolve-Path 'tests/fixtures/stockflow-camera.png').Path
& "$env:ANDROID_HOME/platform-tools/adb.exe" -P 5046 start-server
& "$env:ANDROID_HOME/emulator/emulator.exe" -avd StockFlow_API35 -port 5592 -read-only -no-snapshot -no-window -no-audio -gpu swiftshader_indirect -camera-back "imagefile:$stockflowCamera" -camera-front emulated
```

After Android reports boot complete, run the fixture and witness in a second shell.

```powershell
$env:Path="$(Resolve-Path '../../.tools/node-v24.15.0-win-x64');$env:Path"
$stockflowFixture=Join-Path (Resolve-Path '.local').Path ('draft-v1-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss') + '.sqlite')
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e "import { DatabaseSync } from 'node:sqlite'; import { seedV1DraftCap } from './tests/fixtures/v1-draft-cap.ts'; const db = new DatabaseSync(process.argv[1]); seedV1DraftCap(db); db.close()" "$stockflowFixture"
$stockflowBaseline='.local/artifacts/StockFlow-Android-Preview.apk'
$stockflowCandidate='android/app/build/outputs/apk/debug/app-debug.apk'
python tools/android-witness.py emulator-5592 --adb-port 5046 --reset-test-app --lifecycle-upgrade $stockflowBaseline $stockflowCandidate $stockflowFixture --evidence .local/witness-lifecycle
```

### Promotion and open items

| Environment | Status and owner |
| --- | --- |
| Local debug | This working tree and synthetic fixture are the review units. No provider capacity is required and estimated incremental hosting cost is $0 |
| Hosted staging | No deployment or StockSync inventory endpoint is configured. A public support and privacy site and any connected pilot require owner authorization and actual free-plan/headroom verification. StockSync would remain the inventory writer |
| Play test track | The owner needs to approve a permanent package ID and upload key custody. Expo and the generated native project currently select the development ID, and the generated release build type selects debug signing. The release engineer needs to align Expo/native identity, use a monotonic versionCode and produce a signed ARM64 AAB. Check package/signer against the approved Play record, audit the final bundle and verify native library alignment and a 16 KB runtime. [Android 16 KB verification](https://developer.android.com/guide/practices/page-sizes) |
| Physical pilot | An authorized tester needs to install and upgrade from the intended track and repeat offline counting, denial/manual fallback, real barcode camera scans and TalkBack. Validate rugged wedge input on the specific approved hardware and iOS on a supported Mac/device |
| Production | Publication and rollout await owner approval, track results, declaration and listing review, privacy/support URLs, assigned support ownership and tested backup/restore for operational data. Local SQLite upgrade verification covers records already on the device |

Pilot the signed build on the intended track with synthetic data first. Verify the v1-to-v2 upgrade before expanding distribution. If the pilot uncovers a migration or runtime defect, halt promotion and ship a higher-version forward fix after checking the fixture and an authorized backup/restore rehearsal. The v1 binary rejects schema v2, so downgrading in place would block access to the drafts. Discarded draft history stays on-device for the life of that local store.

## Build and release plan

The development build uses `com.localportfolio.stockflow.dev`. Confirm the permanent owner namespace, exact package/bundle values and signing custody before release work. Use a single product version, monotonic version code/build number, original icon/adaptive icon/splash, explicit native permission copy and disabled remote updates. The local-only artifact needs a verified network-free manifest. A connected artifact would require approved HTTPS with a trusted certificate. Development-only loopback exceptions never enter release settings. Disable camera audio recording and inspect the packaged microphone, storage, backup/transfer and export permissions.

After an authorized implementation, planned Android verification is local Expo prebuild followed by the pinned Gradle wrapper. Build development for device interaction and run `gradlew.bat :app:assembleRelease` from the generated Android project for the authorized release flavor after signing configuration. Verify two clean builds, compare digests, inspect package ID and Android manifest, run `apksigner verify --verbose --print-certs` and record SHA-256. Verify installed release launch with Metro stopped. On a disposable authorized device, install a previous APK and `adb -s <serial> install -r <next.apk>`. Verify signature identity, migration and draft survival. Staged evidence includes exact commands, environment, logs, outcome, hashes and discrepancies. [Android signature tool](https://developer.android.com/tools/apksigner)

For iOS on a compatible Mac, generate the iOS workspace with the matching Expo SDK, build for a supported simulator and test packaged layout/recovery. Use an authorized physical iPhone for scanner and VoiceOver evidence. Record signing, provisioning/expiry and entitlements separately. The signed Android and iOS releases, publish action, and public links require release authorization. [Device compatibility](DEVICE-COMPATIBILITY.md)

## Local preview build on Windows

The development build uses the native Expo client and a loopback Metro server. Prebuild Android with the preview variables unset, assemble a regular debug APK and use ADB reverse port 5764 on the dedicated StockFlow emulator. Start Metro with `npm.cmd start`. OrderFlow uses port 5762.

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
