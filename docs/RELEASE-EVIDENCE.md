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

## November 28–29 deep review remediation

**Source and scope.** Local working tree on `stockflow/durable-saves-search` at reviewed commit `5f3a41f53e16581be5569f25e6854a1b74c80801`. Fetched `origin/main` at `70de7d9148de2fc134d28ca21d6d92d744e9b46f` and `origin/stockflow/draft-lifecycle` at the reviewed commit. Ancestry checks and fast-forward-only merges confirmed that both were already included. This patch uses synthetic data and requires no additional schema migration or hosted capacity. Incremental cost was $0.

| Finding | Reproduced behavior | Change and verified result |
| --- | --- | --- |
| ST1 · Confirmed saves | The reviewed catalog and count screens showed a generic failure after a synthetic commit followed by a rejected read. Both new success assertions failed when run against the reviewed source. The test catalog already had one item and the count already had a stored zero | The screens display the committed item or count revision and offer a read-only refresh. React Native screen tests verified one save across refresh retry, true failures preserving input, duplicate SKU feedback, dirty note changes and cursor movement. Real SQLite tests injected lost and failed commit acknowledgments, confirmed by identity, reopened the file and verified one product and one revision-2 zero observation |
| ST2 · Name search | A real SQLite fixture with 25 identical item names returned only 20 | The scan screen offers next and previous pages. SQLite tests covered 0, 1, 20, 21 and 25 matches with mixed-case SKUs and tied names. Each of 25 IDs appeared once. Screen tests selected BOLT-25 by name, retried a failed page, rejected an obsolete search result and handled a later camera capture. Existing exact matching still distinguishes the two aliases for `001204100007` |
| ST3 · Catalog policy | The existing preview refused admission at 1,000 and stored historical labels through product references | The bounded-preview option keeps the catalog append-only. The 1,000th insert succeeded and the 1,001st was refused. The owner still needs to approve correction, retirement, reuse and historical labels for ongoing use. The safe synthetic operator path is documented under [device flow](03-ARCHITECTURE.md#implemented-device-flow) |

The changes touch `public/stockflow.model.json`, `src/data/{database,repository}.ts`, `src/domain/inventory.ts`, `src/features/{catalog,count,scan}.tsx`, `src/shared/{focused-data,operation}.ts`, `tests/durable-saves.ui.tsx`, `tests/repository.test.ts`, `tests/fixtures/v1-draft-cap.ts`, `tools/android-witness.py`, `docs/03-ARCHITECTURE.md`, `docs/04-DATA-AND-API-CONTRACTS.md` and this evidence record.

### Local checks

Run from the StockFlow root on Windows with Node 24.15.0 and npm 11.12.1:

```powershell
git diff --check
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd run check:content
npm.cmd run test
npm.cmd run test:ui
npm.cmd run coverage
python -m py_compile tools/android-witness.py
```

For the baseline, `git archive --format=zip --output=.local/deep-review-baseline-5f3a41f.zip 5f3a41f` exported the reviewed source. In a temporary extraction with the existing frozen dependencies and the two save regression scenarios, `npm.cmd run test:ui -- --runTestsByPath tests/durable-saves.ui.tsx` reproduced both missing success states. On the same revision, `npm.cmd run test` reproduced the 20-of-25 name-search failure against SQLite.

The repository and domain suite passed 15/15 tests and the React Native suite passed 7/7. Coverage for the measured repository and domain was 100% lines, 99.29% branches and 100% functions. The static, content and Python checks passed. The write and refresh faults were injected at repository or screen boundaries. They were not injected into the Android APK.

### Android preview and compatibility

Build using the bundled offline Windows profile below and add `--offline --max-workers=2 --console=plain` to the Gradle command. The reference v1 APK remains in `.local/artifacts/StockFlow-Android-Preview.apk`. The updated debug APK is in `android/app/build/outputs/apk/debug/app-debug.apk`.

The device test uses a separate, disposable Pixel 6 API 35 x86-64 AVD named `StockFlow_API35` with its own `ANDROID_AVD_HOME`, ADB port 5048 and emulator port 5588. The fixture has 26 catalog products including 25 identical bolt names, 100 assignments and 200 count lines. The original draft 100 is at revision 3 with zero, “Empty shelf” and an untouched second line.

```powershell
$fixture=Join-Path (Resolve-Path '.local').Path ('deep-review-v1-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmss') + '.sqlite')
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --input-type=module -e "import { DatabaseSync } from 'node:sqlite'; import { seedV1Review } from './tests/fixtures/v1-draft-cap.ts'; const db = new DatabaseSync(process.argv[1]); seedV1Review(db); db.close()" "$fixture"
python -u tools/android-witness.py emulator-5588 --adb-port 5048 --reset-test-app --review-upgrade '.local/artifacts/StockFlow-Android-Preview.apk' 'android/app/build/outputs/apk/debug/app-debug.apk' "$fixture" --evidence '.local/witness-deep-review-final'
```

The final APK installed over the v1 preview in place. The emulator selected BOLT-25 through **Next results**, denied camera access and resolved the original leading-zero code through explicit choice. It saved one WASHER-01, edited the first count line and resumed on the second after force-stop and relaunch. The summary showed 0 each, “Still empty” and a separate uncounted line. The witness copied the app-private database and its write-ahead log after the app stopped. SQLite reconciled all 26 original products and aliases, exactly one new product, all 100 assignment IDs and 200 count lines. Draft 100 alone advanced to revision 6. The intended note was the only count-line change. Schema v2, integrity and foreign keys passed. Local screenshots and the copy are in `.local/witness-deep-review-final`.

The final debug APK contains 121,135,772 bytes with SHA-256 `417dc8da87d67a17e259d74fae873553c7a9d76e0fbf9145c54b55746904bd8c`. SDK Build Tools 36.0.0 `aapt dump badging`, `aapt dump permissions` and `aapt dump xmltree <apk> AndroidManifest.xml` verified package `com.localportfolio.stockflow.dev`, version 0.1.0 and code 1, minimum API 24, target API 36, ARM64 and x86-64. The manifest grants Camera and the app-scoped receiver permission, excludes Internet access and disables automatic backup and cleartext. `apksigner verify --verbose --print-certs` verified the Android Debug v2 signature with certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. `zipalign -c -P 16 4` passed, and `python -m zipfile -l` listed the embedded JavaScript bundle. A static ELF inspection checked 23 native libraries per ABI and found all load segments aligned to at least 16 KiB. The installed base APK hash matched the final build, and Android reported airplane mode on and Wi-Fi off.

Hosted staging, the signed Play candidate and production publication remain owner-gated. Physical barcode scans, rugged wedge input, TalkBack, a 16 KiB Android runtime and iOS device verification remain open. The release engineer also needs the owner-approved permanent ID and signing arrangement. The connected inventory rollout requires an authorized StockSync contract and deployment decision.

## Build and release plan

The development build uses `com.localportfolio.stockflow.dev`. The Android offline store profile and owner gates are documented in the [V7 rehearsal](#v7-offline-android-rehearsal). The product version, original icon/adaptive icon/splash, native permission copy and disabled remote updates come from common Expo configuration. A future connected artifact would require an approved HTTPS endpoint with a trusted certificate.

Use local Expo prebuild and the pinned Gradle wrapper to build the signed app bundle. Verify the bundle with bundletool and compare the package, certificate and version against the approved Play record. Verify the installed release with Metro stopped. On the intended test track, repeat the package upgrade, database reconciliation, first launch, main workflow and offline checks on physical hardware. [Android signature tool](https://developer.android.com/tools/apksigner)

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

## V7 offline Android rehearsal

The rehearsal uses the bounded offline catalog and blind count workflow. The SQLite schema remains at version 2. It retains the existing v1-to-v2 draft lifecycle migration and consumes no hosted capacity. Incremental build and application hosting cost was $0. The disposable rehearsal ID `com.localportfolio.stockflow.rehearsal` is separate from the debug preview and the future Play identity.

### Source and signed artifact

The November 29 build used branch `stockflow/durable-saves-search` at `5f3a41f53e16581be5569f25e6854a1b74c80801` with the reviewed V6 changes and the V7 changes, including untracked source and tests. Fetched `origin/main` at `70de7d9148de2fc134d28ca21d6d92d744e9b46f`. The working branch already contained it. A temporary Git index captured source tree `6a3b147256230c7d3a1dd50af35a45842c872e25` without staging any change in the user's index. The clean build used an extraction of `.local/v7/stockflow-source-6a3b147256230c7d3a1dd50af35a45842c872e25.zip`, SHA-256 `65fd55ae4b9960c20b42b03b153ef8f6f95146adda0fec2c5173aa77df56b7ea`. The V7 documentation was written after the checkpoint.

| Check | Result |
| --- | --- |
| Local AAB | `.local/v7/StockFlow-V7-Rehearsal-arm64-v2.aab`, 25,740,716 bytes, SHA-256 `201fdfdd1725df4ce95df56127b2236bffb3e3f2d5c92b2a4d753df7b5713f34` |
| Local ARM64 APK | `.local/v7/StockFlow-V7-Rehearsal-arm64-v2.apk`, 33,148,946 bytes, SHA-256 `74606ae5eac519ec8297a3119c4a3db3a87d0edc0bc375cd4c1f784a44070314` |
| Identity | `com.localportfolio.stockflow.rehearsal` · version 0.1.0 · versionCode 2 · minimum API 24 · target API 36 · compile API 37 · ARM64 |
| Signing | Self-signed local rehearsal certificate SHA-256 `def543f77045bdd5ac9551126d47e99f0d9e5cbe3711dab24ed753247f85054c`. The same certificate signs the bundletool-generated test APK. APK Signature Schemes v2 and v3 verified |
| Build environment | Windows, Node 24.15.0, npm 11.12.1, JDK 17.0.19, Expo 58.0.26, React Native 0.88.1, Gradle 9.4.1, NDK 27.1.12297006, CMake 3.31.6 and Android Build Tools 37.0.0. The clean offline build took 35m 49s. Artifact inspection used Build Tools 36.0.0 |
| Bundle content | Bundletool 1.18.3 validated the AAB. The base module embeds `assets/index.android.bundle` and the ML Kit barcode recognition models. It declares Camera and an app-scoped signature permission for unexported receivers. Backup, device transfer and cleartext are blocked. The Expo development launcher and generated Expo scheme are absent |
| Native alignment | Bundletool reports `PAGE_ALIGNMENT_16K`. All 23 ARM64 ELF libraries have 16,384-byte aligned load segments. The extracted APK passed `zipalign -c -P 16 4`. [Android 16 KB verification](https://developer.android.com/guide/practices/page-sizes) |
| Tests | Typecheck, lint, format, localized content and `git diff --check` passed. 15 domain/SQLite tests and 8 React Native screen tests passed. Measured repository/domain coverage was 100% lines, 99.29% branches and 100% functions. Expo rejected a missing or disposable production package, an unadvanced versionCode and mixed preview/store flags. Gradle rejected absent signing credentials |
| Preview independence | A second clean Expo prebuild generated the bundled debug profile with `com.localportfolio.stockflow.dev`, JavaScript bundling enabled for debug, offline permissions and release variants disabled |

### Configuration and reproduction

Start in a clean extraction of the source checkpoint or a clean checkout of its reviewed contents. Install frozen npm dependencies with Node 24.15.0 and npm 11.12.1. The following arguments are public build settings. Provide each `STOCKFLOW_STORE_KEYSTORE`, `STOCKFLOW_STORE_STORE_PASSWORD`, `STOCKFLOW_STORE_KEY_ALIAS` and `STOCKFLOW_STORE_KEY_PASSWORD` to this shell from the local rehearsal key or the approved protected upload-key store. `STOCKFLOW_STORE_KEYSTORE` is an absolute path. Clear both preview flags before generating the store variant.

```powershell
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_OFFLINE='1'
$env:STOCKFLOW_OFFLINE_STORE='rehearsal'
$env:STOCKFLOW_STORE_PREVIOUS_VERSION_CODE='1'
$env:STOCKFLOW_STORE_VERSION_CODE='2'
npm.cmd ci --offline --no-audit --no-fund
npm.cmd run prebuild:android -- --clean
$init=(Resolve-Path 'tools/windows-cmake.init.gradle').Path
Push-Location android
.\gradlew.bat -I "$init" --offline --build-cache --max-workers=2 --console=plain :app:bundleRelease
Pop-Location
```

To generate the authorized Play build, set `STOCKFLOW_OFFLINE_STORE=release` and `STOCKFLOW_STORE_PACKAGE` to the permanent Play package. Set the previous allocation from the owner’s Play record, using 0 for a new app. Choose a higher versionCode. The bundle signer must match the Play upload certificate. Play-delivered installs and updates use the separate app-signing certificate. Inspect both certificate fingerprints in Play Console before any upload or hardware upgrade. [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)

Audit the signed file with `java -jar bundletool-all-1.18.3.jar validate --bundle=<aab>`, `dump manifest --bundle=<aab>` and `dump config --bundle=<aab>`. Use `jarsigner -verify <aab>` and `keytool -printcert -jarfile <aab>`. Use bundletool `build-apks --mode=universal` with the same test key for local sideloading, then inspect the extracted `universal.apk` with `aapt dump badging`, `aapt dump permissions`, `apksigner verify --verbose --print-certs` and `zipalign -c -P 16 4`. The test key gives a self-signed certificate warning. JDK 17 also warned about JAR streaming order when it verified the bundle as a file.

### Emulator and hardware results

On the dedicated API 35 x86-64 emulator, Android installed the ARM64-only APK through native translation and reported `primaryCpuAbi=arm64-v8a`. Launch failed before the workspace appeared. SoLoader searched the APK's x86-64 library directory and reported that it could not load `libreactnative.so`. The signed bundle contains that library in `lib/arm64-v8a`. Use native x86-64 for emulator behavior and physical ARM64 hardware for the exact store bundle.

The separate `StockFlow_V7_16K` emulator used Google's Android 16 x86-64 Google APIs page-size image, revision 7. The archive SHA-1 matched the published SDK catalog. `adb -P 5052 -s emulator-5620 shell getconf PAGE_SIZE` reported `16384`. The local release builds used the rehearsal profile and `-PreactNativeArchitectures=x86_64`. The reference used versionCode 1 and the candidate used code 2. Both used the same rehearsal certificate and passed APK signature and ZIP alignment verification.

| Emulator artifact | SHA-256 |
| --- | --- |
| `.local/v7/StockFlow-V7-Rehearsal-x86_64-v1.apk` | `e40b0a4ef992742f5ac0220fe4463023ca11468de7b656bf16e7407b602a6a32` |
| `.local/v7/StockFlow-V7-Rehearsal-x86_64-v2.apk` | `dc96121846f40ca2348b8748871240c7371a8fefdbba7fb5c9ed6509096d235e` |

The November 29–30 emulator run began with a fresh code-1 installation. With airplane mode enabled and Wi-Fi off, the workspace and two products were created through the UI. After camera denial, manual lookup rejected the stripped code and found `001204100007` with its leading zeros. A two-line draft preserved zero, “Empty shelf”, an uncounted line, and the cursor on the second item after force-stop. The app-private SQLite snapshot passed integrity and foreign-key checks. The original Android automation needed an explicit check before using Back to dismiss the keyboard. Otherwise the count screen's discard confirmation interrupted the test.

The same-key upgrade used 999 products and barcode aliases, 98 active drafts, one archived draft, one discarded draft and 200 count lines. The verifier copied the synthetic app-private SQLite database and its WAL on the rooted test emulator after stopping the app. All rows in the five domain tables matched across code 1 and code 2, including IDs, labels, revisions, saved cursors, quantities and notes. Schema version 2 and the integrity and foreign-key checks passed before and after the upgrade. The older preview's v1 schema migration remains covered by the separate lifecycle test above.

On code 2, name lookup selected `BOLT-25` through **Next results**. The catalog admitted `WASHER-01` as item 1,000 and declined item 1,001 with instructions to keep the installation and continue counting existing items. After a restart, Work resumed draft 100 on its second item. The summary retained zero, “Empty shelf” and the uncounted line. The final SQLite comparison found exactly one new product and alias. All workspace, assignment and count-line rows were identical to the pre-upgrade snapshot.

At Android font scale 2.0, the lookup field and count summary remained reachable. The granted-camera leg failed to decode the synthetic QR because CameraX timed out waiting for the emulator capture session to configure. StockFlow displayed its camera-start error. **Enter code manually** returned to lookup, where `BOLT-01` resolved to barcode `001204100007`. Real barcode capture remains a physical-device gate.

TalkBack bound on the emulator. The lookup field, Camera and Work controls remained labeled in the Android accessibility tree after StockFlow relaunched. Spoken announcements, touch exploration and the full workflow with TalkBack remain physical-device checks.

The local witness and evidence are under `.local/v7`. The fixture `v1-store-fixture.sqlite` was generated with `seedV1Review` from `tests/fixtures/v1-draft-cap.ts`. The witness turns it into the mixed-status, 999-item fixture before copying it to the dedicated emulator. With code 1 installed on a rooted `StockFlow_V7_16K` emulator, run the following from the app root to reproduce the upgrade and capacity checks.

```powershell
$evidence='.local/v7/witness-x86-16k'
python -u .local/v7/witness-store.py emulator-5620 seed '.local/v7/v1-store-fixture.sqlite' --adb-port 5052 --evidence $evidence
python -u .local/v7/witness-store.py emulator-5620 upgrade '.local/v7/StockFlow-V7-Rehearsal-x86_64-v2.apk' --adb-port 5052 --evidence $evidence
python -u .local/v7/witness-store.py emulator-5620 workflow --adb-port 5052 --evidence $evidence
```

### Draft store listing and reviewer journey

**Short description** — Look up items and save offline count drafts on one Android device.

**Full description** — Create a workspace and a catalog of up to 1,000 items. Scan a barcode with your camera or look up an item by barcode, SKU or name. Record counted quantities and notes, resume drafts after closing StockFlow, and archive finished work to free an active draft slot. Counts are local observations. Keep the installation to retain its catalog and count history.

| Listing promise | Review journey |
| --- | --- |
| Local catalog | On a fresh install enter a workspace and location. Open Catalog, add a synthetic item with a SKU and barcode starting with zero, and see the saved item. Saved items keep their original identity |
| Lookup with or without the camera | Enter the exact code, SKU or item name on Scan & look up. Browse Next results for a broad match. In Use camera, deny the permission and choose Enter code manually. The camera needs an optional Android permission |
| Offline draft and restart | Turn on airplane mode. Open Work, select catalog items, save a quantity of 0 with a note, advance to the next item and relaunch. Resume the active draft and review its saved and uncounted lines |
| Archive and history | Review a count, archive it, and find it in Archived drafts. Restore it when an active slot is available. Confirmed discard retains a read-only record |

Reviewers can perform the journey without a login, organization enrollment, Metro or a backend. Draft screenshots should show the local catalog, manual or camera lookup and a recovered observation on the approved build. Keep receiving, posting, shared inventory, synchronization, recurring catalog edits and camera wedge support out of this listing.

### Privacy and support drafts for owner review

**StockFlow Privacy Policy** — StockFlow saves the workspace and location name, catalog items, barcodes, count observations, notes and draft history in private storage on your Android device. StockFlow uses your camera with permission to read barcodes. Camera images are processed on the device. You can use manual lookup without the camera. There is no StockFlow account or server for these records. Android backup and transfer of this app’s records are disabled. Records stay on this installation until you clear StockFlow’s app storage or uninstall it. Either action permanently removes the local catalog and drafts. StockFlow has no restore workflow for a lost or reset device.

**StockFlow support** — Use Scan & look up for barcode, SKU and name searches. Enter the full value including any leading zeros. If the camera is unavailable, choose Enter code manually. To resume work after closing the app, open Work and choose Resume count. When the catalog is full, continue counting existing items and preserve the installation to retain its history. For help, contact the StockFlow support address supplied by the publisher. Share the app version, Android version and a description using sample data.

Before publication, the owner must supply the real publisher contact, publish a public privacy-policy URL and support URL, and approve the local privacy text against that policy. The app stores operational records locally and has no account creation, developer telemetry or ad SDK configured. The code-2 rehearsal manifest included Expo Camera's optional Google Play services `barcode_ui` preload. The code-3 profile removes that manifest entry. StockFlow calls its own camera view, which uses the bundled ML Kit barcode model, and offers manual fallback. [Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311) · [Code Scanner module installation](https://developers.google.com/ml-kit/vision/barcode-scanning/code-scanner)

| Data safety review item | Evidence and publication decision |
| --- | --- |
| Workspace, catalog, counts, notes and lookups | The offline workflow uses app-private SQLite and has no StockFlow account or data sync. Android backup and device transfer are explicitly excluded. Clearing app storage or uninstalling removes the on-device copy. On-device processing falls outside Play's off-device collection definition. [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) |
| Camera and bundled barcode recognition | Camera is requested for scanning and denied access has manual fallback. StockFlow does not retain camera images. Confirm live barcode capture with the final track candidate. [ML Kit barcode scanning](https://developers.google.com/ml-kit/vision/barcode-scanning/android) |
| SDK diagnostics and identifiers | Google documents app and device characteristics, a per-installation identifier for bundled features, configuration, latency and feature events or error codes. The package omits Android Internet permission. Exercise a real scan with the final track build and establish whether Google system services transmit any SDK metrics before submitting Data safety. [ML Kit disclosures](https://developers.google.com/ml-kit/android-data-disclosure) |
| Account deletion | Workspace creation initializes local records without creating a StockFlow account. Include the local deletion method in the public policy. [Account deletion applicability](https://support.google.com/googleplay/android-developer/answer/13327111) |

### November 30 in-app privacy follow-up

**Privacy policy** opens and closes during setup and from **Scan & look up**. The English and Arabic text is bundled with the app. Opening the policy leaves setup fields and the lookup query intact. Typecheck, lint, formatting and locale verification passed. The automated suites passed all 15 domain and SQLite tests and 10 screen tests. The initial new setup test used an unavailable accessibility matcher. The corrected test queries the native button's expanded state.

For the code-3 rehearsal, use the configuration above with `STOCKFLOW_STORE_PREVIOUS_VERSION_CODE=2` and `STOCKFLOW_STORE_VERSION_CODE=3`. Keep the existing disposable certificate. Use `-PreactNativeArchitectures=arm64-v8a,x86_64` for this rehearsal so one signed bundle can generate an APK for the 16 KB x86-64 emulator as well as include ARM64. The production profile requires ARM64. The older ARM64-only code-2 artifact remains a separate build.

The clean prebuild and signed Gradle bundle used branch `stockflow/durable-saves-search`, base commit `5f3a41f53e16581be5569f25e6854a1b74c80801`, and archived tree `1d3297c5d7e6565ec10f92cc35a0dea1ea27473e`. The updated root matched all of the archived runtime and packaging inputs. The review archive `.local/v7/privacy/stockflow-review-68081cc3fa2cc09b3b85ff599d1ac471f056309e.zip` includes the corrected test and documentation through the Data safety review. Gradle 9.4.1 completed the bundle in 12m 54s. Expo introspection retained the bundled preview's separate development ID, network block and existing scanner manifest behavior.

| Code-3 artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `.local/v7/privacy/StockFlow-V7-Rehearsal-Privacy-v3.aab` | 40,017,495 | `adb7b2d42a40cd73b0dfb64b329625102059452814c511108a2a661f72bf642f` |
| `.local/v7/privacy/StockFlow-V7-Rehearsal-Privacy-v3.apk` | 59,598,576 | `02b4bcab03cab5994db8607aefb408f4b249eaffae6cc563df811b0908489c62` |

The bundle and APK have the code-2 rehearsal certificate fingerprint, `def543f77045bdd5ac9551126d47e99f0d9e5cbe3711dab24ed753247f85054c`. Bundletool validation, APK signatures v2/v3 and `zipalign -c -P 16 4` passed. The final package has target API 36, a bundled JavaScript asset and the ML Kit barcode model. All 23 ARM64 and 23 x86-64 libraries passed the 16 KB ELF alignment check. The final manifest retains Camera, the app-scoped receiver permission and the backup/transfer exclusions. It omits Internet permission and the Google Code Scanner preload.

On the dedicated Android 16 x86-64 emulator with 16 KB pages, the same-key install upgraded code 2 to code 3 in place with airplane mode on and Wi-Fi off. The local UI opened and closed the full privacy disclosure without clearing the leading-zero lookup input. Emulator Pixel Launcher and System UI dialogs initially overlaid StockFlow. Once the emulator returned focus, the app checks resumed from the saved pre-upgrade state. The before and after SQLite snapshots matched every row in all five domain tables, including 1,000 catalog items, 100 drafts and 200 lines. SQLite integrity and foreign-key checks passed. Both snapshots and the UI witness are in `.local/v7/privacy/witness`.

At Android font scale 2.0, the disclosure opened and scrolled to the Android retention heading. The first enlarged-text attempt timed out before opening the disclosure. The retry waited for the enlarged button layout before tapping and captured `privacy-large-type.png`. From the app root, `python -u .local/v7/privacy/audit.py` independently rechecks the packaged manifest, assets, native libraries and file digests. With the dedicated emulator running the saved rehearsal state, `python -u .local/v7/privacy/witness.py` reproduces the update from code 2. Use `--resume` after installing code 3 if the pre-upgrade snapshot already exists.

### Track and rollout gates

| Environment | Gate |
| --- | --- |
| Local | Rehearsal uses a disposable ID, a test certificate and synthetic records. Keep the existing preview installation for its history. The candidate's package ID has a separate Android data directory |
| Hosted staging | The app requires no service. Hosting the approved privacy and support material requires a separately authorized public destination and a verified $0 plan |
| Play test track | The owner supplies the permanent application ID, latest reserved versionCode, upload-key custody and Play App Signing setup. Run the signed track artifact on an authorized ARM64 phone. Verify a fresh install, data-preserving upgrade, real barcode, camera denial, airplane mode, large fonts, TalkBack and the app's actual permission and SDK behavior. Confirm account-specific closed-test requirements in Play Console. [Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) |
| Production | Owner approval follows the test-track report, privacy and Data safety sign-off, content rating, audience selection, screenshots, support ownership and an explicit decision to offer the bounded offline edition. For operational records, agree on data-loss tolerance and test an approved backup/restore workflow before adoption |

Start with synthetic internal testing, then run the closed test if Play Console requires it. Preserve the signed artifact and monitored version. Halt promotion on data discrepancies, failed scans, startup crashes or worsening ANRs. Keep affected installations intact and issue a higher-version forward fix after reconciling a copy of the synthetic fixture. An older app that supports only schema v1 cannot read a schema v2 database.
